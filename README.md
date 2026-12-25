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

Bilgisayara bağlı bir kamera tüm bedeni görür, beden ince liflere dönüşür: her lif bedenin bir noktasının geçmişidir, dururken gövdeye sarılır, hareket edince geride uzar. Ortam, zeminden duvara kesintisiz uzanan ince şeritleriyle boş, beyaz bir odadır. Kişi kameraya ne kadar uzakta olursa olsun odada aynı boyda ve zeminin üstünde görünür. Çizgiler ses kısıkken dümdüzdür; ses ve ritim arttıkça bükülür, kabarır ve hızlanır, her vuruşta küreden yayılan halka geçtiği çizgileri şarkının rengine boyar. Ortadaki 3D küre iki elle tutulur: sıkıştırınca içe çöker ve ses kısılır, dışa çekince esner ve ses açılır. Kollar indirilince küre bırakılır, ses kaldığı yerde kalır.

| Hareket | İşlev | Görünen karşılığı |
|---|---|---|
| Küreyi sıkıştır / çek | Ses kısılır / açılır | Küre içe çöker / esner |
| Yana adım | Sonraki / önceki şarkı | Lifler yana savrulup yeni şarkının rengine boyanır, yandaki küre ortaya gelir |
| İki kolu yukarı kaldır | Favoriye ekler | Lifler altına dönüp yukarı savrulur, küre yükselir, çevresinde altın halka kalır |
| Çömel | Favoriden çıkarır | Işık yere dökülür, halka düşer |
| Kolları göğüste çaprazla | Müzik durur | Işık küreye çekilir, küre sönüp taşa döner, lifler cansız sarkar; ses plak gibi yavaşlayarak susar |
| Kolları yana aç | Müzik yeniden başlar | Küre parlayıp büyür, renkli ışık dalgası bütün mekâna yayılır |
| Kadrajdan çık | Müzik durur, dönünce sürer | Beden havaya dağılır, dönünce küre yeniden tutuşur |

Müzik çalarken her vuruşta küreden ince bir ışık halkası yayılır.

- Fujifilm bağlıysa kendiliğinden seçilir; fareyi oynatınca kamera seçimi ve tam ekran çıkar. Tuşlar: F tam ekran, K koyu/açık oda, L şerit/ızgara, D tanı.
- `beden/?ornek=1` kamerasız örneği açar.
- Motorlar `beden/tutus.js` ve `beden/hareket.js`, testleri `kaynak/testler/` içinde.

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
