# AR Müzik Odası

Mekân tasarımı dersi için bir AR projesi. Telefonun kamerasında, önündeki gerçek mekânda ışıktan bir eşik belirir. Eşiği iterek açıp karanlık, soyut bir boşluğa girersin. Orada her şarkı havada süzülen bir ışık formudur. Müziği yalnızca ellerinle, gerçek dünyada zaten bildiğin hareketlerle yönetirsin.

Deneyimde ekran, yazı, düğme ya da alışılmış ikon yoktur. Ne yapılacağını öğretmek için yazı yerine soluk bir "hayalet el" hareketi gösterir.

**Canlı site:** https://yldzmustafaabc-eng.github.io/arspoti1/

| Sayfa | Adres |
|---|---|
| Ana sayfa | https://yldzmustafaabc-eng.github.io/arspoti1/ |
| AR deneyimi | https://yldzmustafaabc-eng.github.io/arspoti1/ar/ |
| Bilgisayarda gezinti (AR olmadan) | https://yldzmustafaabc-eng.github.io/arspoti1/ar/?onizleme=1 |
| Küre (bilgisayar + kamera, tüm vücut) | https://yldzmustafaabc-eng.github.io/arspoti1/beden/ |
| Jest testi | https://yldzmustafaabc-eng.github.io/arspoti1/jest-test/ |
| AR uyumluluk testi | https://yldzmustafaabc-eng.github.io/arspoti1/ar/tani.html |

## Tasarım fikri

- **Soyut mekân:** Eşikten sonra duvarsız, karanlık bir boşluk. Derinlik hissini yavaşça yükselen ışık zerreleri, formların altındaki ışık havuzu verir.
- **Şarkı = ışık formu:** Her şarkının kendine has rengi ve dokusu var: sakin mavi, sıcak turuncu-pembe ve dikenli mor.
  - Çalan form müzikle nabız gibi atar ve vuruşlarda ışık halkaları yayar.
  - Formun etrafında dönen küçük bir ışık noktası şarkının ilerlemesini çizer.
- **Yazı yok, ikon yok:** Bütün durumlar formun kendisinden okunur. Duran form solar ve geri çekilir. Ses açılınca form büyür. Saklanan formun etrafında hale kalır.
- **Kendini anlatan mekân:**
  - Eşik nefes alır gibi sana doğru kabarır; elini yaklaştırınca o nokta kabarır.
  - Formlar elini uzatınca parlayıp sana doğru gelir. Dokunulabilir oldukları böyle anlaşılır.
  - Bir süre hiçbir şey olmazsa soluk bir el sıradaki hareketi gösterir.

## Jestler

Hepsi yalnızca iki el şekline dayanır: açık el ve yumruk. Anlamı hareketin kendisi taşır.

| Jest | Nasıl | Ne olur |
|---|---|---|
| İt | Açık eli öne doğru it | Eşik dalgalanıp çözülür, içeri girersin. İçerideyken çalan form itilir, müzik durur |
| Süpür | Açık eli hızla yana savur | Formlar o yöne kayar, sıradaki öne gelir |
| Yakala | Açık eli bir forma uzatıp yumruk yap | Şarkı çalar |
| Kaldır / indir | Yumruk kapalıyken eli yukarı / aşağı götür | Ses açılır / kısılır, form büyür / küçülür |
| Kendine çek | Yumruğu kendine doğru çek | Form çiçek gibi açılır, hale kalır (favori) |
| Silkele | Açık eli birkaç kez sağa sola salla | Hale dağılır (favoriden çıkar) |

Her jestte telefon kısa bir titreşim verir.

## Küre (tüm vücut)

Bilgisayara bağlı kamera kişiyi görür, beden ince liflerden bir figüre dönüşür. Önündeki 3D küre arayüzün kendisidir: **kürenin biçimi komutun anlamıdır.** Ekranda yazı ve ikon yoktur.

| Hareket | Form | Anlamı |
|---|---|---|
| İki elle tut, sıkıştır / çek | Çöker / esner | Ses kısılır / açılır |
| Tamamen ez | Küçük, sönük taşa döner | Durur |
| Taşı tutup aç | Işık patlar | Kaldığı yerden başlar |
| Başının üstüne kaldır | Altın taç yaprakları açılır | Favoriye eklenir |
| Favorideyken yeniden başının üstüne kaldır | Yapraklar yukarıdan dökülür | Favoriden çıkar |
| Tek eli kürenin içinden geçirip karşıdan çıkar (yukarıdan, yandan ya da çapraz) | İkiye bölünür, yarılar döner | ×2 hızlanır |
| Tek elle üstünden bastırıp içinde bir an dur | Yassılır | ×0,5 yavaşlar |
| İki yarıyı (ya da yassı küreyi) sıkıştır | Tek küre olur | Normal hız |
| Yana adım (eller boşken) | Yandaki küre öne gelir | Şarkı değişir |
| Kollarını göğsünde çarpı yapıp yaklaşık 1,3 sn tut | Küre geri çekilir, renk kollara tırmanır | Ana ekrana dönülür, kamera açık bekler |
| Deneyim başladıktan sonra havada büyük bir çerçeve çiz (eller yukarıda birleşir, yanlara, aşağı, altta birleşir) | Görüntü çerçevesinden taşar | Ekranı kaplar; yeniden çizince küçülür |
| Ana ekranda ellerini başının üstünde birleştirip yaklaşık 1 sn tut | Renk kollara tırmanır, panel açılır | Başlar |

