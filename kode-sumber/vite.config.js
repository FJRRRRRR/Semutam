import { defineConfig } from 'vite';

/**
 * Menanam JS dan CSS ke index.html. Browser menolak memuat berkas modul terpisah
 * dari file:// atau dari bingkai terisolasi, jadi hasil build dibuat satu berkas utuh.
 */
function singleFile() {
  return {
    name: 'single-file', enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html'];
      if (html?.type !== 'asset') throw new Error('index.html tidak ditemukan');
      let out = String(html.source);
      for (const [name, f] of Object.entries(bundle)) {
        if (f.type === 'chunk') {
          const code = f.code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
          out = out.replace(/\s*<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, '').replace('</body>', () => `<script type="module">${code}</script>\n</body>`);
          delete bundle[name];
        } else if (name.endsWith('.css')) {
          // Semua browser yang mendukung WebGL2 mengenal woff2; cadangan woff tidak perlu ikut.
          const css = String(f.source).replace(/,\s*url\((["']?)data:font\/woff;[^)]*\)\s*format\((["']?)woff\2\)/g, '');
          out = out.replace(/\s*<link rel="stylesheet"[^>]*>/, () => `\n<style>${css}</style>`);
          delete bundle[name];
        }
      }
      if (/<script[^>]+src=|<link rel="stylesheet"/.test(out)) throw new Error('Masih ada berkas luar di index.html');
      html.source = out;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [singleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 10_000_000, cssCodeSplit: false, modulePreload: false },
});
