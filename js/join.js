// =========================================================
// DONG 2026 — Mobile Room-Code Join Screen
// =========================================================

export function initJoin() {
  const form = document.getElementById('join-form');
  const input = document.getElementById('join-code');
  const errorEl = document.getElementById('join-error');

  if (!form || !input) return;

  input.addEventListener('input', () => {
    const cleaned = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    if (input.value !== cleaned) input.value = cleaned;
    errorEl?.classList.add('hidden');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    if (code.length < 4 || code.length > 10) {
      errorEl?.classList.remove('hidden');
      input.focus();
      return;
    }
    window.location.href = `${window.location.pathname}?remote=${encodeURIComponent(code)}`;
  });
}
