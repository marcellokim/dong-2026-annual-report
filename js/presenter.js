// =========================================================
// DONG 2026 — Main Presenter Controller
// =========================================================
import { APP_CONFIG, CHAPTERS, MEME_BUTTONS } from './config.js';
import { AudioEngine } from './audio.js';
import { RealtimeRoom, getOrCreateRoomId } from './realtime.js';
import { DanmakuManager } from './danmaku.js';
import { keepAwake } from './wakelock.js';

const NOOP_SCENE = {
  setChapter() {},
  pulseOnDanmaku() {},
  triggerImpact() {},
  triggerCelebrate() {},
};

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildRemoteUrl(roomId) {
  const url = new URL(window.location.href);
  url.hash = '';
  url.search = `?remote=${encodeURIComponent(roomId)}`;
  return url.toString();
}

function renderQrInto(container, text) {
  if (!container) return;
  if (typeof window.qrcode === 'function') {
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    container.innerHTML = qr.createSvgTag(6, 0);
    return;
  }
  // Fallback retry if CDN script hasn't finished yet
  container.innerHTML = `<div style="font-size:11px;color:#111;padding:12px;">QR 생성 중...</div>`;
  setTimeout(() => {
    if (typeof window.qrcode === 'function') renderQrInto(container, text);
  }, 500);
}

