// =========================================================
// DONG 2026 — Mobile Remote Controller (Chapter-Synced + Reliable)
// =========================================================
import { APP_CONFIG, CHAPTERS, MEME_BUTTONS, randomNick } from './config.js';
import { RealtimeRoom } from './realtime.js';
import { keepAwake } from './wakelock.js';

export function initRemote(roomId) {
  const cleanRoom = String(roomId).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'DONG26';
  document.getElementById('remote-room-code').textContent = cleanRoom;

  keepAwake();

  const statusDot = document.getElementById('remote-status-dot');
  const statusText = document.getElementById('remote-status-text');
  const liveBanner = document.getElementById('remote-live');
  const liveLabel = document.getElementById('remote-live-label');
  const liveTitle = document.getElementById('remote-live-title');
  const nickInput = document.getElementById('remote-nick');
  const nickShuffle = document.getElementById('remote-nick-shuffle');
  const comboPill = document.getElementById('remote-combo');
  const contextGrid = document.getElementById('remote-context-grid');
  const grid = document.getElementById('remote-meme-grid');
  const customInput = document.getElementById('remote-custom-input');
  const customSend = document.getElementById('remote-custom-send');
  const feedList = document.getElementById('remote-feed-list');
  const feedback = document.getElementById('remote-feedback');

  // Nickname: load saved or generate fun random nick
  let initialNick = '';
  try {
    initialNick = localStorage.getItem('dong2026_nick') || '';
  } catch {
    // ignore
  }
  if (!initialNick) {
    initialNick = randomNick();
    try {
      localStorage.setItem('dong2026_nick', initialNick);
    } catch {
      // ignore
    }
  }
  nickInput.value = initialNick;

  let firedCount = 0;
  let lastShotAt = 0;
  let shotTimestamps = [];
  let cooldownUntil = 0;
  let currentChapter = -1;
  let lastStateAt = 0;
  let gotAnyState = false;
  let online = false;
  let nickTimer = null;
  let feedbackTimer = null;
  const startedAt = Date.now();
  const queue = [];
  const pending = new Map(); // msgId -> { text, timer }

  const THROTTLE_MS = 300;
  const BURST_LIMIT = 10;
  const BURST_WINDOW_MS = 6000;
  const COOLDOWN_MS = 2500;
  const MAX_QUEUE = 10;

  function setFeedback(text, kind = '') {
    feedback.textContent = text;
    feedback.classList.remove('ok', 'warn');
    if (kind) feedback.classList.add(kind);
    clearTimeout(feedbackTimer);
    if (kind === 'ok') {
      feedbackTimer = setTimeout(() => {
        feedback.classList.remove('ok');
      }, 2600);
    }
  }

  function renderContextButtons(chIdx) {
    const ch = CHAPTERS[chIdx] || CHAPTERS[0];
    const hex = `#${(ch.theme?.primary ?? 0x22d3ee).toString(16).padStart(6, '0')}`;
    contextGrid.innerHTML = '';
    (ch.reactions || []).forEach((label) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'meme-btn context-btn';
      btn.style.setProperty('--btn-color', hex);
      btn.textContent = label;
      btn.addEventListener('click', () => fire(label, hex, btn));
      contextGrid.appendChild(btn);
    });
    currentChapter = ch.id;
  }

  function setLiveStale(reason = '발표 화면 신호 없음', title = '방 코드를 확인하세요') {
    liveBanner.dataset.state = 'stale';
    liveLabel.textContent = reason;
    liveTitle.textContent = title;
  }

  function applyState(msg, { retained = false } = {}) {
    if (!msg || typeof msg.chapter !== 'number') return;
    if (retained && msg.ts && Date.now() - msg.ts > 30000) {
      setLiveStale();
      return;
    }
    const chIdx = Math.max(0, Math.min(CHAPTERS.length - 1, msg.chapter));
    const ch = CHAPTERS[chIdx];
    gotAnyState = true;
    lastStateAt = Date.now();

    if (msg.started) {
      liveBanner.dataset.state = 'live';
      liveLabel.textContent = `LIVE · CH ${ch.code} / ${ch.navLabel}`;
      liveTitle.textContent = ch.koTitle;
    } else {
      liveBanner.dataset.state = 'waiting';
      liveLabel.textContent = '발표 시작 대기 중';
      liveTitle.textContent = '곧 시작 — 미리 탄막 장전!';
    }

    if (chIdx !== currentChapter) {
      renderContextButtons(chIdx);
    }
  }

  function prependFeed(msg) {
    if (!feedList) return;
    const li = document.createElement('li');
    li.className = 'feed-item';
    if (msg.cid && msg.cid === room.clientId) {
      li.classList.add('mine');
    }
    const nickSpan = document.createElement('span');
    nickSpan.className = 'feed-nick';
    nickSpan.textContent = String(msg.nick || '익명').slice(0, 12);
    if (msg.color) nickSpan.style.color = msg.color;

    const textSpan = document.createElement('span');
    textSpan.className = 'feed-text';
    textSpan.textContent = String(msg.text || '').slice(0, 28);

    li.append(nickSpan, textSpan);
    feedList.prepend(li);
    while (feedList.children.length > 6) {
      feedList.lastElementChild?.remove();
    }
  }

  function shakeBtn(btnEl, cls = 'denied') {
    if (!btnEl) return;
    btnEl.classList.remove('fired', 'denied');
    void btnEl.offsetWidth;
    btnEl.classList.add(cls);
    setTimeout(() => btnEl.classList.remove(cls), 260);
  }

  function sendNow(cleanText, nick, color, btnEl) {
    const id = room.sendDanmaku({ text: cleanText, nick, color });
    if (!id) return false;

    firedCount += 1;
    comboPill.textContent = `${firedCount}발`;
    setFeedback(`🚀 "${cleanText}" 전송 중…`);

    const timer = setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        setFeedback('⚠ 전송 지연 — 네트워크 확인', 'warn');
      }
    }, 3500);
    pending.set(id, { text: cleanText, timer });

    try {
      if (navigator.vibrate) navigator.vibrate(18);
    } catch {
      // ignore
    }
    if (btnEl) shakeBtn(btnEl, 'fired');
    return true;
  }

  function flushQueue() {
    if (!online || queue.length === 0) return;
    const item = queue.shift();
    if (!item) return;
    const ok = sendNow(item.text, item.nick, item.color, null);
    if (!ok) {
      queue.unshift(item);
      return;
    }
    if (queue.length > 0) {
      setTimeout(flushQueue, 160);
    }
  }

  const room = new RealtimeRoom({
    roomId: cleanRoom,
    role: 'remote',
    nick: initialNick,
    onStatus: (state) => {
      statusDot.classList.remove('connecting', 'offline');
      if (state === 'online') {
        online = true;
        statusText.textContent = '연결됨';
        flushQueue();
      } else if (state === 'connecting') {
        online = false;
        statusDot.classList.add('connecting');
        statusText.textContent = '연결 중...';
      } else {
        online = false;
        statusDot.classList.add('offline');
        statusText.textContent = '재연결 중';
      }
    },
    onState: applyState,
    onDanmaku: (msg) => {
      prependFeed(msg);
      if (msg.id && pending.has(msg.id)) {
        const entry = pending.get(msg.id);
        clearTimeout(entry.timer);
        pending.delete(msg.id);
        setFeedback(`✓ 전송 완료 "${entry.text}"`, 'ok');
      }
    },
  });
  room.connect();

  // Render initial Ch 00 contextual buttons
  renderContextButtons(0);

  // Presence / state staleness watchdog
  setInterval(() => {
    const now = Date.now();
    if (!gotAnyState) {
      if (now - startedAt > 8000) setLiveStale();
    } else if (now - lastStateAt > APP_CONFIG.stateStaleMs) {
      setLiveStale();
    }
  }, 2000);

  // Nickname changes (debounced presence update)
  const saveAndBroadcastNick = () => {
    const cleaned = nickInput.value.trim().slice(0, 12);
    try {
      localStorage.setItem('dong2026_nick', cleaned);
    } catch {
      // ignore
    }
    room.setNick(cleaned || '익명');
  };

  nickInput.addEventListener('input', () => {
    clearTimeout(nickTimer);
    nickTimer = setTimeout(saveAndBroadcastNick, 400);
  });

  nickShuffle?.addEventListener('click', () => {
    nickInput.value = randomNick();
    saveAndBroadcastNick();
  });

  function fire(text, color, btnEl = null) {
    const now = Date.now();
    const cleanText = String(text || '').trim().slice(0, 28);
    if (!cleanText) return;

    if (now < cooldownUntil) {
      const left = Math.max(1, Math.ceil((cooldownUntil - now) / 1000));
      setFeedback(`🧊 쿨다운 ${left}초`, 'warn');
      shakeBtn(btnEl, 'denied');
      return;
    }

    if (now - lastShotAt < THROTTLE_MS) {
      shakeBtn(btnEl, 'denied');
      return;
    }

    // Burst rate guard
    shotTimestamps = shotTimestamps.filter((t) => now - t < BURST_WINDOW_MS);
    if (shotTimestamps.length >= BURST_LIMIT) {
      cooldownUntil = now + COOLDOWN_MS;
      setFeedback('🔥 너무 빨라요! 잠깐 쿨다운', 'warn');
      shakeBtn(btnEl, 'denied');
      return;
    }

    lastShotAt = now;
    shotTimestamps.push(now);

    const nick = nickInput.value.trim().slice(0, 12) || '익명';
    const sent = sendNow(cleanText, nick, color, btnEl);
    if (!sent) {
      if (queue.length >= MAX_QUEUE) queue.shift();
      queue.push({ text: cleanText, nick, color });
      setFeedback(`📡 연결 대기 중 · ${queue.length}개 대기`, 'warn');
      shakeBtn(btnEl, 'fired');
    }
  }

  // Render 9 global meme buttons
  MEME_BUTTONS.forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `meme-btn${m.wide ? ' wide' : ''}`;
    btn.style.setProperty('--btn-color', m.color);
    btn.textContent = m.text;
    btn.addEventListener('click', () => fire(m.text, m.color, btn));
    grid.appendChild(btn);
  });

  // Custom message send
  const sendCustom = () => {
    const text = customInput.value.trim();
    if (!text) return;
    fire(text, '#22d3ee', customSend);
    customInput.value = '';
  };
  customSend.addEventListener('click', sendCustom);
  customInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      sendCustom();
    }
  });

  window.__dongRemote = {
    room,
    getQueue: () => queue.length,
  };
}
