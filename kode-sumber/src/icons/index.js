const raw = import.meta.glob('./*.svg', { query: '?raw', import: 'default', eager: true });
/** Ikon SVG menurut nama berkas. */
export const ICON = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.slice(2, -4), v.trim()]));
export const iconUrl = (k) => 'data:image/svg+xml,' + encodeURIComponent(ICON[k]);