Karışmayı önleyen kurallar: tutunca ilk belirgin harekete kilitlenir, yeni komut için önce küre bırakılır, geri dönüşsüz komutlar küre dolarak gerçekleşir. El yaklaşınca küre ele doğru esner, üstünden geçince iz kalır.

- Kadraja giren diz ve ayaklar kişinin gerçek hareketidir; yalnız görünmeyen kısım tamamlanır. Yere basan ayak şeritleri iter.
- Arkada duran nesneler (sandalye, masa, bitki…) duvarda kabarır ve şeritleri büker. Ele alınan ya da üstüne oturulan nesne liften olup bedene katılır (`beden/nesne.js`, `beden/nesneler.js`). N tuşu nesneleri kapatır.
- Ana ekran: lif karakter odada yürür ve sırası gelen hareketi kendisi yapar; kamera o hareketin yerine yaklaşır. Solda adı ve açıklaması, sağda gelip giden cam kartlar, sol alt köşede bütün hareketler durur. Düğme yoktur: kamera sayfa açılınca hazırlanır; ellerini kaldıran kişi karakterin yerini alır, balerin hareketi başlatır (yedek: Enter). J, hareket şeridini deneyim sırasında da gösterir. Yazılar tek ölçekten gelir (`--y1`…`--y4`, oran 1,5). Yazı tipi Urbanist (SIL OFL, `beden/yazi/`). Q tuşu da çıkıştır.
- Kameranın gördüğü eller bedenden ayrı renktedir; komut ilerledikçe renk koldan yukarı tırmanır. Anlaşılan her komutta oda kısa süre şarkının rengine boyanır ve komutun kendi sesi duyulur. Ekranda halka ve çember yoktur.
- Hız şarkı değişince normale döner.
- Oda köşesiz, tek beyaz yüzeydir. Şeritler yalnız kişinin çevresinde belirir, uzaklaştıkça silinir; ses açıldıkça alan genişler, vuruş ve hızla dalgalanır.
- Kameranın bütün görüş alanı istenir, kırpılmaz. R tuşu dik takılan kamerayı çevirir. D, kameranın gördüğünü ve bulunan noktaları gösterir. Kamera değişince ya da kopunca takip kendini yeniden kurar.
- Yayından önce `python3 kaynak/surum.py` çalıştırılır (dosyalara sürüm yazar).
- Fujifilm bağlıysa kendiliğinden seçilir. Tuşlar: F tam ekran, K koyu/açık oda, L şerit/ızgara, D tanı.
- `beden/?ornek=1` kamerasız örneği açar.
- Motorlar `beden/etkilesim.js` ve `beden/hareket.js`, testleri `kaynak/testler/kure_testleri.mjs` ve bütün hareketleri birbirine karşı sınayan `kaynak/testler/karisma_testleri.mjs`.

## Çalışma kipleri

- **Kamera modu (varsayılan):** Arka kamera ve telefonun yön sensörüyle her Android telefonda çalışır. Eşik açılınca içeri otomatik girilir, boşluğa telefon çevrilerek bakılır.
- **Gerçek AR (ARCore):** Destekleyen telefonlarda eşiğe fiziksel olarak yürünür (WebXR, hit-test, camera-access).
- **Bilgisayar önizlemesi:** Fare ile bakma, butonlar ya da tuşlarla jest deneme.
  - Tuşlar: P it, ← → süpür, G yakala, ↑ ↓ ses, C çek, X silkele.

## Klasörler

| Yol | İçerik |
|---|---|
| `index.html`, `ortak.css` | Ana sayfa ve ortak tasarım sistemi |
| `ar/` | AR deneyimi: `index.html`, `app.js` (eşik, boşluk, formlar, ses analizi, çizgisel el, hayalet el), `tani.html` |
| `beden/` | Küre: vücut takibi (MediaPipe Pose Landmarker), ışık bedeni, şekil değiştiren küre |
| `jest-test/` | Jest test sayfası ve jest motoru `gestures.js` |
| `assets/muzik/` | Bu proje için üretilmiş üç telifsiz parça |
| `assets/jestler.svg` | Ana sayfadaki jest çizimleri (çizgisel el) |
| `kaynak/eski_tasarim/` | Önceki Spotify arayüzlü sürümün görselleri ve mağara modeli (arşiv) |
| `kaynak/blender/` | Blender dosyaları |
| `kaynak/uretim/` | Mağarayı ve müzikleri üreten Python betikleri |
| `kaynak/testler/` | Jest motorunun sentetik el verisiyle testleri (`node jest_testleri.mjs`) |
| `docs/` | Eski adreslerden yeni adreslere yönlendirme |

## Teknik

- **El takibi:** Google MediaPipe Gesture Recognizer, telefonda tarayıcının içinde çalışır.
- **Jest motoru:** `jest-test/gestures.js`, hareketleri zamana yayılmış el verisinden çıkarır:
  - itme: avucun büyümesi
  - yakalama: açık elden yumruğa geçiş
  - silkeleme: yön dönüşleri
- **3D:** three.js 0.160.
  - Eşik boşluğu için stencil portal kullanılır.
  - Formlar ve zar shader ile çizilir.
  - El, MediaPipe noktalarından geçen 3D çizgilerle çizilir.
- **Ses:** Web Audio analizörü. Formların nabzı müziğin bas enerjisinden gelir. Parçalar `kaynak/uretim/muzik_besteci.py` ile sentezlendi.
- **Yayın:** GitHub Pages (kamera için HTTPS gerekir).

## Müzikler

`assets/muzik/` içindeki üç parça bu proje için bilgisayarla sıfırdan üretildi ve telifsizdir.
