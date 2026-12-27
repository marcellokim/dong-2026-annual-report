// =========================================================
// DONG 2026 — Multi-Broker Realtime MQTT WSS Client
// Connects to ALL configured brokers simultaneously to eliminate
// split-brain disconnects when phones lock/unlock or roam.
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
  constructor({
    roomId,
    role = 'presenter',
    nick = '',
    onDanmaku,
    onStatus,
    onPresence,
    onState,
    onJoin,
  }) {
    this.roomId = roomId.toUpperCase();
    this.role = role;
    this.nick = String(nick || '').trim().slice(0, 12);
    this.clientId = `${role}-${Math.random().toString(36).slice(2, 9)}`;
    this.onDanmaku = onDanmaku || (() => {});
    this.onStatus = onStatus || (() => {});
    this.onPresence = onPresence || (() => {});
    this.onState = onState || (() => {});
    this.onJoin = onJoin || (() => {});

    this.links = [];
    this.everConnected = false;
    this.lastStatus = null;
    this.peers = new Map();
    this.seenIds = new Set();
    this.seenQueue = [];

    this.danmakuTopic = `${APP_CONFIG.topicPrefix}/${this.roomId}/danmaku`;
    this.presenceTopic = `${APP_CONFIG.topicPrefix}/${this.roomId}/presence`;
    this.stateTopic = `${APP_CONFIG.topicPrefix}/${this.roomId}/state`;

    this.heartbeatTimer = null;
    this.pruneTimer = null;
    this.waitMqttTimer = null;
    this.destroyed = false;

    this._onVisChange = () => {
      if (document.visibilityState === 'visible') this.reconnectNow();
    };
    this._onOnline = () => this.reconnectNow();
    document.addEventListener('visibilitychange', this._onVisChange);
    window.addEventListener('online', this._onOnline);
  }

  connect() {
    if (this.destroyed || this.links.length > 0) return;
    if (!window.mqtt || !window.mqtt.connect) {
      this.emitStatus('connecting');
      this.waitMqttTimer = setTimeout(() => this.connect(), 350);
      return;
    }

    this.emitStatus('connecting');

    APP_CONFIG.mqttBrokers.forEach((url, i) => {
      const client = window.mqtt.connect(url, {
        clientId: `${this.clientId}-${i}`,
        clean: true,
        reconnectPeriod: 2000,
        connectTimeout: 7000,
        keepalive: 20,
      });

      const link = { url, client, connected: false };
      this.links.push(link);

      client.on('connect', () => {
        if (this.destroyed) return;
        link.connected = true;
        this.everConnected = true;
        client.subscribe([this.danmakuTopic, this.presenceTopic, this.stateTopic], { qos: 0 });
        this.sendPresenceOnLink(link);
        this.startTimers();
        this.updateStatus();
      });

      client.on('message', (topic, payload, packet) => {
        let msg;
        try {
          msg = JSON.parse(payload.toString());
        } catch {
          return;
        }
        if (!msg || typeof msg !== 'object') return;

        if (topic === this.danmakuTopic && msg.text) {
          if (msg.id) {
            if (this.seenIds.has(msg.id)) return;
            this.seenIds.add(msg.id);
            this.seenQueue.push(msg.id);
            if (this.seenQueue.length > 300) {
              const oldest = this.seenQueue.shift();
              this.seenIds.delete(oldest);
            }
          }
          this.onDanmaku(msg);
        } else if (topic === this.presenceTopic && msg.id) {
          if (msg.role === 'remote') {
            const isNew = !this.peers.has(msg.id);
            const cleanNick = String(msg.nick || '익명').trim().slice(0, 12) || '익명';
            this.peers.set(msg.id, { nick: cleanNick, ts: Date.now() });
            if (isNew) {
              this.onJoin(cleanNick);
            }
            this.emitPresence();
          }
        } else if (topic === this.stateTopic) {
          this.onState(msg, { retained: !!packet?.retain });
        }
      });

      client.on('close', () => {
        link.connected = false;
        this.updateStatus();
      });

      client.on('offline', () => {
        link.connected = false;
        this.updateStatus();
      });

      // mqtt.js emits 'error' — listener is required so it never throws uncaught.
      client.on('error', () => {
        // auto-reconnect handles recovery
      });
    });
  }

  emitStatus(state) {
    if (this.lastStatus === state) return;
    this.lastStatus = state;
    this.onStatus(state);
  }

  updateStatus() {
    if (this.destroyed) return;
    const anyConnected = this.links.some((l) => l.connected);
    if (anyConnected) {
      this.emitStatus('online');
    } else {
      this.emitStatus(this.everConnected ? 'offline' : 'connecting');
    }
  }

  startTimers() {
    if (!this.heartbeatTimer) {
      this.heartbeatTimer = setInterval(() => this.sendPresence(), APP_CONFIG.presenceIntervalMs);
    }
    if (!this.pruneTimer) {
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
  }

  emitPresence() {
    this.onPresence(this.peers.size);
  }

  sendPresenceOnLink(link) {
    if (!link.connected) return;
    try {
      link.client.publish(
        this.presenceTopic,
        JSON.stringify({ id: this.clientId, role: this.role, nick: this.nick, ts: Date.now() }),
        { qos: 0 }
      );
    } catch {
      // ignore
    }
  }

  setNick(n) {
    this.nick = String(n || '').trim().slice(0, 12);
    this.sendPresence();
  }

  sendPresence() {
    this.publish(this.presenceTopic, {
      id: this.clientId,
      role: this.role,
      nick: this.nick,
      ts: Date.now(),
    });
  }

  publish(topic, obj, opts = { qos: 0 }) {
    const body = JSON.stringify(obj);
    let sent = 0;
    for (const link of this.links) {
      if (!link.connected || !link.client.connected) continue;
      try {
        link.client.publish(topic, body, opts);
        sent += 1;
      } catch {
        // ignore
      }
    }
    return sent;
  }

  sendDanmaku({ text, nick = '익명', color = '#22d3ee' }) {
    const cleanText = String(text || '').trim().slice(0, 28);
    if (!cleanText) return null;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const payload = {
      id,
      cid: this.clientId,
      text: cleanText,
      nick: String(nick || '익명').trim().slice(0, 12) || '익명',
      color,
      ts: Date.now(),
    };
    const count = this.publish(this.danmakuTopic, payload, { qos: 0 });
    return count > 0 ? id : null;
  }

  publishState(state) {
    return this.publish(
      this.stateTopic,
      { ...state, ts: Date.now() },
      { qos: 0, retain: true }
    );
  }

  reconnectNow() {
    if (this.destroyed) return;
    for (const link of this.links) {
      if (!link.connected && !link.client.reconnecting) {
        try {
          link.client.reconnect();
        } catch {
          // ignore
        }
      }
    }
  }

  _debugDropAll() {
    for (const link of this.links) {
      link.connected = false;
      try {
        link.client.stream?.destroy?.();
      } catch {
        // ignore
      }
    }
    this.updateStatus();
  }

  destroy() {
    this.destroyed = true;
    clearTimeout(this.waitMqttTimer);
    clearInterval(this.heartbeatTimer);
    clearInterval(this.pruneTimer);
    document.removeEventListener('visibilitychange', this._onVisChange);
    window.removeEventListener('online', this._onOnline);
    for (const link of this.links) {
      try {
        link.client.end(true);
      } catch {
        // ignore
      }
    }
    this.links = [];
  }
}
