// =========================================================
// DONG 2026 — Zero-Signup Realtime MQTT WSS Client
// =========================================================
import { APP_CONFIG } from './config.js';

export function getOrCreateRoomId() {
  const hashMatch = window.location.hash.match(/room=([A-Z0-9]{4,10})/i);
  if (hashMatch) return hashMatch[1].toUpperCase();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = '';
  for (let i = 0; i < 6; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#room=${id}`);
  return id;
}

export class RealtimeRoom {
  constructor({ roomId, role = 'presenter', onDanmaku, onStatus, onPresence }) {
    this.roomId = roomId.toUpperCase();
    this.role = role;
    this.clientId = `${role}-${Math.random().toString(36).slice(2, 9)}`;
    this.onDanmaku = onDanmaku || (() => {});
    this.onStatus = onStatus || (() => {});
    this.onPresence = onPresence || (() => {});
    this.brokerIdx = 0;
    this.client = null;
    this.connected = false;
    this.peers = new Map();
    this.danmakuTopic = `${APP_CONFIG.topicPrefix}/${this.roomId}/danmaku`;
    this.presenceTopic = `${APP_CONFIG.topicPrefix}/${this.roomId}/presence`;
    this.heartbeatTimer = null;
    this.pruneTimer = null;
    this.destroyed = false;
  }

  connect() {
    if (this.destroyed) return;
    if (!window.mqtt || !window.mqtt.connect) {
      this.onStatus('connecting');
      setTimeout(() => this.connect(), 600);
      return;
    }

    const url = APP_CONFIG.mqttBrokers[this.brokerIdx % APP_CONFIG.mqttBrokers.length];
    this.onStatus('connecting');

    try {
      if (this.client) {
        this.client.end(true);
      }
    } catch {
      // ignore
    }

    const client = window.mqtt.connect(url, {
      clientId: this.clientId,
      clean: true,
      reconnectPeriod: 0,
      connectTimeout: 7000,
    });
    this.client = client;

    let handledSwitch = false;
    const switchBroker = () => {
      if (this.destroyed || handledSwitch) return;
      handledSwitch = true;
      this.connected = false;
      this.onStatus('offline');
      this.brokerIdx += 1;
      try {
        client.end(true);
      } catch {
        // ignore
      }
      setTimeout(() => this.connect(), 1500);
    };

    client.on('connect', () => {
      if (this.destroyed) return;
      this.connected = true;
      this.onStatus('online');
      client.subscribe([this.danmakuTopic, this.presenceTopic], { qos: 0 });
      this.sendPresence();
      this.startTimers();
    });

    client.on('message', (topic, payload) => {
      let msg;
      try {
        msg = JSON.parse(payload.toString());
      } catch {
        return;
      }
      if (topic === this.danmakuTopic && msg && msg.text) {
        this.onDanmaku(msg);
      } else if (topic === this.presenceTopic && msg && msg.id) {
        if (msg.role === 'remote') {
          this.peers.set(msg.id, { nick: msg.nick || '익명', ts: Date.now() });
          this.emitPresence();
        }
      }
    });

    client.on('error', switchBroker);
    client.on('close', () => {
      if (!this.destroyed && !handledSwitch) {
        switchBroker();
      }
    });
  }

  startTimers() {
    clearInterval(this.heartbeatTimer);
    clearInterval(this.pruneTimer);
    this.heartbeatTimer = setInterval(() => this.sendPresence(), APP_CONFIG.presenceIntervalMs);
    this.pruneTimer = setInterval(() => {
      const now = Date.now();
      let changed = false;
      for (const [id, info] of this.peers.entries()) {
        if (now - info.ts > APP_CONFIG.presenceTtlMs) {
          this.peers.delete(id);
          changed = true;
        }
      }
      if (changed) this.emitPresence();
    }, 3500);
  }

  emitPresence() {
    this.onPresence(this.peers.size);
  }

  sendPresence(nick = '') {
    if (!this.client || !this.connected) return;
    this.client.publish(
      this.presenceTopic,
      JSON.stringify({ id: this.clientId, role: this.role, nick, ts: Date.now() }),
      { qos: 0 }
    );
  }

  sendDanmaku({ text, nick = '익명', color = '#22d3ee' }) {
    if (!this.client || !this.connected) return false;
    const cleanText = String(text || '').trim().slice(0, 28);
    if (!cleanText) return false;
    const payload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: cleanText,
      nick: String(nick || '익명').trim().slice(0, 12) || '익명',
      color,
      ts: Date.now(),
    };
    this.client.publish(this.danmakuTopic, JSON.stringify(payload), { qos: 0 });
    return true;
  }

  destroy() {
    this.destroyed = true;
    clearInterval(this.heartbeatTimer);
    clearInterval(this.pruneTimer);
    if (this.client) {
      try {
        this.client.end(true);
      } catch {
        // ignore
      }
    }
  }
}
