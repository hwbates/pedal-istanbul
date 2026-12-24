# Balat’ta bir bisiklet turunu nasıl yaptık?

[Oyna](https://pedal-istanbul-4529b9.up.flect.run/) · [English](PROJECT.md) · [Kaynaklar](SOURCES.md) · [Katkıda bulun](../CONTRIBUTING.tr.md)

## Kiremit Caddesi’nde bir sıra ev

[Balat’ın renkli evlerinin önünde başla](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3). Sağdaki pembe evin girişine bak, sonra yokuş yukarı ilerle. Kaldırım yükseldikçe kapı eşiklerinin sokakla ilişkisi değişiyor. Bu küçük ayrıntı için üç farklı bilgiyi bir araya getirdik.

1. **Harita.** [Kiremit Caddesi’nin yol çizgisi](https://www.openstreetmap.org/way/95039314) sokağın nereden geçtiğini gösteriyor. OpenStreetMap’te bitişik evler bazen tek bir bina sınırı içinde kalıyor.
2. **Gözlem.** Fotoğraflardan evlerin sırasını, birbirlerine göre genişliklerini, cephe renklerini ve cumbaları yorumladık. [Ev tanımlarında](../data/houses.json) her sıra için başlangıç ve bitiş noktaları, her ev için ayrı bir görünüm kaydı var. Renkler fotoğrafın çekildiği dönemi yansıtıyor.
3. **Geometri.** [Yerleşim kodu](../scripts/houses.mjs) cepheyi bu oranlara göre bölüyor ve her evin iki köşesinde arazi yüksekliğini örnekliyor. [Ev modeli](../src/houses.ts) kapı eşiğini ve basamakları bu kotlarla çiziyor. Basamak sayısı yaklaşık.

[Yokuştan Haliç kıyısına geç](https://pedal-istanbul-4529b9.up.flect.run/?lat=41.0307848&lon=28.9525746&heading=39). Fener İskelesi’nde aynı yöntemi farklı ölçekte kullandık. [İskelenin harita kaydını](https://www.openstreetmap.org/way/240079127) [kıyı ayarlarıyla](../data/shore.json) eşleştirip iskele binasını ve korkulukları [sahneye ekledik](../src/shore.ts).

## Neden bir üretim hattı kurduk?

[Bike NYC](https://bikenyc.netlify.app/) bize istediğimiz ara sokağa dönebilme fikrini verdi. Balat’ın kendine özgü sorunları vardı. Yokuş boyunca ilerlerken aynı binanın giriş katı bir uçta bodrum gibi görünebiliyor. Haritada tek parça görünen bir adada yan yana farklı renklerde evler bulunabiliyor. Bisikleti düz zeminde sürmek de mahallenin hissini vermiyordu.

Yapay zekâdan araçları yazarken ve kuralları iyileştirirken yararlandık. Sonucu tarayıcıda sürerek denedik. Üreticinin elinde yerel veriler, kod ve sabit bir rastgelelik tohumu var. Yüz ağaç için yüz ayrı istek gerekmiyor. Bir katkıcı tek bir kuralı değiştirip aynı köşeye dönerek farkı görebiliyor.

## Haritadan sürüşe

| Aşama | Ne yaptık? | İlgili dosyalar |
| --- | --- | --- |
| Sokak planı | Sıkıştırılmış OSM verisini okuduk. Koordinatları merkezden doğuya ve güneye metreye çevirdik. Yol ve kaldırım sınırlarını Clipper ile çıkardık. | [Şehir üretimi](../scripts/city.mjs), [sokaklar](../scripts/streets.mjs) |
| Yokuşlar | Copernicus yüzeyini yumuşatıp taşları arazi üçgenlerine oturttuk. Bisikletin önünden ve arkasından kot örnekleyerek eğimi hesapladık. | [Yükseklik](../scripts/elevation.mjs), [arazi ve sürüş](../src/terrain.mjs) |
| Binalar | Bilinen kat sayılarını koruduk. Eksikleri mahalle toplamı ve bina alanıyla tahmin ettik. Duvarlarda pencere ve kemer açıklıkları açıp vitrinleri yerleştirdik. | [Katlar](../scripts/floors.mjs), [cepheler](../src/facades.mjs), [açıklıklar](../src/apertures.mjs) |
| Mahalleye özgü yapılar | Seçili bina sıralarını evlere ayırdık. Cumba, renkli kapı ve basamaklar ekledik. Halil Ağa Çeşmesi’ni ve Tahta Minare Hamamı’nın sokak cephesini ayrıca modelledik. | [Ev sıraları](../data/houses.json), [evler](../src/houses.ts), [simge yapılar](../src/landmarks.ts), [Vodina](../src/vodina.ts) |
| Sokak yaşamı | Yayalar, araçlar ve kediler için geçişler planladık. Kıyıyı, iskeleleri, vapuru ve Balat ile Fener’den geçen T5’i sahneye ekledik. | [Hareket planı](../scripts/life.mjs), [kıyı](../scripts/shore.mjs), [tramvay](../src/trams.mjs) |
| Yüzeyler | Duvar nemini araziye, otları kaldırım sınırlarına, akıntı izlerini mazgallara bağladık. Yapraklara rüzgâr hareketi verdik. | [Duvarlar](../src/patina.ts), [zemin](../src/weathering.ts), [bitkiler](../src/understory.ts) |
| Tarayıcı | Three.js ile yakındaki ayrıntıları bölge bölge yüklüyoruz. Gidon ayrı bir sahnede çiziliyor. Dokunmatik cihazlarda daha küçük dokular ve hafif görüntü ayarlarıyla başlıyoruz. | [Dünya](../src/world.ts), [bisiklet](../src/bicycle.ts), [dokunmatik](../src/touch.ts), [kalite](../src/quality.ts) |

## Bir deneyi tekrarla

`npm ci` sonrasında proje dizininde, macOS veya Linux terminalinde çalıştır. Bu örnek oyunun kullandığı haritayı değiştirmez.

```sh
CITY_OUTPUT=/tmp/pedal-100.json npm run city -- --trees=100
node -e "const c=require('/tmp/pedal-100.json'); console.log(c.trees.filter(t=>t.source==='generated').length)"
```

Beklenen sonuç 100 ek ağaç. Harita kaydı ve elle yerleştirilen ağaçlar ayrıca sayılır. Değişikliği ekranda görmek için `npm run city -- --trees=100` çalıştırıp yerelde aynı rotayı yenile. `npm run city` ile varsayılana dön. `npm test` aynı girdilerle iki üretimin aynı çıktıyı verdiğini de sınar.

Yerel önbelleği yenilemek için `npm run city -- --osm` haritayı, `--dem` kotları, `--refresh` ikisini birlikte indirir. Bu işlemler karşılaştırmanın temelini değiştirdiği için görsel düzeltmelerden ayrı tutulmalı. Kaynak dokuları yeniden kodlayan `npm run textures` için `cwebp` gerekir.

## Neyi yaklaşık biliyoruz?

Yaklaşık 30 m çözünürlüklü yükseklik verisi çatıları ve ağaçları da içerebilir. 8 m oyun ağı ara değerler taşır. Bir kapının eşiği bu veriden kesin olarak ölçülemez. Mahalle istatistiği de tek bir binanın katını söylemez. Tramvay zamanlaması, teknelerin konumu, vitrin içleri ve karşı kıyının silüeti tahminidir. Yeni bir semte geçerken Haliç’e özel kıyı kurallarını, yükseklik kapsamını, simge yapıları ve başlangıç rotalarını yeniden ele almak gerekir.

[Bir konum bildir](https://github.com/hwbates/pedal-istanbul/issues/new/choose) · [Teknik notlar](TECHNICAL.tr.md) · [Ana sayfa](../README.tr.md)
