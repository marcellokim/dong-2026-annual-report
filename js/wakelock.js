// =========================================================
// DONG 2026 — Screen Wake Lock Helper
// =========================================================

let sentinel = null;
let wanted = false;

export async function keepAwake() {
  wanted = true;
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener?.('release', () => {
        sentinel = null;
      });
    }
  } catch {
    // Unsupported or denied — safe no-op
  }
}

document.addEventListener('visibilitychange', () => {
  if (wanted && document.visibilityState === 'visible') {
    keepAwake();
  }
});
