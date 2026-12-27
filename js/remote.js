// =========================================================
// DONG 2026 — Mobile Remote Controller
// =========================================================
import { MEME_BUTTONS } from './config.js';
import { RealtimeRoom } from './realtime.js';

export function initRemote(roomId) {
  const cleanRoom = String(roomId).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'DONG26';
  document.getElementById('remote-room-code').textContent = cleanRoom;

  const statusDot = document.getElementById('remote-status-dot');
  const statusText = document.getElementById('remote-status-text');
  const nickInput = document.getElementById('remote-nick');
  const comboPill = document.getElementById('remote-combo');
  const grid = document.getElementById('remote-meme-grid');
  const customInput = document.getElementById('remote-custom-input');
  const customSend = document.getElementById('remote-custom-send');
  const feedback = document.getElementById('remote-feedback');

  // Persist nickname locally
  try {
    nickInput.value = localStorage.getItem('dong2026_nick') || '';
  } catch {
    // ignore
  }
  nickInput.addEventListener('input', () => {
    try {
      localStorage.setItem('dong2026_nick', nickInput.value.trim().slice(0, 12));
    } catch {
      // ignore
    }
  });

  let firedCount = 0;
  let lastShotAt = 0;
  const THROTTLE_MS = 250;

  const room = new RealtimeRoom({
    roomId: cleanRoom,
    role: 'remote',
    onStatus: (state) => {
      statusDot.classList.remove('connecting', 'offline');
      if (state === 'online') {
        statusText.textContent = '연결됨';
      } else if (state === 'connecting') {
        statusDot.classList.add('connecting');
        statusText.textContent = '연결 중...';
      } else {
        statusDot.classList.add('offline');
        statusText.textContent = '재연결 중';
      }
    },
  });
  room.connect();

  function fire(text, color, btnEl = null) {
    const now = Date.now();
    if (now - lastShotAt < THROTTLE_MS) return;
    const cleanText = String(text || '').trim().slice(0, 28);
    if (!cleanText) return;

    const nick = nickInput.value.trim().slice(0, 12) || '익명';
    const ok = room.sendDanmaku({ text: cleanText, nick, color });
    if (!ok) {
      feedback.textContent = '브로커 연결 대기 중... 잠시 후 다시 눌러주세요';
      return;
    }

    lastShotAt = now;
    firedCount += 1;
    comboPill.textContent = `${firedCount}발`;
    feedback.textContent = `"${cleanText}" 발사 완료 🚀`;

    if (navigator.vibrate) {
      navigator.vibrate(18);
    }
    if (btnEl) {
      btnEl.classList.remove('fired');
      void btnEl.offsetWidth;
      btnEl.classList.add('fired');
      setTimeout(() => btnEl.classList.remove('fired'), 160);
    }
  }

  // Render 9 meme buttons
  MEME_BUTTONS.forEach((m) => {
    const btn = document.createElement('button');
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
    fire(text, '#22d3ee');
    customInput.value = '';
  };
  customSend.addEventListener('click', sendCustom);
  customInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      sendCustom();
    }
  });
}
