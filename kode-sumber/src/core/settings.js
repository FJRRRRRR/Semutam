const KEY = 'semutam/v1', store = (() => { try { return window.localStorage; } catch { return null; } })();
/** Layar sentuh sungguhan: penunjuk utama kasar dan memang ada titik sentuh. */
export const isTouch = () => matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
export function defaults() { const t = isTouch(); return { quality: t ? 0 : 1, auto: true, music: 0.6, sfx: 0.9, muted: false, look: 1, invert: false, easy: 1.15, shake: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, rumble: true, deadzone: 0.16, pads: {}, dev: ['auto', 'auto'], skins: [0, 1], mission: 0, level: 0, mode: 'sendiri', best: {} }; }
export function load() { const d = defaults(); try { return { ...d, ...JSON.parse(store?.getItem(KEY) ?? '{}') }; } catch { return d; } }
export function save(s) { try { store?.setItem(KEY, JSON.stringify(s)); } catch { /* penyimpanan dimatikan browser */ } }
