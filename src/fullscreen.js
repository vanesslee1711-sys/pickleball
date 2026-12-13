// Full screen: Telegram's own (Bot API 8.0+) inside Telegram, the browser API elsewhere.
export function createFullscreen({ tg, doc, onChange } = {}) {
  const useTg = !!(tg && typeof tg.requestFullscreen === 'function' && tg.isVersionAtLeast?.('8.0'));
  const el = doc?.documentElement;
  const browserOk = !!(doc?.fullscreenEnabled && el && typeof el.requestFullscreen === 'function');
  const isOn = () => (useTg ? !!tg.isFullscreen : !!doc?.fullscreenElement);
  const notify = () => onChange?.(isOn());
  if (useTg) { tg.onEvent?.('fullscreenChanged', notify); tg.onEvent?.('fullscreenFailed', notify); }
  else if (browserOk) doc.addEventListener('fullscreenchange', notify);

  async function set(on) {
    if (on === isOn()) return;
    try {
      if (useTg) on ? tg.requestFullscreen() : tg.exitFullscreen();
      else if (browserOk) await (on ? el.requestFullscreen() : doc.exitFullscreen());
    } catch { notify(); /* refused: stay as we are */ }
  }
  return { supported: useTg || browserOk, isOn, set, toggle: () => set(!isOn()) };
}
