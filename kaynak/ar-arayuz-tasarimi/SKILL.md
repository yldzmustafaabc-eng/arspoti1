---
name: ar-arayuz-tasarimi
description: AR/uzamsal arayüz ve jestle kontrol edilen ekranlar (havada süzülen paneller, HUD, jest geri bildirimi) tasarlarken veya iyileştirirken kullan.
---

# AR arayüz ve deneyim tasarımı

Bu beceri, telefonla görülen AR sahnelerinde havada süzülen ekranları, ekran üstü göstergeleri (HUD) ve el jestleriyle kontrol edilen arayüzleri tasarlamak içindir. Amaç: her koşulda okunabilen, ne yapılacağı kendiliğinden anlaşılan ve jestlere anında tepki veren arayüzler.

## Çalışma sırası

1. **Önce bağlamı çıkar:** Arayüz nerede duruyor (dünyaya sabit panel mi, ekrana sabit HUD mı), kullanıcı ona hangi mesafeden bakıyor, arkasında ne var (gerçek oda, sanal mağara, değişken ışık), hangi cihazda (düşük güçlü telefon mu).
2. **Kullanıcının kısıtlarını yaz ve koru:** Kullanıcının verdiği görseller, renkler ve "şunu istemiyorum" dediği şeyler (ör. panel arka planı) kesin kuraldır. Bir kural okunabilirliği bozuyorsa onu çiğneme; sorunu göster ve kullanıcıya seçenek sun.
3. **Hiyerarşiyi belirle:** Ekranda tek bir birincil bilgi olsun (ör. çalan şarkı). İkincil bilgiler (sanatçı, süre) daha küçük ve soluk, üçüncül olanlar (filtreler) en sessiz.
4. **Taslağı çiz, ekran görüntüsüyle kontrol et:** Her değişiklikten sonra sahneyi gerçek arka plan üstünde render edip bak. Kendi tasarımını görmeden teslim etme.
5. **Telefonda doğrulat:** Kullanıcıdan gerçek cihazda bakmasını iste; okunmayan, kaybolan, karışan öğeleri sor.

## Uzamsal panel kuralları

- **Boyut mesafeyle orantılı:** Gövde metni, bakış mesafesinde yaklaşık 1° görüş açısından küçük olmamalı. 1,5 m'deki panelde gövde metni en az ~2,6 cm, başlıklar ~4 cm yüksekliğinde olmalı.
- **Kontrast her şeyden önce gelir:** Metin ile hemen arkasındaki şey arasında en az 4.5:1 kontrast hedefle. Arka plan değişkense, metnin arkasına zemin koymadan çözmenin yolları: metne ve ikonlara yumuşak koyu gölge, paneli koyu ve sakin bir yüzeyin önüne konumlandırmak, sahnenin panel arkasındaki kısmını koyulaştırmak. Zemin yasak değilse en temiz çözüm yarı saydam koyu bir kart (%70–85 opaklık).
- **Panel kullanıcıya dönük:** Paneller kullanıcının ana bakış noktasına dönük olsun; yatayda ±40°'den fazla yana yerleştirme, dikeyde göz hizası ile biraz altı arası.
- **Az öğe:** Bir panelde en fazla 5–7 etkileşimli öğe. Seçili öğe büyük, komşular küçük ve soluk.
- **Derinlikle katman:** Seçili kart diğerlerinden birkaç cm öne çıksın; hedef olan öğe hafifçe büyüsün ve parlasın.

## Ekrana sabit HUD kuralları

- HUD az ve kenarlarda: üstte tek satır ipucu, altta durum. Ortayı sahneye bırak.
- Telefonun güvenli alanlarına (çentik, alt çubuk) uy: `env(safe-area-inset-*)`.
- Dokunma hedefleri en az 44×44 px.
- Emoji yerine tutarlı bir ikon seti kullan; metinler kısa, cümle düzeninde.

## Jest arayüzü kuralları

- **Her jestin görünür bir karşılığı olsun:** algılanan el şekli, ilerleme halkası, tetiklenince kısa bir onay animasyonu ve titreşim/ses.
- **Tutma jestlerinde ilerleme göster:** halka dolarken jestin ne yapacağını ikonla göster; dolunca tek bir net animasyon.
- **Keşfedilebilirlik:** İlk açılışta jest kartları (el şekli çizimi + hareket oku + sonuç). Kullanıcı bir süre hiçbir şey yapmazsa ipucunu yeniden göster.
- **Hatayı affet:** Yanlış algılanan jest geri alınabilsin; yıkıcı işlemler (silme, kapatma) tutma süresi ister.
- **El her zaman görünsün:** Tamamen sanal sahnelerde kullanıcının eli (gerçek görüntü kesiti ya da model) sahnenin üstünde çizilmeli.

## Görsel dil

- Marka rengini (ör. Spotify yeşili #1ED760) yalnızca vurgu için kullan: aktif öğe, ilerleme, onay. Geniş yüzeylerde koyu nötrler.
- Yazı: tek aile, iki ağırlık (normal ve kalın). Başlık / gövde / ek bilgi için üç boyut yeterli.
- Köşe yarıçapları ve boşluklar tutarlı bir ölçeğe otursun (ör. 8 / 12 / 16 / 24).
- Animasyonlar kısa ve anlamlı: 150–300 ms, giriş için yaylanma, çıkış için sönme.

## Teslim öncesi kontrol listesi

- [ ] Her metin en karanlık ve en aydınlık arka plan üzerinde okunuyor mu? (ekran görüntüsüyle bak)
- [ ] Birincil bilgi bir bakışta anlaşılıyor mu?
- [ ] Her jestin görsel geri bildirimi var mı?
- [ ] Kullanıcının koyduğu kısıtların hiçbiri çiğnenmedi mi?
- [ ] Düşük güçlü telefonda akıcı mı (çizim maliyeti, doku boyutları)?
- [ ] Değişikliğin önce/sonra görüntüsünü kullanıcıya gösterdin mi?
