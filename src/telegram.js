// Telegram Mini App integration. Does nothing outside Telegram.
export function initTelegram(win = window, { onDeactivate } = {}) {
  const tg = win.Telegram?.WebApp;
  if (!tg || !tg.initData) return { inTelegram: false };
  try {
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.(); // dragging to move must not close the app
    tg.setHeaderColor?.('#0e2217');
    tg.setBackgroundColor?.('#0e2217');
    const applyInsets = () => {
      const a = tg.safeAreaInset || {}, c = tg.contentSafeAreaInset || {};
      const root = win.document.documentElement.style;
      root.setProperty('--tg-top', `${(a.top || 0) + (c.top || 0)}px`);
      root.setProperty('--tg-bottom', `${(a.bottom || 0) + (c.bottom || 0)}px`);
    };
    applyInsets();
    tg.onEvent?.('safeAreaChanged', applyInsets);
    tg.onEvent?.('contentSafeAreaChanged', applyInsets);
    // minimised to Telegram's bar: the webview may stay "visible", so pause here too
    if (onDeactivate) tg.onEvent?.('deactivated', onDeactivate);
  } catch { /* an older Telegram client: the game still runs */ }
  return { inTelegram: true };
}
