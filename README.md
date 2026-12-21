# AR Müzik Odası

Mekân tasarımı dersi için bir AR projesi. Telefonun kamerasında yumruğunla anahtar çevirir gibi bileğini döndürünce önünde bir kapı belirir. Kapıdan Spotify yeşili sarkıtlarla dolu bir mağaraya girersin. İçeride havada süzülen ekranlardaki müziği yalnızca el jestleriyle yönetirsin.

**Canlı site:** https://yldzmustafaabc-eng.github.io/arspoti1/

| Sayfa | Adres |
|---|---|
| Ana sayfa | https://yldzmustafaabc-eng.github.io/arspoti1/ |
| AR odası | https://yldzmustafaabc-eng.github.io/arspoti1/ar/ |
| Bilgisayarda gezinti (AR olmadan) | https://yldzmustafaabc-eng.github.io/arspoti1/ar/?onizleme=1 |
| Jest testi | https://yldzmustafaabc-eng.github.io/arspoti1/jest-test/ |
| AR uyumluluk testi | https://yldzmustafaabc-eng.github.io/arspoti1/ar/tani.html |

## Jestler

| # | Jest | İşlev |
|---|---|---|
| 1 | Yumruk yap, bileğini çevir | Sistemi açar, kapı belirir |
| 2 | Açık eli sağa / sola kaydır | Sonraki / önceki şarkıyı seçer |
| 3 | Başparmak yukarı (1 sn tut) | Seçili şarkıyı çalar |
| 4 | Avucu kameraya göster (1 sn tut) | Durdurur |
| 5 | "Seni seviyorum" işareti 🤟 (1 sn tut) | Favorilere ekler, 3D kalp çıkar |
| 6 | Başparmak aşağı (1 sn tut) | Favorilerden çıkarır, kalp kırılır |
| 7 | İşaret parmağı yukarı, el yukarı / aşağı | Sesi açar / kısar (±%10) |

Tutma jestlerinde eli yaklaşık bir saniye sabit tutmak yeterli; jest gerçekleşince telefon kısa bir titreşim verir. Deneyim sırasında ekranda jest göstergesi yoktur, ekranda yalnızca 3D elin ve oda görünür.

## Mekân

- **Oda:** 4,20 × 3,60 m, tavan 2,80 m. Sıfır noktası kapı eşiğinin ortası; kapı 90 × 210 cm.
- **Mağara:** 95 sarkıt, 40 dikit, köşelerde 3 sütun. Kayalar koyu yeşil, sarkıt uçları parlayan Spotify yeşili.
- **Ekranlar:** Kapıdan bakınca solda kütüphane, sağda oynatıcı; 1,5 m yükseklikte, girişe 36° dönük, havada süzülür. Sarkıtlar ekranların görüş alanını ve yürüme yolunu kapatmayacak şekilde yerleştirildi.
- **Eller:** Kullanıcının eli, el takibinin bulduğu 21 noktayla anlık olarak bükülen gerçekçi bir 3D el modeli olarak görünür (sağ ve sol el ayrı modeller).

## Çalışma kipleri

- **Kamera modu (varsayılan):** Arka kamera ve telefonun yön sensörüyle her Android telefonda çalışır. Kapı açılınca içeri otomatik girilir, odaya telefon çevrilerek bakılır.
- **Gerçek AR (ARCore):** Destekleyen telefonlarda kapıya fiziksel olarak yürünür (WebXR, hit-test, camera-access).
- **Bilgisayar önizlemesi:** Fare ve butonlarla odayı gezme ve jestleri deneme.

## Klasörler

| Yol | İçerik |
|---|---|
| `index.html`, `ortak.css` | Ana sayfa ve ortak tasarım sistemi (renkler, yazı tipleri, butonlar) |
| `ar/` | AR deneyimi: `index.html`, `app.js` (sahne, portal, ekranlar, ses, el), `tani.html` |
| `jest-test/` | Jest test sayfası ve jest motoru `gestures.js` |
| `assets/modeller/` | `muzik_odasi_magara.glb` (mağara odası), `kalp_3d.glb` (favori kalbi) |
| `assets/arayuz/` | Spotify arayüz parçaları (PNG/SVG) |
| `assets/ekranlar/` | Havada süzülen ekranların görselleri |
| `assets/muzik/` | Bu proje için üretilmiş üç telifsiz parça |
| `assets/jestler.svg` | Jest piktogramları |
| `assets/el/` | 3D el modelleri (WebXR Input Profiles, MIT lisansı) |
| `kaynak/blender/` | Blender dosyaları: ilk ahşap oda, 3D kalp, soyut tablo |
| `kaynak/uretim/` | Mağarayı ve müzikleri üreten Python betikleri |
| `kaynak/testler/` | Jest motorunun sentetik el verisiyle testleri (`node jest_testleri.mjs`) |
| `kaynak/ar-arayuz-tasarimi/` | AR arayüz tasarım kuralları (Claude becerisi) |
| `docs/` | Eski adreslerden yeni adreslere yönlendirme |

## Teknik

- **El takibi ve jestler:** Google MediaPipe Gesture Recognizer (telefonda, tarayıcının içinde çalışır) + kendi jest motoru (`jest-test/gestures.js`).
- **3D:** three.js 0.160, glTF modeller, kapı boşluğu için stencil portal.
- **Ses:** HTML ses öğesi; parçalar `kaynak/uretim/muzik_besteci.py` ile sentezlendi.
- **Yayın:** GitHub Pages (kamera için HTTPS gerekir).

## Müzikler

`assets/muzik/` içindeki üç parça bu proje için bilgisayarla sıfırdan üretildi ve telifsizdir. Dosya adları arayüzdeki kartlarla eşleşsin diye kart adlarını taşır; parçalar o şarkılar değildir.
