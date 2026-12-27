// =========================================================
// DONG 2026 — Danmaku Renderer & Telemetry Aggregator
// Supports combo merging, DOM cap, system-only messages, and persistence.
// =========================================================

export class DanmakuManager {
  constructor(layerEl, { onStatsUpdate } = {}) {
    this.layer = layerEl;
    this.onStatsUpdate = onStatsUpdate || (() => {});
    this.laneCount = 9;
    this.laneLastUsed = new Array(this.laneCount).fill(0);
    this.active = new Map(); // text -> { el, badge, count, lastAt }
    this.stats = {
      total: 0,
      byText: new Map(),
      byNick: new Map(),
      slopScore: 99.9,
      overflowed: false,
    };
  }

  pickLane() {
    const now = performance.now();
    let bestLane = 0;
    let oldestTime = Infinity;
    for (let i = 0; i < this.laneCount; i++) {
      if (now - this.laneLastUsed[i] > 1400) {
        bestLane = i;
        break;
      }
      if (this.laneLastUsed[i] < oldestTime) {
        oldestTime = this.laneLastUsed[i];
        bestLane = i;
      }
    }
    this.laneLastUsed[bestLane] = now;
    return bestLane;
  }

  spawn({ text, nick = '익명', color = '#22d3ee' }, { system = false } = {}) {
    const safeText = String(text || '').trim().slice(0, 28);
    if (!safeText) return;
    const safeNick = String(nick || '익명').trim().slice(0, 12) || '익명';

    // Update telemetry only for real audience messages
    if (!system) {
      this.stats.total += 1;
      this.stats.byText.set(safeText, (this.stats.byText.get(safeText) || 0) + 1);
      this.stats.byNick.set(safeNick, (this.stats.byNick.get(safeNick) || 0) + 1);
      this.onStatsUpdate(this.getSnapshot());
    }

    if (!this.layer) return;

    const now = performance.now();
    const existing = this.active.get(safeText);
    if (existing && existing.el.isConnected && now - existing.lastAt < 2000) {
      existing.count += 1;
      existing.lastAt = now;
      existing.badge.textContent = `×${existing.count}`;
      existing.badge.classList.remove('hidden', 'pulse');
      void existing.badge.offsetWidth;
      existing.badge.classList.add('pulse');
      return;
    }

    // Cap live DOM nodes to keep TV/laptop frame rate smooth under spam
    while (this.layer.childElementCount >= 36) {
      const oldest = this.layer.firstElementChild;
      if (!oldest) break;
      if (oldest.dataset.dmText) {
        const mapped = this.active.get(oldest.dataset.dmText);
        if (mapped && mapped.el === oldest) this.active.delete(oldest.dataset.dmText);
      }
      oldest.remove();
    }

    const lane = this.pickLane();
    const topPct = 6 + lane * (82 / this.laneCount) + Math.random() * 2;
    const duration = 5.6 + Math.random() * 2.2;

    const el = document.createElement('div');
    el.className = 'danmaku-item';
    el.dataset.dmText = safeText;
    el.style.top = `${topPct}%`;
    el.style.setProperty('--dm-color', color);
    el.style.setProperty('--dm-duration', `${duration}s`);

    const nickSpan = document.createElement('span');
    nickSpan.className = 'dm-nick';
    nickSpan.textContent = safeNick;

    const textSpan = document.createElement('span');
    textSpan.textContent = safeText;

    const badge = document.createElement('span');
    badge.className = 'dm-combo hidden';

    el.append(nickSpan, textSpan, badge);
    this.layer.appendChild(el);

    this.active.set(safeText, { el, badge, count: 1, lastAt: now });

    const cleanup = () => {
      const mapped = this.active.get(safeText);
      if (mapped && mapped.el === el) {
        this.active.delete(safeText);
      }
      el.remove();
    };
    el.addEventListener('animationend', cleanup, { once: true });
    setTimeout(cleanup, (duration + 0.5) * 1000);
  }

  getSnapshot() {
    let topMeme = { text: '아직 없음', count: 0 };
    for (const [text, count] of this.stats.byText.entries()) {
      if (count > topMeme.count) topMeme = { text, count };
    }
    const topRoasters = [...this.stats.byNick.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([nick, count]) => ({ nick, count }));

    return {
      total: this.stats.total,
      topMeme,
      topRoasters,
      slopScore: this.stats.overflowed ? 100.0 : this.stats.slopScore,
      overflowed: this.stats.overflowed,
    };
  }

  triggerOverflow() {
    this.stats.overflowed = true;
    this.onStatsUpdate(this.getSnapshot());
  }

  serialize() {
    return {
      total: this.stats.total,
      byText: [...this.stats.byText.entries()],
      byNick: [...this.stats.byNick.entries()],
      overflowed: this.stats.overflowed,
    };
  }

  restore(obj) {
    if (!obj || typeof obj !== 'object') return;
    if (typeof obj.total === 'number' && obj.total >= 0) {
      this.stats.total = obj.total;
    }
    if (Array.isArray(obj.byText)) {
      this.stats.byText = new Map(
        obj.byText.filter((e) => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'number')
      );
    }
    if (Array.isArray(obj.byNick)) {
      this.stats.byNick = new Map(
        obj.byNick.filter((e) => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'number')
      );
    }
    if (typeof obj.overflowed === 'boolean') {
      this.stats.overflowed = obj.overflowed;
    }
    this.onStatsUpdate(this.getSnapshot());
  }
}
