# AR Müzik Odası

Mekân tasarımı dersi için AR projesi: telefonla yere yerleştirilen bir kapıdan sanal bir müzik odasına girilir, odada havada süzülen Spotify ekranları el jestleriyle kontrol edilir.

## Klasörler

| Yol | İçerik |
|---|---|
| `index.html` | Giriş sayfası |
| `ar/` | AR deneyimi (`index.html`, `app.js`): portal, oda, havada süzülen ekranlar, 3D kalp. `?onizleme=1` ile bilgisayarda AR olmadan çalışır |
| `jest-test/` | Jest test sayfası (`index.html`) ve jest motoru (`gestures.js`) |
| `assets/modeller/` | `muzik_odasi.glb` (oda, gerçek ölçülü, sıfır noktası kapı eşiği), `kalp_3d.glb` (favori kalbi) |
| `assets/ekranlar/` | Havada süzülen ekranların görselleri |
| `assets/arayuz/` | Spotify arayüzü için orijinal PNG/SVG parçaları |

## Jestler

| # | Jest | İşlev |
|---|---|---|
| 1 | Yumruk yap ve bileğini çevir | Sistemi aç |
| 2 | Açık el sağa / sola | Sonraki / önceki şarkıyı seç |
| 3 | 👍 başparmak yukarı (1 sn) | Çal |
| 4 | ✋ avuç kameraya (1 sn) | Durdur |
| 5 | 🤟 "seni seviyorum" işareti (1 sn) | Favorile (3D kalp) |
| 6 | 👎 başparmak aşağı (1 sn) | Favoriden çıkar |
| 7 | ☝️ işaret parmağı + el yukarı / aşağı | Sesi aç / kıs |

## Teknik

- El takibi: Google MediaPipe Gesture Recognizer (tarayıcıda, cihaz üzerinde çalışır)
- Yayın: GitHub Pages (kamera için HTTPS gerekir)
