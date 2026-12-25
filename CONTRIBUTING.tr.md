# Pedal İstanbul’a katkıda bulun

[English](CONTRIBUTING.md) · [Oyna](https://pedal-istanbul-4529b9.up.flect.run/) · [Açık bildirimler](https://github.com/hwbates/pedal-istanbul/issues) · [Yeni bildirim](https://github.com/hwbates/pedal-istanbul/issues/new/choose)

Türkçe veya İngilizce yazabilirsin. İlk katkın için iyi bildiğin bir köşeyi anlatman yeterli. Bilgisayarına bir şey kurmadan da destek olabilirsin.

## Sana uygun bir iş seç

| Kimler? | İlk katkı fikri |
| --- | --- |
| Mahalle sakinleri ve ziyaretçiler | Yanlış yerdeki bir çeşmeyi, eksik merdiveni veya ayırt edici bir kapıyı anlat. Sokağın hangi tarafında kaldığını, gidiş yönünü, tarihi ve yakınındaki bir işareti ekle. |
| Oyuncular ve testçiler | [Kiremit’te](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=0) iki yönde sür. Takıldığın noktayı bildir. Telefonda pedal çevirirken dönmeyi ve haritayı açmayı dene. Cihazı, tarayıcıyı ve görüntü ayarını belirt. |
| Fotoğrafçılar ve yerel tarih meraklıları | Paylaşabildiğin kaynağın bağlantısını, sahibini, tarihini, lisansını, bakış yönünü ve hangi ayrıntıyı doğruladığını ekle. [Eksik kaynak bilgilerini](docs/SOURCES.md) tamamlayabilirsin. |
| Haritacılar | Oyunu OSM nokta veya yol kaydıyla karşılaştır. Kaydın bağlantısını ver. Sorunun haritada mı, oyunun veriyi yorumlamasında mı olduğunu belirt. Oyuna özel düzeltmeleri proje içinde tut. |
| Tasarımcılar ve mimarlar | Bir kapı çizimi, malzeme bilgisi veya yaklaşık ölçü paylaş. Aynı ayrıntının hangi binalarda nasıl değiştiğini anlatabilirsen üretim kuralına dönüştürebiliriz. |
| Çevirmenler ve yazarlar | Kurulumu baştan dene. Anlaşılmayan bir adımı iki dilde düzelt veya hangi çeviride yardıma ihtiyaç olduğunu belirt. |
| Yazılımcılar | Bildirilen sorunun tekrarını yakalayan bir test yaz, üretim kuralını düzelt veya aynı rotada hafif ve tam görünümün performansını ölç. |

## Bir konum bildir

Önce açık bildirimlere bak. [Konum şablonunu](https://github.com/hwbates/pedal-istanbul/issues/new?template=place.md) veya [oyun testi şablonunu](https://github.com/hwbates/pedal-istanbul/issues/new?template=playtest.md) kullan. Oyunu Reddit veya X’te gördüysen aynı bilgileri paylaşımın altına da yazabilirsin.

**Örnek bildirim** — “[Kiremit Caddesi’ndeki renkli evlerden](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3) başladım. Yokuş yukarı 10 metre gittim. Sağdaki evin cumbasında ___ gördüm. ___ tarihli ziyaretimde burada ___ vardı.”

Adres çubuğu başlangıcı gösteriyor. Sonradan karşılaştığın bir sorun için dönüşlerini ve göstergedeki mesafeyi ekle. H tuşuyla arayüzü gizleyerek ikinci bir görüntü alabilirsin. Tanınabilir yüzleri, plakaları, kişisel bilgileri ve özel alanları paylaşma. Yazılı tarif yeterli. Kendi ürettiğin veya lisansı uygun içerik kullan. Üçüncü taraf sokak görünümü ekran görüntülerini ya da başka oyunların dosyalarını yükleme.

## Kod veya veri değişikliği gönder

1. [Depoyu kendi hesabına çatalla](https://github.com/hwbates/pedal-istanbul/fork). Node.js 22.12+ ve WebGL 2 destekli tarayıcı kullan.
2. Aşağıda `KULLANICI_ADIN` yerine GitHub kullanıcı adını yaz. Tek bir değişiklik için dal aç.

```sh
git clone https://github.com/KULLANICI_ADIN/pedal-istanbul.git
cd pedal-istanbul
git switch -c fix/kiremit-bay
npm ci
npm run dev
```

3. Sorunu yerelde tekrarla. Demo adresinin `?` ile başlayan kısmını Vite’ın yazdırdığı adrese ekle.
4. [houses.json](data/houses.json) içinde Kiremit Caddesi’ne ait sırayı bul. Evin kimliğini ve sıradaki yerini doğrula. Cumbanın biçimini düzenlemek için `look.bay` alanını [ev modelindeki](src/houses.ts) kullanımıyla karşılaştır. Genel cephe kuralları için [cephe üreticisine](src/facades.mjs) bak.
5. Veriyi veya üreticiyi değiştirdiysen `npm run city` çalıştırıp sayfayı yenile. `public/balat.json` dosyasını elle düzenleme. Kaynak değişikliğinin ürettiği haritayı birlikte gönder. İlgisiz önbellekleri yenileme. Kod veya veri için `npm test` ve `npm run build` çalıştır. Belgelerde bağlantıları ve örnekleri denetle.
6. `git status --short` ile dosyaları incele. Yalnızca ilgili dosyaları seç, değişikliği kaydet ve dalı kendi depona gönder. Ana deponun varsayılan dalına bir pull request aç. Gerekçeyi, kaynağı, test sonucunu ve görsel değişikliklerde aynı açıdan önce/sonra görüntülerini ekle. `dist/`, `node_modules/` ve gizli bilgileri dahil etme.

Yeni semt veya büyük veri aktarımı için önce kısa bir öneri aç. Özgün kod ve belge katkılarını [MIT lisansıyla](LICENSE-MIT) paylaşmayı kabul ederek gönder. Dışarıdan gelen veri ve görsellerin kaynağını ve kullanım koşullarını [SOURCES.md](docs/SOURCES.md) içinde ayrıca belirt.
