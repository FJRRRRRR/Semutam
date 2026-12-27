# Semutam

Game 3D sudut pandang semut di satu halaman rumah. Dibuat dengan HTML5, CSS3, JavaScript (ES Modules), GLSL, JSON, SVG, dan Three.js. Tidak ada gambar, model, atau berkas suara dari luar: semuanya dibuat oleh kode.

## Main
Klik dua kali `MAINKAN.html`, buka dengan Chrome atau Edge. Tidak perlu internet.

## Mengubah kode
Butuh Node.js 22 atau lebih baru.

    npm install
    npm run dev      # buka alamat yang muncul
    npm run build    # hasil: dist/index.html, satu berkas utuh
    npm test         # pemain otomatis menamatkan 14 pilihan misi di 3 mode dan mencoba semua bahaya

## Isi folder
| Folder | Isi |
|---|---|
| `src/data` | JSON: map, semut, misi, barang, tempat teman, benda. Ubah angka di sini untuk mengatur kesulitan. |
| `src/game` | Aturan main, tanpa grafik |
| `src/world` | Ketinggian tanah, tabrakan, jalan pintas |
| `src/render` | Three.js: semut, rumah, taman, hewan, langit |
| `src/shaders` | GLSL: cahaya, tanah, air, kabut, ambient occlusion, bloom, petir insting |
| `src/audio` | Musik dan efek suara dari Web Audio |
| `src/input` | Keyboard, layar sentuh, joystick PS2 |
| `src/ui` | Menu, tampilan pemain, peta |
| `src/icons` | SVG |

## Lisensi pihak lain
Three.js (MIT), huruf Baloo 2 dan Nunito (SIL OFL 1.1), urutan tombol joystick dari SDL_GameControllerDB (zlib).
