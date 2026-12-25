# Sources and credits · Kaynaklar ve atıflar

[English project notes](PROJECT.md) · [Türkçe proje notları](PROJECT.tr.md) · [In-game credits / Oyun künyesi](../public/CREDITS.txt)

The [MIT License](../LICENSE) covers the project's original code and documentation. Keep the following data and asset credits with any release. Each third-party component has its own terms.

[MIT lisansı](../LICENSE) projenin özgün kodunu ve belgelerini kapsar. Dağıtımda aşağıdaki veri ve görsel atıflarını koruyun. Üçüncü taraf bileşenlerin kendi koşulları geçerlidir.

## Geography · Coğrafya

| Source / Kaynak | Use / Kullanım | Files / Dosyalar |
| --- | --- | --- |
| © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Streets, buildings, businesses, tracks, piers, coastlines and boundaries · Sokaklar, binalar, işletmeler, raylar, iskeleler, kıyılar ve sınırlar | [Extract / Kesit](../data/balat.osm.gz), [generated map / üretilen harita](../public/balat.json), [compiler / üretici](../scripts/city.mjs) |
| [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) · N41 E028 | Smoothed surface elevation and slope · Yumuşatılmış yüzey yüksekliği ve eğim | [Cache / Önbellek](../data/balat-dem.json), [sampling / örnekleme](../scripts/elevation.mjs) |
| İBB Açık Veri Portalı, Mahalle Bazlı Bina Analiz Verisi (2016–2017) · [İBB Açık Veri Lisansı](https://data.ibb.gov.tr/license) · [yapiyo.tr](https://yapiyo.tr/veri/istanbul-mahalle-yapi-stoku) | Neighbourhood matching and aggregate building heights · Mahalle eşleştirmesi ve kat dağılımı | [Counts and OSM boundaries / Sayılar ve OSM sınırları](../data/neighbourhoods.json), [estimation / tahmin](../scripts/floors.mjs) |

The OSM-derived map database is distributed under ODbL 1.0. The source query is recorded in `public/balat.json` under `url`. The elevation cache records its source tile separately.

OSM’den türetilen harita veritabanı ODbL 1.0 kapsamında dağıtılır. Kaynak sorgusu `public/balat.json` içindeki `url` alanındadır. Kot önbelleğinde kaynak karo ayrıca kayıtlıdır.

> produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

[Cache filter](../scripts/osm-cache.mjs) keeps the geometry, source attribution and selected map tags. It drops editor identifiers, edit history, contact tags and notes before saving a refreshed extract.

[Önbellek filtresi](../scripts/osm-cache.mjs) geometriyi, kaynak atfını ve seçili harita etiketlerini korur. Yenilenen kesiti kaydetmeden önce düzenleyici kimliklerini, değişiklik geçmişini, iletişim etiketlerini ve notları çıkarır.

## Materials and light · Malzemeler ve ışık

[Poly Haven · CC0](https://polyhaven.com/license) — [source textures / kaynak dokular](../data/materials), [WebP and HDR files / WebP ve HDR dosyaları](../public/materials), [conversion / dönüştürme](../scripts/textures.mjs).

- [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) and [Worn Cracked Plaster](https://polyhaven.com/a/worn_cracked_plaster) — Amal Kumar
- [Red Brick 03](https://polyhaven.com/a/red_brick_03) — Rob Tuytel
- [Old Stone Wall 02](https://polyhaven.com/a/old_stone_wall_02) — Charlotte Baglioni
- [Weathered Plank Siding](https://polyhaven.com/a/weathered_plank_siding) — Dimitrios Savva
- [Cobblestone Floor 01](https://polyhaven.com/a/cobblestone_floor_01) · [Asphalt 02](https://polyhaven.com/a/asphalt_02)
- [Grass Path 2](https://polyhaven.com/a/grass_path_2) · [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock)
- [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)

## People · İnsanlar

[Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) · MIT, © 2020 Microsoft — ten avatars and four motion clips, reduced for the browser. On avatar ve dört hareket, tarayıcı için sadeleştirildi. [Files / Dosyalar](../public/people), [conversion / dönüştürme](../scripts/people.mjs), [licence text / lisans metni](../public/CREDITS.txt).

## Cars · Araçlar

[Toronto by Houssam Haidar](https://github.com/hhaidar/toronto-simulator) · Toronto Simulator License 1.0 — sedan, two hatchbacks, van, taxi, bicycle, dog, pigeon and gull. Sedan, iki hatchback, panelvan, taksi, bisiklet, köpek, güvercin ve martı. [Original source / özgün kaynak](../vendor/toronto), [conversion of the cars / araçları dönüştürme](../scripts/cars.mjs), [of the animals and the bicycle / hayvanları ve bisikleti dönüştürme](../scripts/animals.mjs), files / dosyalar: [cars](../public/cars), [animals](../public/animals).

## Sounds · Sesler

Recordings released under CC0 1.0, cut and mixed by [Toronto](https://github.com/hhaidar/toronto-simulator) and converted to AAC. CC0 kayıtlar, Toronto projesinin kesip karıştırdığı halleriyle. [Who recorded them / kayıtları yapanlar](../public/sounds/CREDITS.txt), [conversion / dönüştürme](../scripts/sounds.mjs). The tyres and freewheel of the bicycle are calculated in [sound.ts](../src/sound.ts). Bisikletin lastik ve serbest dişli sesi oyunda hesaplanır.

## Visual references · Görsel referanslar

[Wikimedia Commons](https://commons.wikimedia.org/) photographs informed selected [houses](../data/houses.json), [landmarks](../src/landmarks.ts), [Vodina details](../src/vodina.ts) and the [waterfront](../src/shore.ts). The technical notes record examples including *T5 tram at Balat station (1)*, *(3)*, *T5 Fener station*, *Fener İskelesi* and *Balat İskelesi*. The project does not ship those photographs. Individual file links and author credits are incomplete. A useful first contribution is to identify a specific Commons file, its author and licence, and the feature it informed.

Seçili evler, simge yapılar, Vodina ve sahil için Wikimedia Commons fotoğrafları görsel referans oldu. Tek tek görsel bağlantıları ve eser sahibi kayıtları eksik. Her biri için dosya sayfası, eser sahibi, lisans ve ilgili model bilgisi ekleyebilirsiniz.

[Frontage observations / Cephe gözlemleri](../data/frontages.json) — Two Vodina shopfronts were interpreted manually from user-supplied street views. No automatic Street View collection runs in this project. İki cephe elle yorumlandı. Yeni katkılarda kendi gözlemlerinizi veya kullanım koşulları açık kaynakları tercih edin. Görüntüleri veya logoları izinsiz eklemeyin.

[Bike NYC](https://bikenyc.netlify.app/) · [Credits](https://bikenyc.netlify.app/credits/) — Design inspiration and browser comparison for free cycling and street-level detail. Serbest sürüş ve sokak ayrıntıları için ilham ve görsel karşılaştırma kaynağı.

## Software · Yazılım

[Dependency list / Bağımlılıklar](../package.json) · [Pinned versions / Sabit sürümler](../package-lock.json). Three.js renders the game, fast-xml-parser reads OSM, GeoTIFF reads elevation, Clipper constructs sidewalks, Earcut triangulates surfaces and meshoptimizer reduces the avatars. TypeScript and Vite support the browser build. Each package retains its upstream licence.

Three.js sahneyi çizer. fast-xml-parser OSM verisini, GeoTIFF kotları okur. Clipper kaldırımları oluşturur, Earcut yüzeyleri üçgenlere böler, meshoptimizer insan modellerini sadeleştirir. TypeScript ve Vite tarayıcı sürümünü hazırlar. Her paketin kendi lisansı geçerlidir.