export async function initPresenter() {
  const roomId = getOrCreateRoomId();
  const remoteUrl = buildRemoteUrl(roomId);
  const statsKey = `dong2026_stats_${roomId}`;

  const stageEl = document.getElementById('stage');
  const dotsEl = document.getElementById('chapter-dots');
  const hudChapterLabel = document.getElementById('hud-chapter-label');
  const hudRoomCode = document.getElementById('hud-room-code');
  const hudJoinCode = document.getElementById('hud-join-code');
  const hudAudience = document.getElementById('hud-audience-count');
  const hudStatusDot = document.getElementById('hud-status-dot');
  const hudDanmakuCount = document.getElementById('hud-danmaku-count');
  const progressFill = document.getElementById('progress-fill');
  const subtitleText = document.getElementById('subtitle-text');
  const qrModal = document.getElementById('qr-modal');
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const blackoutOverlay = document.getElementById('blackout-overlay');
  const impactFlash = document.getElementById('impact-flash');
  const egenStamp = document.getElementById('egen-stamp');
  const presenterRoot = document.getElementById('presenter-app');
  const toastStack = document.getElementById('toast-stack');
  const connBanner = document.getElementById('conn-banner');

  hudRoomCode.textContent = roomId;
  if (hudJoinCode) hudJoinCode.textContent = roomId;
  document.getElementById('modal-room-code').textContent = roomId;
  const modalLink = document.getElementById('modal-remote-link');
  modalLink.href = remoteUrl;
  modalLink.textContent = remoteUrl;
  renderQrInto(document.getElementById('modal-qr-box'), remoteUrl);

  const toastLog = [];
  const narrationLog = [];
  const visited = new Set();

  function showToast(text) {
    toastLog.push(text);
    if (!toastStack) return;
    while (toastStack.children.length >= 3) {
      toastStack.firstElementChild?.remove();
    }
    const el = document.createElement('div');
    el.className = 'toast-item glass';
    el.textContent = text;
    toastStack.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 350);
    }, 3200);
  }

  // Core engines (lazy Three.js import so WebGL/import failure never breaks presenter)
  let scene3d = NOOP_SCENE;
  try {
    const mod = await import('./scene3d.js');
    scene3d = new mod.Scene3DEngine(document.getElementById('bg-canvas'));
  } catch (e) {
    console.warn('3D scene disabled:', e);
  }

  const audio = new AudioEngine();
  let audienceCount = 0;
  let currentIndex = 0;
  let started = false;
  let ecgRaf = null;
  let ecgOverdrive = false;
  let ch04RevealedOnce = false;
  let lastPopAt = 0;
  let bannerTimer = null;

  const danmaku = new DanmakuManager(document.getElementById('danmaku-layer'), {
    onStatsUpdate: (snap) => {
      hudDanmakuCount.textContent = `${snap.total} ROASTS`;
      if (currentIndex === 5) updateFinaleStats(snap);
      try {
        sessionStorage.setItem(statsKey, JSON.stringify(danmaku.serialize()));
      } catch {
        // ignore storage errors
      }
    },
  });

  // Restore stats on accidental reload in same tab/session
  try {
    const saved = sessionStorage.getItem(statsKey);
    if (saved) danmaku.restore(JSON.parse(saved));
  } catch {
    // ignore
  }

  let realtime;
  const syncState = () => {
    realtime?.publishState({ chapter: currentIndex, started });
  };

  realtime = new RealtimeRoom({
    roomId,
    role: 'presenter',
    onStatus: (state) => {
      hudStatusDot.classList.remove('connecting', 'offline');
      if (state === 'online') {
        clearTimeout(bannerTimer);
        bannerTimer = null;
        connBanner?.classList.add('hidden');
        syncState();
      } else {
        if (state === 'connecting') hudStatusDot.classList.add('connecting');
        if (state === 'offline') hudStatusDot.classList.add('offline');
        if (!bannerTimer) {
          bannerTimer = setTimeout(() => {
            connBanner?.classList.remove('hidden');
          }, 4000);
        }
      }
    },
    onPresence: (count) => {
      audienceCount = count;
      const text = `${count}명 접속`;
      hudAudience.textContent = text;
      document.getElementById('modal-audience').textContent = text;
      const openingAud = document.getElementById('opening-audience');
      if (openingAud) openingAud.textContent = text;
    },
    onJoin: (nick) => {
      showToast(`🎉 ${nick} 입장`);
    },
    onDanmaku: (msg) => {
      danmaku.spawn(msg);
      scene3d.pulseOnDanmaku(msg.color);
      const now = performance.now();
      if (now - lastPopAt > 90) {
        lastPopAt = now;
        audio.playDanmakuPop();
      }
    },
  });
  realtime.connect();
  setInterval(syncState, APP_CONFIG.stateIntervalMs);

  // Build bottom chapter dots
  CHAPTERS.forEach((ch) => {
    const btn = document.createElement('button');
    btn.className = 'chapter-dot';
    btn.textContent = `${ch.code}`;
    btn.title = `${ch.code} ${ch.navLabel}`;
    btn.addEventListener('click', () => goToChapter(ch.id));
    dotsEl.appendChild(btn);
  });

  function stopEcg() {
    if (ecgRaf) {
      cancelAnimationFrame(ecgRaf);
      ecgRaf = null;
    }
  }

  function startEcgLoop() {
    stopEcg();
    const canvas = document.getElementById('ecg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let offset = 0;
    const samples = new Array(240).fill(0);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const speed = ecgOverdrive ? 2.1 : 1.35;
      offset += speed;

      // Realistic ECG spike waveform
      const phase = (offset % 62) / 62;
      let val = 0;
      if (phase > 0.12 && phase < 0.18) val = -0.18;
      else if (phase >= 0.18 && phase < 0.21) val = 0.22;
      else if (phase >= 0.21 && phase < 0.25) val = -0.95;
      else if (phase >= 0.25 && phase < 0.29) val = 0.42;
      else if (phase >= 0.42 && phase < 0.56) val = -0.22 * Math.sin(((phase - 0.42) / 0.14) * Math.PI);
      val += (Math.random() - 0.5) * 0.04;
      if (ecgOverdrive) val *= 1.15;

      samples.shift();
      samples.push(val);

      ctx.clearRect(0, 0, w, h);

      // Grid lines
      ctx.strokeStyle = 'rgba(34,211,238,0.12)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // ECG trace
      ctx.beginPath();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = ecgOverdrive ? '#fb7185' : '#a3e635';
      ctx.shadowColor = ecgOverdrive ? '#fb7185' : '#a3e635';
      ctx.shadowBlur = 10;
      for (let i = 0; i < samples.length; i++) {
        const x = (i / (samples.length - 1)) * w;
        const y = h * 0.62 + samples[i] * (h * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      ecgRaf = requestAnimationFrame(draw);
    };
    draw();
  }

  function renderGallery(photos = []) {
    const colsClass =
      photos.length >= 3 ? 'cols-3' : photos.length === 2 ? 'cols-2' : 'cols-1';
    return `
      <div class="gallery-grid ${colsClass}">
        ${photos
          .map(
            (p) => `
          <div class="photo-card" data-caption="${escapeHtml(p.caption)}" data-src="${escapeHtml(p.src)}">
            <img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.caption)}" loading="lazy" style="object-position:${escapeHtml(p.pos || 'center center')}" />
            <div class="photo-placeholder hidden">
              <div class="ph-icon">📸</div>
              <div class="ph-file">assets/photos/${escapeHtml(p.file)}</div>
              <div class="ph-tip">구글 포토 사진 저장하면 자동 표시됨</div>
            </div>
            <div class="photo-caption">
              <span>${escapeHtml(p.caption)}</span>
              <span style="opacity:.72;font-family:var(--font-mono);font-size:10px;letter-spacing:.08em;">${escapeHtml(p.tag || p.file)}</span>
            </div>
          </div>`
          )
          .join('')}
      </div>
    `;
  }

  function renderF45Monitor(ch) {
    const t = ch.telemetry;
    return `
      <div class="f45-monitor glass tilt-card" id="f45-monitor">
        <div class="panel-head">
          <div>
            <div class="kpi-label">BIO-COLLAPSE MONITOR</div>
            <div class="panel-title">45-MIN MENTAL BREAKDOWN</div>
          </div>
          <span class="status-pill" id="f45-status-pill">ACTIVE · 188 BPM</span>
        </div>
        <div class="phase-list">
          ${t.phases
            .map(
              (p) => `
            <div class="phase-row">
              <div class="phase-meta">
                <span class="phase-range">${escapeHtml(p.range)}</span>
                <span class="phase-label">${escapeHtml(p.label)}</span>
                <strong class="phase-pct">${p.pct}%</strong>
              </div>
              <div class="phase-track">
                <div class="phase-fill ${escapeHtml(p.state)}" style="width:${p.pct}%"></div>
              </div>
            </div>`
            )
            .join('')}
        </div>
        <div class="mini-telemetry-grid">
          ${t.metrics
            .map(
              (m) => `
            <div class="mini-tile">
              <div class="kpi-label">${escapeHtml(m.k)}</div>
              <div class="mini-val" ${m.id ? `id="${escapeHtml(m.id)}"` : ''}>${escapeHtml(m.v)}</div>
            </div>`
            )
            .join('')}
        </div>
        <div class="archive-stamp">
          <span>NO VISUAL EVIDENCE</span>
          <span>${escapeHtml(t.archiveNote)}</span>
        </div>
      </div>
    `;
  }

  function renderIncidentXray(ch) {
    const f = ch.forensics;
    return `
      <div class="xray-dossier glass tilt-card" id="xray-dossier">
        <div class="panel-head">
          <div>
            <div class="kpi-label">MEDICAL X-RAY TELEMETRY</div>
            <div class="panel-title">${escapeHtml(f.caseId)}</div>
          </div>
          <span class="alert-pill">PINKY: 13%</span>
        </div>
        <div class="xray-stage">
          <div class="xray-scanline"></div>
          <svg class="xray-svg" viewBox="0 0 280 230" role="img" aria-label="Right hand X-ray showing pinky fracture">
            <defs>
              <filter id="xrayGlowBlue" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="xrayGlowRed" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="3.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <!-- Hand silhouette outline -->
            <path d="M84 214 L74 166 L44 134 C38 126 48 114 58 121 L78 139 L72 80 C72 68 88 68 89 80 L94 114 L98 46 C98 34 116 34 116 46 L118 110 L127 38 C128 26 146 27 145 39 L142 112 L156 54 C159 42 176 46 173 58 L164 118 L184 82 C190 71 206 79 199 91 L176 154 L166 214 Z"
              fill="rgba(56, 189, 248, 0.06)" stroke="rgba(56, 189, 248, 0.28)" stroke-width="1.5" />

            <!-- Wrist / carpals -->
            <g filter="url(#xrayGlowBlue)" stroke="#38bdf8" stroke-linecap="round" stroke-linejoin="round" fill="rgba(56,189,248,0.16)">
              <rect x="92" y="182" width="16" height="12" rx="4" />
              <rect x="111" y="180" width="17" height="13" rx="4" />
              <rect x="131" y="181" width="17" height="13" rx="4" />
              <rect x="150" y="183" width="14" height="11" rx="4" />

              <!-- Thumb (OK) -->
              <line x1="92" y1="176" x2="73" y2="149" stroke-width="8" />
              <line x1="71" y1="145" x2="54" y2="127" stroke-width="6.5" />

              <!-- Index (OK) -->
              <line x1="100" y1="176" x2="86" y2="126" stroke-width="7.5" />
              <line x1="85" y1="121" x2="81" y2="96" stroke-width="6" />
              <line x1="80" y1="92" x2="79" y2="78" stroke-width="5" />

              <!-- Middle (OK) -->
              <line x1="118" y1="174" x2="112" y2="117" stroke-width="8" />
              <line x1="111" y1="112" x2="108" y2="76" stroke-width="6.5" />
              <line x1="108" y1="71" x2="107" y2="48" stroke-width="5.2" />

              <!-- Ring (OK) -->
              <line x1="138" y1="175" x2="136" y2="119" stroke-width="7.5" />
              <line x1="136" y1="114" x2="136" y2="78" stroke-width="6" />
              <line x1="136" y1="73" x2="136" y2="44" stroke-width="4.8" />
            </g>

            <!-- Pinky / 5th metacarpal (CRITICAL) -->
            <g class="pinky-critical" filter="url(#xrayGlowRed)" stroke="#ef4444" stroke-linecap="round">
              <line x1="156" y1="177" x2="165" y2="138" stroke-width="7.5" />
              <line x1="168" y1="131" x2="177" y2="106" stroke-width="6" />
              <line x1="180" y1="102" x2="191" y2="85" stroke-width="4.8" />
              <!-- Fracture crack -->
              <polyline points="159,136 167,131 164,126 173,121" fill="none" stroke="#fde047" stroke-width="2.4" />
            </g>

            <!-- Target reticle -->
            <g class="xray-reticle">
              <circle cx="171" cy="124" r="24" fill="rgba(239,68,68,0.08)" stroke="#ef4444" stroke-width="1.6" stroke-dasharray="5 4" />
              <circle cx="171" cy="124" r="10" fill="none" stroke="#fb923c" stroke-width="1.2" />
              <line x1="195" y1="124" x2="218" y2="110" stroke="#fb923c" stroke-width="1.4" />
              <line x1="218" y1="110" x2="270" y2="110" stroke="#fb923c" stroke-width="1.4" />
              <text x="270" y="103" text-anchor="end" fill="#fb7185" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">PINKY -87%</text>
              <text x="270" y="123" text-anchor="end" fill="#fde68a" font-family="JetBrains Mono, monospace" font-size="9">FRACTURE ALERT</text>
            </g>

            <text x="14" y="22" fill="#38bdf8" font-family="JetBrains Mono, monospace" font-size="9.5" opacity="0.85">R-HAND // AP VIEW</text>
            <text x="14" y="218" fill="rgba(226,232,255,0.58)" font-family="JetBrains Mono, monospace" font-size="9">WALL DMG: 0%  |  PRIDE: -100%</text>
          </svg>
        </div>
        <div class="xray-diagnosis">
          <div class="kpi-label">DIAGNOSIS</div>
          <div class="diag-text">${escapeHtml(f.diagnosis)}</div>
        </div>
        <div class="denied-row">
          ${f.rejectedIds
            .map((id) => `<span class="denied-chip">${escapeHtml(id)} ❌ DENIED</span>`)
            .join('')}
        </div>
        <div class="archive-stamp danger">
          <span>NO SCENE PHOTO</span>
          <span>${escapeHtml(f.cctvNote)}</span>
        </div>
      </div>
    `;
  }

  function renderYulchonEmailCard(ch) {
    const mail = ch.offerEmail;
    return `
      <div class="email-showcase glass tilt-card" data-lightbox-src="${escapeHtml(mail.src)}" data-caption="${escapeHtml(mail.caption)}">
        <div class="email-chrome">
          <div class="chrome-dots">
            <span></span><span></span><span></span>
          </div>
          <span class="chrome-label">OFFICIAL DISPATCH · INBOX</span>
          <span class="verified-pill">${escapeHtml(mail.badge)}</span>
        </div>
        <div class="email-meta">
          <div class="email-meta-row">
            <span class="meta-key">FROM</span>
            <span class="meta-val">${escapeHtml(mail.from)}</span>
          </div>
          <div class="email-meta-row">
            <span class="meta-key">SUBJECT</span>
            <span class="meta-val highlight">${escapeHtml(mail.subject)}</span>
          </div>
        </div>
        <div class="email-shot-frame">
          <img src="${escapeHtml(mail.src)}" alt="${escapeHtml(mail.caption)}" />
        </div>
        <div class="email-foot">
          <span>${escapeHtml(mail.caption)}</span>
          <span class="zoom-hint">CLICK TO ZOOM ↗</span>
        </div>
      </div>
    `;
  }

  function wireTiltCards() {
    stageEl.querySelectorAll('.tilt-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(1000px) rotateY(${px * 9}deg) rotateX(${-py * 7}deg) scale(1.015)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });

      const zoomSrc = card.dataset.lightboxSrc;
      if (zoomSrc) {
        card.addEventListener('click', () => {
          lightboxImg.src = zoomSrc;
          lightboxCaption.textContent = card.dataset.caption || '';
          lightbox.classList.remove('hidden');
        });
      }
    });
  }

  function wirePhotoCards() {
    stageEl.querySelectorAll('.photo-card').forEach((card) => {
      const img = card.querySelector('img');
      const ph = card.querySelector('.photo-placeholder');

      if (img) {
        img.addEventListener('error', () => {
          img.classList.add('hidden');
          ph.classList.remove('hidden');
        });
      }

      // 3D tilt hover
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(900px) rotateY(${px * 12}deg) rotateX(${-py * 10}deg) scale(1.02)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });

      // Lightbox on click if image loaded
      card.addEventListener('click', () => {
        if (!img || img.classList.contains('hidden')) return;
        lightboxImg.src = img.src;
        lightboxCaption.textContent = card.dataset.caption || '';
        lightbox.classList.remove('hidden');
      });
    });
  }

  function triggerIncidentImpact() {
    audio.playImpact();
    scene3d.triggerImpact();
    presenterRoot.classList.remove('shake-hard');
    impactFlash.classList.remove('active');
    void presenterRoot.offsetWidth;
    presenterRoot.classList.add('shake-hard');
    impactFlash.classList.add('active');

    egenStamp.classList.remove('hidden');
    const xrayCard = document.getElementById('xray-dossier');
    if (xrayCard) {
      xrayCard.classList.remove('impact-pulse');
      void xrayCard.offsetWidth;
      xrayCard.classList.add('impact-pulse');
      clearTimeout(triggerIncidentImpact._x);
      triggerIncidentImpact._x = setTimeout(() => {
        xrayCard.classList.remove('impact-pulse');
      }, 900);
    }
    clearTimeout(triggerIncidentImpact._t);
    triggerIncidentImpact._t = setTimeout(() => {
      egenStamp.classList.add('hidden');
    }, 2200);
  }

  function updateFinaleStats(snap) {
    const totalEl = document.getElementById('stat-total');
    const memeEl = document.getElementById('stat-top-meme');
    const memeSubEl = document.getElementById('stat-top-meme-sub');
    const roasterList = document.getElementById('stat-roasters');
    const slopFill = document.getElementById('slop-fill');
    const slopVal = document.getElementById('slop-value');

    if (totalEl) totalEl.textContent = snap.total.toLocaleString();
    if (memeEl) memeEl.textContent = snap.topMeme.text;
    if (memeSubEl) memeSubEl.textContent = `${snap.topMeme.count}회 발사됨`;
    if (roasterList) {
      roasterList.innerHTML = snap.topRoasters.length
        ? snap.topRoasters
            .map(
              (r, i) => `
          <div class="roaster-row">
            <span>#${i + 1} ${escapeHtml(r.nick)}</span>
            <strong style="color:var(--accent-2);">${r.count}발</strong>
          </div>`
            )
            .join('')
        : `<div class="roaster-row"><span>아직 탄막 없음</span><span>0발</span></div>`;
    }
    if (slopFill && slopVal) {
      slopFill.style.width = `${snap.slopScore}%`;
      if (snap.overflowed) {
        slopFill.classList.add('overflow');
        slopVal.textContent = '100.0% OVERFLOW 🔥';
      } else {
        slopFill.classList.remove('overflow');
        slopVal.textContent = '99.9%';
      }
    }
  }

  function renderChapter(index) {
    stopEcg();
    const ch = CHAPTERS[index];
    document.body.dataset.chapter = String(index);
    hudChapterLabel.textContent = `CH ${ch.code} / ${ch.navLabel}`;
    subtitleText.textContent = ch.subtitle;
    progressFill.style.width = `${((index + 1) / CHAPTERS.length) * 100}%`;

    dotsEl.querySelectorAll('.chapter-dot').forEach((d, idx) => {
      d.classList.toggle('active', idx === index);
    });

    if (index === 0) {
      stageEl.innerHTML = `
        <section class="chapter-view opening-layout">
          <div>
            <div class="hero-kicker"><span class="pulse-dot"></span> ${escapeHtml(ch.kicker)}</div>
            <h1 class="hero-title opening">${escapeHtml(ch.title).replace('\n', '<br/>')}</h1>
            <div class="hero-ko">${escapeHtml(ch.koTitle)}</div>
            <p class="hero-desc">${escapeHtml(ch.slogan)}</p>
            <div class="badge-row">
              ${ch.badges.map((b) => `<span class="badge">${escapeHtml(b)}</span>`).join('')}
            </div>
          </div>
          <div class="qr-card glass">
            <div class="eyebrow">SCAN TO ROAST LIVE</div>
            <div class="qr-frame" id="opening-qr-box"></div>
            <div class="qr-room-meta">
              ROOM <strong>${roomId}</strong> · <span id="opening-audience">${audienceCount}명 접속</span>
            </div>
            <a class="remote-link" href="${escapeHtml(remoteUrl)}" target="_blank" rel="noopener">
              폰 없이 테스트 열기 ↗
            </a>
          </div>
        </section>
      `;
      renderQrInto(document.getElementById('opening-qr-box'), remoteUrl);
    } else if (index === 1) {
      stageEl.innerHTML = `
        <section class="chapter-view two-col">
          <div>
            <div class="hero-kicker">${escapeHtml(ch.kicker)}</div>
            <h1 class="hero-title">${escapeHtml(ch.title).replace('\n', '<br/>')}</h1>
            <div class="hero-ko">${escapeHtml(ch.koTitle)}</div>
            <p class="hero-desc">${escapeHtml(ch.desc)}</p>
            <div class="kpi-grid">
              ${ch.kpis
                .map(
                  (k) => `
                <div class="kpi-card glass">
                  <div class="kpi-label">${escapeHtml(k.label)}</div>
                  <div class="kpi-value grad-text">${escapeHtml(k.value)}</div>
                  <div class="kpi-sub">${escapeHtml(k.sub)}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>
          ${renderGallery(ch.photos)}
        </section>
      `;
      wirePhotoCards();
    } else if (index === 2) {
      ecgOverdrive = false;
      stageEl.innerHTML = `
        <section class="chapter-view two-col">
          <div>
            <div class="hero-kicker">${escapeHtml(ch.kicker)}</div>
            <h1 class="hero-title">${escapeHtml(ch.title).replace('\n', '<br/>')}</h1>
            <div class="hero-ko">${escapeHtml(ch.koTitle)}</div>
            <p class="hero-desc">${escapeHtml(ch.desc)}</p>
            <div class="ecg-panel glass">
              <div class="ecg-header">
                <div>
                  <div class="kpi-label">REALTIME CARDIAC TELEMETRY</div>
                  <div class="bpm-readout" id="bpm-readout">188 BPM</div>
                </div>
                <button class="btn-action" id="btn-boost">⚡ INTENSITY BOOST</button>
              </div>
              <canvas id="ecg-canvas" width="600" height="112"></canvas>
            </div>
            <div class="kpi-grid">
              ${ch.kpis
                .map(
                  (k) => `
                <div class="kpi-card glass">
                  <div class="kpi-label">${escapeHtml(k.label)}</div>
                  <div class="kpi-value grad-text">${escapeHtml(k.value)}</div>
                  <div class="kpi-sub">${escapeHtml(k.sub)}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>
          ${renderF45Monitor(ch)}
        </section>
      `;
      wireTiltCards();
      startEcgLoop();
      document.getElementById('btn-boost')?.addEventListener('click', () => {
        ecgOverdrive = !ecgOverdrive;
        const readout = document.getElementById('bpm-readout');
        if (readout) {
          readout.textContent = ecgOverdrive ? '210 BPM 🔥' : '188 BPM';
          readout.classList.toggle('overdrive', ecgOverdrive);
        }
        const monitor = document.getElementById('f45-monitor');
        if (monitor) monitor.classList.toggle('overdrive', ecgOverdrive);
        const pill = document.getElementById('f45-status-pill');
        if (pill) {
          pill.textContent = ecgOverdrive ? 'CRITICAL · SOUL DETACHED' : 'ACTIVE · 188 BPM';
        }
        const regret = document.getElementById('f45-regret-val');
        if (regret) regret.textContent = ecgOverdrive ? '999% 🔥' : '99.9%';
        audio.playBeepAlarm();
        scene3d.pulseOnDanmaku('#fb7185');
      });
    } else if (index === 3) {
      stageEl.innerHTML = `
        <section class="chapter-view two-col">
          <div>
            <div class="hero-kicker">⚠ ${escapeHtml(ch.kicker)}</div>
            <h1 class="hero-title">${escapeHtml(ch.title).replace('\n', '<br/>')}</h1>
            <div class="hero-ko">${escapeHtml(ch.koTitle)}</div>
            <p class="hero-desc">${escapeHtml(ch.desc)}</p>
            <div class="timeline">
              ${ch.timeline
                .map(
                  (t) => `
                <div class="timeline-item">
                  <div class="timeline-time">${escapeHtml(t.time)}</div>
                  <div class="timeline-body">${escapeHtml(t.text)}</div>
                </div>`
                )
                .join('')}
            </div>
            <div class="damage-bars">
              <div class="damage-bar-card">
                <div class="bar-head"><span>피시방 벽 내구도</span><strong style="color:#4ade80;">100%</strong></div>
                <div class="bar-track"><div class="bar-fill safe" style="width:100%"></div></div>
              </div>
              <div class="damage-bar-card">
                <div class="bar-head"><span>새끼손가락 내구도</span><strong style="color:#fb923c;">13%</strong></div>
                <div class="bar-track"><div class="bar-fill danger" style="width:13%"></div></div>
              </div>
            </div>
            <div style="margin-top:16px;">
              <button class="btn-action" id="btn-replay-impact">💥 REPLAY IMPACT</button>
            </div>
          </div>
          ${renderIncidentXray(ch)}
        </section>
      `;
      wireTiltCards();
      document.getElementById('btn-replay-impact')?.addEventListener('click', triggerIncidentImpact);
    } else if (index === 4) {
      stageEl.innerHTML = `
        <section class="chapter-view two-col">
          <div>
            <div class="hero-kicker">★ ${escapeHtml(ch.kicker)}</div>
            <h1 class="hero-title grad-text">${escapeHtml(ch.title).replace('\n', '<br/>')}</h1>
            <div class="hero-ko">${escapeHtml(ch.koTitle)}</div>
            <p class="hero-desc">${escapeHtml(ch.desc)}</p>
            <div class="badge-row">
              ${ch.tags.map((t) => `<span class="gold-tag">${escapeHtml(t)}</span>`).join('')}
            </div>
            <div style="margin-top:24px;">
              <button class="btn-action" id="btn-celebrate">✨ CELEBRATE</button>
            </div>
          </div>
          ${renderYulchonEmailCard(ch)}
        </section>
      `;
      wireTiltCards();
      document.getElementById('btn-celebrate')?.addEventListener('click', () => {
        audio.playPrestigeChord();
        scene3d.triggerCelebrate();
        for (let i = 0; i < 6; i++) {
          setTimeout(() => {
            danmaku.spawn(
              {
                text: i % 2 === 0 ? '율촌 폼 미쳤다' : '유일한 알맹이',
                nick: 'SYSTEM',
                color: '#fbbf24',
              },
              { system: true }
            );
          }, i * 160);
        }
      });
    } else if (index === 5) {
      stageEl.innerHTML = `
        <section class="chapter-view finale-layout">
          <div>
            <div class="hero-kicker" style="justify-content:center;">${escapeHtml(ch.kicker)}</div>
            <h1 class="hero-title grad-text">${escapeHtml(ch.title).replace('\n', '<br/>')}</h1>
            <div class="hero-ko">${escapeHtml(ch.koTitle)}</div>
            <p class="hero-desc" style="margin:12px auto 0;">${escapeHtml(ch.desc)}</p>
          </div>
          <div class="finale-stats">
            <div class="stat-tile glass">
              <div class="kpi-label">TOTAL ROASTS FIRED</div>
              <div class="stat-big grad-text" id="stat-total">0</div>
              <div class="kpi-sub">실시간 누적 탄막 수</div>
            </div>
            <div class="stat-tile glass">
              <div class="kpi-label">TOP ROAST MEME #1</div>
              <div class="stat-big" id="stat-top-meme" style="font-size:clamp(24px,3vw,40px);">아직 없음</div>
              <div class="kpi-sub" id="stat-top-meme-sub">0회 발사됨</div>
            </div>
            <div class="stat-tile glass">
              <div class="kpi-label">TOP 3 ROASTERS</div>
              <div class="roaster-list" id="stat-roasters"></div>
            </div>
          </div>
          <div class="slop-meter glass">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
              <div style="text-align:left;">
                <div class="kpi-label">AI SLOP INTEGRITY METER</div>
                <div id="slop-value" style="font-family:var(--font-mono);font-size:18px;font-weight:700;margin-top:4px;">99.9%</div>
              </div>
              <button class="btn-action" id="btn-overflow">PUSH TO 100.0%</button>
            </div>
            <div class="slop-track"><div class="slop-fill" id="slop-fill" style="width:99.9%"></div></div>
          </div>
        </section>
      `;
      updateFinaleStats(danmaku.getSnapshot());
      document.getElementById('btn-overflow')?.addEventListener('click', () => {
        danmaku.triggerOverflow();
        audio.playImpact();
        scene3d.triggerCelebrate();
      });
    }
  }

  function applyChapter(index, { withSound = true } = {}) {
    const ch = CHAPTERS[index];
    currentIndex = index;
    scene3d.setChapter(index, ch.theme);
    renderChapter(index);
    syncState();

    if (started && withSound) {
      audio.playTransition();
      if (index === 4) audio.playPrestigeChord();
      if (!visited.has(index)) {
        visited.add(index);
        narrationLog.push(index);
        audio.playNarration(ch.audio, ch.ttsText);
      }
    }
  }

  function goToChapter(index) {
    const target = Math.max(0, Math.min(CHAPTERS.length - 1, index));
    if (target === currentIndex && started) return;

    // Dramatic 1-second blackout on first entry to Ch 04
    if (target === 4 && started && !ch04RevealedOnce) {
      ch04RevealedOnce = true;
      audio.stopTts();
      blackoutOverlay.classList.remove('hidden', 'fade-out');
      setTimeout(() => {
        applyChapter(target);
        blackoutOverlay.classList.add('fade-out');
        setTimeout(() => blackoutOverlay.classList.add('hidden'), 650);
      }, 1050);
      return;
    }

    applyChapter(target);
  }

  function fireDemoDanmaku() {
    const samples = [...MEME_BUTTONS].sort(() => Math.random() - 0.5).slice(0, 5);
    const fakeNicks = ['민수', '지훈', '현우', '성민', '영희'];
    samples.forEach((m, i) => {
      setTimeout(() => {
        const msg = { text: m.text, nick: fakeNicks[i % fakeNicks.length], color: m.color };
        danmaku.spawn(msg, { system: true });
        scene3d.pulseOnDanmaku(msg.color);
        const now = performance.now();
        if (now - lastPopAt > 90) {
          lastPopAt = now;
          audio.playDanmakuPop();
        }
      }, i * 240);
    });
  }

  // Initial silent render of Ch 00
  applyChapter(0, { withSound: false });

  // Idle cursor / HUD auto-hide
  let idleTimer = null;
  const resetIdle = () => {
    presenterRoot.classList.remove('is-idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (started && qrModal.classList.contains('hidden') && lightbox.classList.contains('hidden')) {
        presenterRoot.classList.add('is-idle');
      }
    }, 2500);
  };
  window.addEventListener('pointermove', resetIdle, { passive: true });
  window.addEventListener('pointerdown', resetIdle, { passive: true });

  // Touch swipe navigation on stage
  let swipeStart = null;
  stageEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    swipeStart = { x: e.clientX, y: e.clientY };
  });
  stageEl.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || !swipeStart) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 50) {
      goToChapter(dx < 0 ? currentIndex + 1 : currentIndex - 1);
    }
  });

  // Blur clicked buttons so Space / Enter always acts as slide navigation
  presenterRoot.addEventListener('click', (e) => {
    const btn = e.target.closest?.('button');
    if (btn) setTimeout(() => btn.blur(), 0);
  });

  // Start overlay
  function startShow() {
    if (started) return;
    started = true;
    audio.unlock();
    keepAwake();
    const overlay = document.getElementById('start-overlay');
    overlay.classList.add('leaving');
    setTimeout(() => overlay.classList.add('hidden'), 620);
    audio.playTransition();
    if (!visited.has(currentIndex)) {
      visited.add(currentIndex);
      narrationLog.push(currentIndex);
      audio.playNarration(CHAPTERS[currentIndex].audio, CHAPTERS[currentIndex].ttsText);
    }
    syncState();
    resetIdle();
  }

  document.getElementById('btn-start').addEventListener('click', () => {
    document.documentElement.requestFullscreen?.().catch(() => {});
    startShow();
  });
  document.getElementById('btn-start-windowed')?.addEventListener('click', () => {
    startShow();
  });

  // Buttons
  document.getElementById('btn-prev').addEventListener('click', () => goToChapter(currentIndex - 1));
  document.getElementById('btn-next').addEventListener('click', () => goToChapter(currentIndex + 1));

  const toggleQr = () => {
    qrModal.classList.toggle('hidden');
    resetIdle();
  };
  document.getElementById('btn-toggle-qr').addEventListener('click', toggleQr);
  document.getElementById('btn-join-chip')?.addEventListener('click', toggleQr);
  document.getElementById('btn-close-qr').addEventListener('click', () => qrModal.classList.add('hidden'));
  qrModal.addEventListener('click', (e) => {
    if (e.target === qrModal) qrModal.classList.add('hidden');
  });

  document.getElementById('btn-close-lightbox').addEventListener('click', () => lightbox.classList.add('hidden'));
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) lightbox.classList.add('hidden');
  });

  document.getElementById('btn-toggle-tts').addEventListener('click', () => {
    audio.unlock();
    if (audio.currentAudio || (window.speechSynthesis && window.speechSynthesis.speaking)) {
      audio.stopTts();
    } else {
      const ch = CHAPTERS[currentIndex];
      audio.playNarration(ch.audio, ch.ttsText);
    }
  });

  const bgmBtn = document.getElementById('btn-toggle-bgm');
  bgmBtn.addEventListener('click', () => {
    audio.unlock();
    const on = audio.toggleBgm();
    bgmBtn.classList.toggle('active', on);
  });

  document.getElementById('btn-demo-danmaku').addEventListener('click', () => {
    audio.unlock();
    fireDemoDanmaku();
  });

  document.getElementById('btn-fullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  // Keyboard & presentation clicker shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (!started && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      document.getElementById('btn-start').click();
      return;
    }
    const navKeys = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'ArrowLeft', 'ArrowUp', 'PageUp', 'Home', 'End'];
    if (e.repeat && navKeys.includes(e.key)) return;

    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
      case 'PageDown':
      case ' ':
        e.preventDefault();
        goToChapter(currentIndex + 1);
        break;
      case 'Enter':
        if (e.target === document.body) {
          e.preventDefault();
          goToChapter(currentIndex + 1);
        }
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'PageUp':
        e.preventDefault();
        goToChapter(currentIndex - 1);
        break;
      case 'Home':
        e.preventDefault();
        goToChapter(0);
        break;
      case 'End':
        e.preventDefault();
        goToChapter(CHAPTERS.length - 1);
        break;
      case '1':
      case '2':
      case '3':
      case '4':
      case '5':
      case '6':
        goToChapter(Number(e.key) - 1);
        break;
      case 'q':
      case 'Q':
        toggleQr();
        break;
      case 'v':
      case 'V':
        document.getElementById('btn-toggle-tts').click();
        break;
      case 'b':
      case 'B':
        bgmBtn.click();
        break;
      case 't':
      case 'T':
        fireDemoDanmaku();
        break;
      case 'f':
      case 'F':
        document.getElementById('btn-fullscreen').click();
        break;
      case 'Escape':
        qrModal.classList.add('hidden');
        lightbox.classList.add('hidden');
        break;
    }
  });

  window.__dong = {
    realtime,
    danmaku,
    getIndex: () => currentIndex,
    goToChapter,
    toastLog,
    narrationLog,
  };
}
