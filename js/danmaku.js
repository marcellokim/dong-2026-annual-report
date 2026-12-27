// =========================================================
// DONG 2026 — Danmaku Renderer & Telemetry Aggregator
// =========================================================

export class DanmakuManager {
  constructor(layerEl, { onStatsUpdate } = {}) {
    this.layer = layerEl;
    this.onStatsUpdate = onStatsUpdate || (() => {});
    this.laneCount = 9;
    this.laneLastUsed = new Array(this.laneCount).fill(0);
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

  spawn({ text, nick = '익명', color = '#22d3ee' }) {
    const safeText = String(text || '').trim().slice(0, 28);
    if (!safeText) return;
    const safeNick = String(nick || '익명').trim().slice(0, 12) || '익명';

    // Update telemetry
    this.stats.total += 1;
    this.stats.byText.set(safeText, (this.stats.byText.get(safeText) || 0) + 1);
    this.stats.byNick.set(safeNick, (this.stats.byNick.get(safeNick) || 0) + 1);
    this.onStatsUpdate(this.getSnapshot());

    if (!this.layer) return;

    const lane = this.pickLane();
    const topPct = 6 + lane * (82 / this.laneCount) + Math.random() * 2;
    const duration = 5.6 + Math.random() * 2.2;

    const el = document.createElement('div');
    el.className = 'danmaku-item';
    el.style.top = `${topPct}%`;
    el.style.setProperty('--dm-color', color);
    el.style.setProperty('--dm-duration', `${duration}s`);

    const nickSpan = document.createElement('span');
    nickSpan.className = 'dm-nick';
    nickSpan.textContent = safeNick;

    const textSpan = document.createElement('span');
    textSpan.textContent = safeText;

    el.append(nickSpan, textSpan);
    this.layer.appendChild(el);

    el.addEventListener('animationend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), (duration + 0.5) * 1000);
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
}
