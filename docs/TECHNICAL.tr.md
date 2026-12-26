# Pedal İstanbul · Teknik notlar

[Ana sayfa](../README.tr.md) · [Kaynaklar](SOURCES.md) · [Katkı rehberi](../CONTRIBUTING.tr.md)

Bu sayfadaki sürüş bağlantıları yerel Vite sunucusunu kullanır. Vite farklı bir port verirse bağlantıdaki 5173 değerini değiştirin.

Three.js ve TypeScript ile masaüstü, tablet ve telefon tarayıcısında serbest sürüş. Node.js 22.12+ ve WebGL 2 gerekir. `npm ci` ardından `npm run dev` çalıştırın. Hazır veri ve dokular projede bulunur. Yerel sunucunun adresini Vite yazdırır.

- [Vodina Caddesi](http://localhost:5173/) ile dar sokaklar, tuğla ve sıva, sahaf, lambalar ve kediler.
- [Mürselpaşa Caddesi](http://localhost:5173/?road=329582423&segment=3) ile sahil, geniş yol, park etmiş araçlar ve Fener durağı.
- **W / ↑** pedal, **A D / ← →** yön, **S / ↓** fren ve geri, **boşluk** zil, **M** harita, **T** tam ekran, **R** başa dön, **H** arayüzü gizle. Harita açıkken sürüş durur.
- **Dokunmatik**: solda yön pedi (kaydırma miktarı dönüşü ayarlar), sağda pedal, fren / geri ve zil. Haritaya dokunmak büyütür, tekrar dokunmak kapatır. Dokunmatik cihazlar hafif görüntüyle (`lite`) açılır; masaüstü görüntüsü için adrese `?full` ekleyin. Kod `src/touch.ts` içindedir.

## Fotoğrafa göre düzenlenen cepheler

[Kiremit Caddesi’ndeki cumbalı evleri](http://localhost:5173/?road=95039314&segment=3) açın. Sağdaki sırada pencere çıkmalarını, kapı renklerini ve basamakların yokuşa nasıl oturduğunu karşılaştırın. Bu evlerin tanımları `data/houses.json` içindedir.

`data/frontages.json` Vodina Caddesi’nde elle yorumlanan cepheleri ve duvarları saklar. Renkler, ölçüler, bina eşleşmeleri, ağaçlar ve duvar hattı yaklaşık seçimlerdir. Dosya görüntü içermez. Otomatik görüntü toplama işlemi yoktur. Elle eklenen kayıtlar OSM işletme sayısına dahil edilmez.

Yeni bir cephe için `fronts` listesinde bina kimliğini, üretimdeki kenar indeksini ve kenarın yerel başlangıç koordinatını belirtin. Mevcut OSM işletmesi için `business` alanına kaynak kimliği girin. `kind` için cafe veya grocery kullanılır. Stil alanları sıva, çerçeve, tente rengi, yazı rengi, yazı tipi ve tente derinliğini belirler. Eşleşen kayıtların adı OSM’den alınır. Kenar veya işletme değişirse üretici uyarır ve genel görünüme döner. `walls` çizgileri cepheye bağlıdır. Duvar koordinatları proje merkezine göre doğu ve güney yönünde metredir. `npm run city` düzenlemeleri uygular.

## OSM işletmeleri

`npm run city -- --osm` OSM haritasını ve işletme kayıtlarını yeniler. Kot verisini önbellekten okur. `npm run city` her iki kaynağı yerel dosyalardan okur. Eşleşmeyi denetlemek için `buildings[].businesses[].source` alanındaki OSM kaydını binanın `id` değeri ve sınırlarıyla karşılaştırın.

scripts/businesses.mjs, shop ve craft etiketleriyle seçili amenity türlerini okur. Bina yoluna doğrudan yazılan kayıtlar aynı OSM kimliğiyle, noktalar tek bir bina alanında kaldığında geometriyle eşleşir. Ortak sınır, çelişen adres, zemin kat dışında açıkça belirtilmiş kat, korunan bina ve yetersiz cephe gibi durumlarda gerçek isim yerleştirilmez. Birden çok işletme aynı cepheyi paylaşabilir. Kapı sırası ve cephe konumu tahminidir. Tabela yazısı için name:tr, name, ardından tür kullanılır. Kayıt yoksa mevcut prosedürel üretim geçerlidir. İşletmenin açık olduğu ayrıca doğrulanmaz.

public/balat.json içindeki buildings[].businesses kaynak kimliğini (source), etiketi (key, kind), türü (label), kayıtlı adı (name) ve varsa konum ile adresi taşır. Bu alanı olmayan dükkânlar kullanıcı referansından veya temsili üretimden gelir. src/businesses.ts tabelaları ortak dokuya çizer.

## Vodina cepheleri ve zemin

[Vodina Caddesi’nde parke taşlarını](http://localhost:5173/?road=95033317&segment=4) inceleyin. Koordinatla belirli bir açıdan başlamak için [Fener İskelesi görünümünü](http://localhost:5173/?lat=41.0307848&lon=28.9525746&heading=39) deneyin. `lat` ve `lon` WGS84 dereceleri, `heading` kuzeyden saat yönünde derecedir.

`data/config.json` içindeki `retail.streets` çarşı kurallarının uygulanacağı cadde adlarını tutar. `adjustments` yerel metre cinsinden yol düğümü ve düzeltme vektörüdür. Vodina kavşağını cephe açıklığına göre 1,06 m doğuya ve 0,87 m kuzeye kaydırdık. Bu görsel bir düzeltmedir. Kaynak OSM dosyası değişmez. `fronts` içindeki bina kimlikleri için stil 0 fırın, 1 sahaf, 2 kahve, 3 atölye seçer. Bunlar temsili dükkânlardır. `depot` geniş cepheye tel kapı ve levha ekler, üretimde giriş koridorunu park yeri ve dubalardan arındırır. `postSpacing` metre cinsindendir.

scripts/retail.mjs cepheyi seçer, kaldırımın bina önüne uzanacağı alanları, masa gruplarını ve dubaları planlar. src/pavers.ts, src/retail.ts ve src/terraces.ts dokuları ve modelleri üretir. Küçük taş ve koyu bant deseni Vodina için stil referansıdır. Sokak Görünümü veya fotoğraflar oyun dosyalarına eklenmez.

## Sokak yaşamı

- [Vodina Caddesi](http://localhost:5173/?road=95033317&segment=3) ve [Vodina’da ters yönde sürüş](http://localhost:5173/?road=95033317&segment=8&reverse) yaya denemeleri için uygundur.
- [Mürselpaşa](http://localhost:5173/?road=329582423&segment=6&reverse) üzerinden yaklaşan trafiği izleyin. **R** konum ve hareketleri sıfırlar. **M** ile harita açıldığında simülasyon durur.

`npm run city` sırasında scripts/life.mjs sokak kenarlarında yarım metrede bir yürünebilir alan arar. Ağaçları, binaları, sokak mobilyalarını ve kavşakları kontrol eder. Yayalar kısa kaldırımlarda duraklayıp geri döner. Yayalar yaklaşan bisiklete yol açar. Kenara çekilecek vakitleri kalmazsa bisiklet önlerinde durur. Trafik için OSM yol sınıfı, erişim, genişlik ve tek yön bilgileri kullanılır. Üretici kesişmeyen koridorlara öncelik verir. Araçlar önlerindeki bisiklete, geçiş yapan kedilere ve aynı rotadaki araçlara yol verir. Rota bitince iki uç da oyuncudan 55 metreden uzaktayken başa dönerler. Oyuncu uçta beklerse trafik seyrekleşebilir.

data/config.json içindeki `life.walkDensity` normal sokaklarda rota seçme olasılığını, `life.minDrive` asgari araç güzergâhını ve `life.carSpacing` hedef araç aralığını belirler. Son iki değer metre cinsinden yaklaşık değerlerdir ve en az 30 olmalıdır. Vodina ile yaya yollarında tüm uygun yürüyüş aralıkları kullanılır. Görünüm, hız ve başlangıç konumu seed ile tekrarlanabilir.

### İnsan modelleri

Yayalar Microsoft Rocketbox kitaplığından gelir. `scripts/people.mjs` on avatarı 22 kemiğe, yakın için yaklaşık 4200, uzak için 900 üçgene indirir. Yürüme, bekleme, paket tutma ve el sallama hareketlerini kare kare kemik matrisi olarak yazar. Çıktı `public/people` içinde toplam 3,6 MB'tır ve oyun açıldıktan sonra yüklenir. Hafif sürüm yarı boy dokuları kullanır.

`src/crowd.ts` her avatarı uzaklığa göre iki örneklenmiş ağla çizer. Kemik matrisleri tek bir dokudan okunur. Dokuların saydamlık kanalı kumaşı ten renginden ayırır, böylece aynı avatar farklı giysi renkleriyle görünür. Modelleri yeniden üretmek için Rocketbox dosyalarını indirip şunu çalıştırın:

```sh
node scripts/people.mjs <rocketbox klasörü>
```

### Araçlar

Araç modelleri Houssam Haidar'ın Toronto projesinden gelir ve kendi lisansını korur (`vendor/toronto/LICENSE`). Yayınlamadan önce bu lisansın oyunun bütünü için koyduğu şartlara bakın. Özgün kaynak dosyaları değiştirilmeden `vendor/toronto` içinde durur. `node scripts/cars.mjs` bunlardan `public/cars` dosyalarını üretir, plakaları ve taksiyi Türkiye'ye uyarlar. `src/fleet.ts` modelleri yükler, `src/cars.ts` haritadaki araç numarasını model ve renkle eşler.

### Sokak hayvanları ve bisikletli

`node scripts/animals.mjs` Toronto'nun güvercin, martı ve bisiklet modellerini `public/animals` altına yazar (`cwebp` gerekir). `node scripts/postures.mjs` Rocketbox insanlarına pedal çevirme, oturup çay içme ve sohbet etme hareketlerini ekler; `scripts/people.mjs` çalıştırılırsa ardından yeniden çalıştırılmalıdır.

`scripts/strays.mjs` köpeklerin ve güvercinlerin yerini harita üretilirken seçer. `src/herd.ts` kuşları topluca çizer. Köpekler (`src/hound.ts`) kediler gibi kendi çizimimizdir: gövdeyi `src/sculpt.ts` yumuşak kapsüllerden oluşturur, tüyler ince kabuklardır, `src/tread.mjs` yere basan patiyi yerinde tutar. `src/cables.mjs` elektrik tellerinin evden eve, lambadan lambaya yolunu bulur; `src/wires.ts` onları göze dönük şeritler olarak çizer ve uzakta soldurur. `src/tea.mjs` hangi sandalyede kimin oturduğunu ve bardağın yolunu verir. `src/nap.mjs` köpeğin gününü, `src/flight.mjs` güvercinin kaçıp dönmesini hesaplar. Güvercinler hızlı yaklaşandan daha erken kaçar, yavaş yürüyen kedi daha çok yaklaşır. Sokak kedileri oyuncunun kedisiyle aynı modeli kullanır; gövde `src/sculpt.worker.ts` içinde, oyun açılırken hesaplanır ve uzaktakiler daha az tüy katmanıyla çizilir.

### Kedi olarak dolaşmak

`?kedi=sarman`, `?kedi=tekir` veya `?kedi=smokin` oyunu kediyle açar. `src/kitty.ts` gövdeyi yumuşak kapsüllerden bir kez hesaplar, kemiklerle oynatır ve tüyleri üst üste ince katmanlarla çizer. Hazır model veya doku kullanılmaz. `src/stalk.mjs` yürüme, zıplama ve kaymayı hesaplar. `src/perch.ts` kedinin basabileceği yükseklikleri verir: yol, kaldırım, basamak, araba, masa ve duvar. Araba yükseklikleri modelin kendisinden okunur. Hareket eden bir arabanın üstündeki kedi arabayla gider. Miyavlama ve mırlama oyunda hesaplanır. Kediyken kurye görevleri kapalıdır.

Yere yakın göz hizası ve görünen patiler fikri [Squirrel View](https://github.com/Zambrini/squirrel-view-opus-5-6) filminden esinlendi, kodu kullanılmadı.

### Sesler

`src/sound.ts` sesleri ilk dokunuş veya tuştan sonra yükler. Uzaklık, yön ve hız her karede ses düzeyini belirler. Su, ağaç, çay ocağı ve yol yüzeyi saniyede dört kez aranır. Harita veya bir pencere açılınca sokak susar. **N** sesi kapatır, seçim tarayıcıda saklanır. Bisikletin lastik ve serbest dişli sesi kayıt değildir, oyunda hesaplanır.

Kayıtların listesi ve kesim yerleri `src/takes.mjs` içindedir. Yeniden üretmek için macOS'ta şunu çalıştırın:

```sh
node scripts/sounds.mjs <toronto-simulator klasörü>
```

Kayıtlar CC0'dır. Kesilmiş halleri Toronto projesinden gelir. O projenin `CREDITS.md` dosyası, lisansının seslere uygulanmadığını belirtir.

### Yerel ağda oda açmak

`VITE_RIDE_URL` ile derlenen sürüm odalar için yayındaki sunucuya bağlanır ve o sunucu başka adreslerden gelen oyunları reddeder. Telefonla yerel ağda denemek için değişkeni vermeden `npm run build && npm start` kullanın.

### Yürümek ve bisiklet değiştirmek

F tuşu ya da ekrandaki düğme bisikletten indirir; bisiklet dört metreye kadar yakındaki yol kenarına bırakılır (`src/parked.mjs`, `kerb`). Yürüyen kişiyi `src/stroll.ts` yönetir: kedinin hareket kurallarını (`src/stalk.mjs`) kendi hızı ve omuz genişliğiyle kullanır, zıplamaz, sahafa giremez, tramvaya binebilir. Sokaklara bırakılmış bisikletlerin yerini `strays` hesaplar, `src/bikes.ts` çizer; yerler uydurmadır, yolun, duvarların ve ağaçların dışında kalmaları test edilir. Bulunan bisiklete binince gidonun boyası da değişir. Başa dönmek bütün bisikletleri yerine koyar.

### Gece yarısı

G tuşu ya da rol penceresindeki düğme gündüzle gece arasında geçirir; oyuncunun saati 00.00 ile 05.00 arasındaysa oyun geceyle açılır. Adrese `?gece` ya da `?gunduz` eklemek saati belirler. `src/midnight.ts` gökyüzü resmini, güneşi, sisi ve ışıksız malzemeleri değiştirir; `src/bounce.ts` sokak ışığını yeniden hesaplar ve her lambanın ışığını, araya giren evlerin gölgesiyle birlikte ekler. Direği olmayan sokaklara `src/lanterns.mjs` duvar feneri yerleştirir. Fenerlerin yerleri ve yanan pencereler uydurmadır. Bisikletin farı, bekçinin feneri ve en yakın iki arabanın farı aynı gölgelendiricide doğrudan hesaplanır; telefonda yalnız ilk ikisi vardır.

Bekçi (`src/watchman.ts`) başlangıçtan geçen kapalı bir tur atar, 20-32 saniyede bir düdük çalar, zile ve miyavlamaya karşılık verir, yanına varana el sallar. Düdük ve cırcır böcekleri kayıt değildir, `src/sound.ts` içinde üretilir. Gece ortak değildir: aynı odadaki iki kişi farklı saatlerde olabilir.

### Gizli yerler

Vodina Caddesi'ndeki sahafa yalnız kedi girebilir. `src/nook.mjs` odanın ölçülerini, eşyaların yüksekliklerini ve kapı aralığını tutar; `src/perch.ts` binayı o aralıktan açar, bisiklet için kapalı kalır. `src/bookshop.ts` içini biri yaklaşınca bir kez kurar; lambaların ışığı renklere önceden işlenir. `src/radio.ts` radyodaki udu o anda üretir, kayıt kullanmaz. Dükkân uydurmadır; o binada kayıtlı bir işletme yoktur.

Damlara da yalnız kedi çıkar. `src/eaves.mjs` Vodina Caddesi'ndeki kedi merdivenini, üzerinde yürünen on altı damı, Yıldırım Caddesi'nin üstündeki tahtayı ve toplantı yerini hesaplar; `src/rooftops.ts` bunları biri yaklaşınca çizer. Öteki binaların damları kapalıdır. Zemin yüksekliği artık soranın yüksekliğine de bakar: rafın ve köprünün altından geçilir, üstünde durulur. Kedi zıplarken baktığı basamağı hedef alır (`leap`), yürürken 1,7 metreden derin bir boşluğa adım atmaz; koşarken atlayabilir. Evler, yükseklikler ve sokaklar gerçek veridendir; merdiven, köprü ve damlardaki eşyalar uydurmadır.

Fener iskelesinin yanındaki rıhtımda bir balıkçı oturur. `src/angler.mjs` yerini, oltasının açısını, balığın yolunu ve bekleyişin kurallarını tutar: yanında altı saniye kıpırdamadan duran kediye istavrit atar, sonrakiler için on dört saniye bekletir. `src/quayside.ts` onu ve eşyalarını çizer. Oltayla oturma ve atma hareketlerini `scripts/postures.mjs` yalnız `male_adult_05` modeline öğretir. Balıkçı uydurmadır, rıhtım gerçek kıyı çizgisidir.

Kedi T5'e de binebilir. `src/cabin.mjs` vagonun tabanını, kapı aralıklarını, koltuklarını ve peronun rampalarını tutar; `src/trams.mjs` kapıları yalnız peron tarafında açar, eşikte duran kediyi bekler ve son duraktan kedi inmeden kalkmaz. Peronda kedi varken görünürde tramvay yoksa bir sonraki hattın başından yola çıkar. `src/saloon.ts` vagonun içini kırk iki metreden yakında çizer, uzaktan `src/tram.ts` içindeki kapalı gövde görünür. Koltuk düzeni ve yolcular temsilîdir. Bisiklet perona ve tramvaya giremez.

Bulunan yerler `localStorage` içinde `sirlar` altında durur, keşif notu yalnız ilk girişte çıkar.

## Yokuş ve kedi testi

[Kiremit çıkışı](http://localhost:5173/?road=95039314&segment=0) ve [aynı kesimden iniş](http://localhost:5173/?road=95039314&segment=1&reverse) için W tuşunu eşit süre basılı tutun. [Kiremit'te kedi geçişi](http://localhost:5173/?road=95039314&segment=1) için birkaç saniye durun. R konumu ve zamanlamayı sıfırlar. Yakındaki kediler yalnızca uygun rota varsa ve yaklaşan bisikletin tahmini yolu açıksa yürümeye başlar. Karşı kaldırımda 15–42 saniye dinlenirler.

`npm run city -- --dem` yalnızca yükseklik kaynağını yenileyip şehri yeniden derler. scripts/elevation.mjs, [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) N41 E028 karosunun ilgili bölümünü okur. Yaklaşık 30 m çözünürlüklü yüzey modeli çatı ve bitkileri de içerir. Varsayılan 37 m Gauss yumuşatması ve iç kesimlerde tahmini 4 m düşüm data/config.json içindeki elevation alanından ayarlanır. Kıyı 80 m içinde deniz seviyesine yaklaşır. 8 m oyun ağı ara değerleri taşır. Kapı kotları ve anlık eğimler yaklaşık değerlerdir.

src/terrain.mjs, zeminle aynı üçgenlere böldüğü kaplamaları yükseltir. Bina temelleri çevre boyunca iki metrede bir örneklenir, katlar yatay kalır. Sürüş yönünde 6 m üzerinden eğim hesaplanır. Gösterge yaklaşık rakımı ve eğim yüzdesini verir. Bisiklet dururken kendiliğinden hareket etmez.

## Tekrar üretim

1. `npm run city -- --refresh` OSM ve Copernicus verilerini indirip data/balat.osm.gz, data/balat-dem.json ve public/balat.json dosyalarını yeniler. Normal üretim için ağ gerekmez.
2. `npm run city` sıkıştırılmış XML'i yerel metre koordinatlarına çevirir. Konumları doğu ve güney yönünde origin noktasına göre kaydeder. Ham OSM kimliklerini korur.
3. `npm run city -- --trees=100` OSM ağaçlarına 100 ek ağaç yerleştirir. Kalıcı ayar için data/config.json içindeki treeCount alanını düzenleyin. Alternatif dosyaya yazmak için `CITY_OUTPUT=/tmp/balat-test.json npm run city -- --trees=100` kullanın.
4. `npm test` geçici klasörde iki üretimin birebir aynı olduğunu kontrol eder. Cephe, yol, ağaç, sokak objeleri ve aday panolar için yerleşim kurallarını sınar. `npm run build` varsayılan haritayı tekrar üretir, tip kontrolü yapar ve dist/ klasörünü hazırlar. Derleme sonrasında `npx vite preview` ile açılabilir.
5. Görsel regresyon için aynı `?road=OSM_WAY_ID&segment=0` bağlantısını önce ve sonra kullanın. Segment sıfırdan başlar. Geçersiz veya engel içindeki başlangıç için varsayılan caddeye dönülür.

AI hizmeti veya anahtar gerekmez. Kalıcı düzenlemeleri üretilen JSON yerine kodda ve data/config.json içinde yapın.

## Üretim kuralları

- scripts/city.mjs yolları, bina poligonlarını, yeşil alanları ve kıyıyı ayırır. Eksik katlar ve renkler için bina kimliği ve seed kullanılır.
- scripts/frontages.mjs bitişik duvar (0), açık yan duvar (1), sokak cephesi (2) ve cumba (3) ayrımını yapar. architecture.streetRange metre, brickFraction ve bayFraction ise uygun yüzeylere uygulanan olasılıklardır. Sokak levhasındaki ad yakın yol verisinden gelir. Eşleşen OSM isimleri ve türleri otomatik cephe tercihlerine göre önceliklidir.
- scripts/streets.mjs açıkça belirtilmeyen bazı yol genişliklerini bina açıklıklarına göre daraltır. Clipper ile yol ve kaldırım sınırlarını birleştirir. Uygun sokak kenarlarına kediler, ışıklar, duraklar ve park etmiş araçlar yerleştirir. OSM durak noktası source, hizalanmış model konumu p alanında tutulur.
- src/buildings.ts detaylı mimariyi 42 metrelik hücrelerde yükler. Yakındaki hücreler 172 m içinde hazırlanır, 210 m ötesinde ayrıntılar serbest bırakılır. Uzak silüetler ve harita verisi bellekte kalır.
- src/materials.ts kapı, kepenk, vitrin ve tabelalar için ortak doku üretir. src/foliage.ts dalları ve yaprak gruplarını oluşturur. species alanına yeni tür eklenebilir. height ve width metre, colors renk listesi, shape round veya spire olur. Değerler görsel tasarım varsayımlarıdır. source=osm gerçek konumu, source=generated tahmini yerleşimi belirtir. Ek ağaçlar yol kenarına en az 45 cm, bina sınırına en az 1 m ve önceki ağaçlara en az 6 m mesafede aranır.
- src/bicycle.ts gidon, frenler, kablolar, zil, eldivenler, kollar ve hız göstergesi için ayrı bir 3B sahne hazırlar. src/main.ts bisiklet durduğunda çizim sıklığını sınırlar.

## Panolar

public/balat.json içindeki slots yalnızca incelenecek açık duvarları listeler. Etiketlerden bilinen tarihî, dinî ve bazı kamu yapıları bu listeden çıkarılır. Bu otomatik tahminler görünürlük veya uygunluk garantisi vermez. Hiçbir duvar reklamı etkin değildir. stops[].panel kimliği durağın iki yüzüne bağlanır. src/furniture.ts içinde yerel bir Haliç çizimi kullanılır. Reklam ağı, kullanıcı takibi veya ödeme yoktur.

## Simge yapılar ve camiler

`data/config.json` içindeki `landmarks` alanı OSM kimliğini özel modele bağlar. Örneğin Halil Ağa Çeşmesi ve Tahta Minare Hamamı’nın sokak cephesi `src/vodina.ts` içinde çizilir. Diğer simge yapıların modelleri `src/landmarks.ts`, ortak kubbe, minare, kemer ve çatı parçaları `src/masonry.ts` içindedir. Bina sınırları OSM’den gelir. Yükseklikler, süslemeler ve minare köşeleri tahminidir. Bazı modeller Wikimedia Commons’taki açık lisanslı fotoğraflardan yorumlandı. Yavuz Selim ve Nişancı modelleri fotoğrafla karşılaştırılmadı.

`building=mosque` etiketli diğer yapılar genel cami modelini alır. 260 m² üzerindekiler kubbeli, küçükler kiremit çatılı varsayılır. `roof` (dome, tile, gable), `wall` (stone, brick, plaster), `grid` (kubbe sayısı) ve `minarets: 0` ile tek tek düzeltilebilir. `yard` giriş cephesinin önündeki sokak duvarının metre cinsinden uzaklığıdır ve çarpışmaya katılır. Avlulu iki büyük cami OSM ilişkisinden okunur, avluları dışarıdan kapalı görünür. Üretilmiş ağaçlar simge yapılara 12 metreden fazla yaklaşmaz.

## Renkli evler ve Merdivenli Yokuş

`data/houses.json` Kiremit Caddesi, Usturumca Sokağı ve Merdivenli Yokuşu'ndaki evleri Wikimedia Commons'taki açık lisanslı fotoğraflardan elle yorumlar; fotoğraf içermez. Evler zamanla boyandığı için fotoğraflardan (2020-2025) biri esas alınır. `rows` bir sıra evin sokak cephesini, soldan sağa sırasını ve görece genişliklerini verir. OSM bu sıraları yer yer tek ve girintili bina olarak çizdiği için sınırlar düz cepheye oturtulur, eksik parseller türetilmiş kimlik alır, `remove` birleşen parselleri kaldırır. `houses` tek evleri OSM sınırıyla tanımlar; bunların bina eşleşmesi daha az kesindir.

`look` alanında `bay` cumbanın başlangıcı, bitişi (cephe oranı), çıkıntısı (m), ilk ve son katı ile köşe pahıdır. `top` çatıyı, `balcony` cumba üstü balkonu, `grille` pencere demirini, `ivy` sarmaşığı seçer. `stairs` evlerin önündeki basamakları tanımlar. Bisiklet basamaklara çıkamaz. `scripts/houses.mjs` sınırları yerleştirir, `src/houses.ts` modelleri çizer. Merdivenli sokaklar için aşağıdaki bölüme bakın.

## Vodina Caddesi'nin gerçek binaları

Aşağıdaki cepheler Wikimedia Commons'taki açık lisanslı fotoğraflara bakılarak elle yorumlandı. Fotoğraflar oyuna girmez. Yükseklikler, süslemeler ve cephe genişlikleri tahmindir. Fotoğrafta görünmeyen katlar da tahminle tamamlandı.

| Bina                                             | Dayanak                                  | Not                                                |
| ------------------------------------------------ | ---------------------------------------- | -------------------------------------------------- |
| Tahta Minare Camii ve Halil Ağa Çeşmesi          | 2015, 2025 ve 2026 fotoğrafları, OSM adı | Minare yüksekliği orantıdan                        |
| Tahta Minare Hamamı sokak cephesi                | 11 Nisan tarihli bir fotoğraf, OSM adı   | Arkadaki kubbeli kısım fotoğraflanmamış, tahmindir |
| Vodina’daki fırın sırası                         | Fırının önünden bir fotoğraf             | OSM'deki fırın noktasıyla doğrulandı               |
| Vodina 14, Akçin Sokağı köşesi                   | 2021 fotoğrafı, kapı numarası            | Fotoğraftaki tabela değişmiş olabilir              |
| Çınarlı kesimdeki bitişik cepheler ve karşı köşe | Çınarlı sokak fotoğrafı                  | Fotoğraf eskidir, bugünkü renkler farklı olabilir  |
| Uzun taş duvarın karşısındaki sıra evler         | 2015 fotoğrafı                           | Eşleşme konumdan çıkarıldı                         |
| Taş kabartmalı cephe                             | 2024 fotoğrafı, OSM adı                  | Taş kabartmalar sadeleştirildi                     |

Caddenin kalan binaları genel üreticiden gelir. Sıralar ve evler `data/houses.json` içindedir. `shops` dükkân cephesini, `plates` tabelayı, `gallery` boydan ahşap balkonu, `round` yuvarlak pencereyi açar. Cami, çeşme, hamam ve köşe bina `src/vodina.ts` içinde çizilir. Bu dosya cami ile köşe binanın kenar sırasına dayanır, OSM yenilenince ilgili test uyarır.

## Merdivenli sokaklar

OSM'deki `highway=steps` yolları `scripts/steps.mjs` içinde basamaklara çevrilir. Zemin 15 cm yükseldikçe yeni bir basamak başlar. Genişlik binalara göre daralır, yol ve kaldırıma taşmaz. Bisiklet basamaklara giremez. Yükseklik verisi 8 metrelik ızgaraya oturduğundan basamak sayısı ve dikliği tahmindir. Zemini düz görünen çok kısa merdivenler ve alt geçit merdivenleri çizilmez.

Merdivenli Mektep Sokağı'nın boyalı basamakları, korkuluğu ve duvarları Kasım 2023 ile Şubat 2026 tarihli, konum bilgili Wikimedia Commons fotoğraflarına göre ayarlandı. Merdivenin alt ucundaki köşe yapısı ve Sancaktar Yokuşu ile Akçin Sokağı arasındaki yuvarlak cepheli bina `src/mektep.ts` içindedir. Cephe panosundaki film kareleri kopyalanmadı, yalnız renk blokları olarak ima edildi. Yapı konumdan eşleştirildi. Renk sırası, korkuluk ve genişlik `data/config.json` içindeki `steps.ways` ile değişir.

## Sahil ve T5 tramvayı

Ray hattı, peronlar, iki iskele, Haliç'in iki kıyısı ve vapur rotası OpenStreetMap'ten gelir; `scripts/shore.mjs` bunları `data/shore.json` ayarlarıyla derler. Oyun alanına Balat ve Fener durakları girer. Peron kenarları araca 1,46 m'ye oturtulur, çünkü haritada bir metreye kadar sapma vardır.

`src/trams.mjs` iki yönde birer beş bölmeli aracı yürütür: duraklarda 18 saniye bekler, raydaki bisikletlinin önünde yavaşlayıp durur. `src/tram.ts` aracı, `src/shore.ts` rıhtımı, durakları, iskeleleri, tekneleri, vapuru ve suyu çizer. T5 katenersizdir; bu yüzden direk ve tel yoktur.

Biçim ve renkler Wikimedia Commons fotoğraflarına bakılarak modellendi: T5 tram at Balat station (1), (3), T5 Fener station, T5 Fener, Fener İskelesi, Balat İskelesi. Fotoğraflar dağıtıma girmez. Araç ölçüleri (yaklaşık 33 × 2,65 m), su seviyesi, teknelerin yeri, sefer aralığı ve peron eşyalarının yerleri tahmindir. Karşı kıyının çizgisi gerçektir, yamaçları ve binaları uydurmadır.

## Kat sayıları

`data/neighbourhoods.json` mahalle sınırlarını ve İBB envanterindeki 1–4 ile 5–9 katlı bina sayılarını tutar. Kaynak: İBB Açık Veri Portalı, Mahalle Bazlı Bina Analiz Verisi (2016-2017, [İBB Açık Veri Lisansı](https://data.ibb.gov.tr/license)); mahalle eşleştirmesi [yapiyo.tr](https://yapiyo.tr/veri/istanbul-mahalle-yapi-stoku). Sınırlar OpenStreetMap'tendir. `scripts/floors.mjs` her mahallede 5 kat ve üstü bina oranını bu sayılara eşitler. Hangi binanın yüksek olduğu ve 5–7 kat arasındaki dağılım tahmindir: geniş parsellere öncelik verilir, araya rastlantı katılır. OSM'de katı yazılı, korunan, referanslı ve çarşı caddesindeki binalar değişmez.

## Veri ve görsel kaynaklar

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Kaynak kesit data/balat.osm.gz, dönüştürülmüş harita veritabanı public/balat.json. Kaynak URL'si çıktının url alanındadır. Harita veritabanı ODbL 1.0 kapsamındadır.

[Poly Haven CC0](https://polyhaven.com/license) malzemelerinin 1K renk ve normal kaynakları data/materials, HDR dosyası public/materials altında yerel olarak saklanır. Tarayıcı bunlardan üretilen WebP dosyalarını yükler: masaüstünde 1K, telefon ve tablette 512 piksel. Kaynak değişince `npm run textures` çalıştırın (`cwebp` gerekir).

- [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) ve [Red Brick 03](https://polyhaven.com/a/red_brick_03)
- [Cobblestone Floor 01](https://polyhaven.com/a/cobblestone_floor_01) ve [Asphalt 02](https://polyhaven.com/a/asphalt_02)
- [Grass Path 2](https://polyhaven.com/a/grass_path_2) ve [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock)
- [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)

## Ziyaret ve sürüş sayımı

Yayındaki sürüm sayfa açılışlarını `pulse.dotlabs.dev` üzerindeki Umami ile sayar (`index.html`). Oyuncu pedala basıp 4 metreyi geçince `ride-start` olayı bir kez gönderilir; sayfa yenilenene kadar tekrarlanmaz (`src/main.ts`). Yerel denemeler ve Do Not Track açık tarayıcılar sayılmaz. Oyun başka bir adrese taşınırsa `index.html` içindeki `data-domains` değerini ve `og:` adreslerini de değiştirin. Bağlantı önizlemesinin görseli `public/preview.jpg` dosyasıdır.

## Kapsam

Kesit Balat'ın idari sınırlarını aşar. Merdivenler, çok parçalı ilişkiler, köprü katmanları ve iç avlular tam işlenmez. Haliç kıyısını kapatma kuralı Balat'a özeldir. Farklı bir bölgeye geçerken bu kuralı, harita ölçeğini ve başlangıç yolunu kontrol edin. Binalar yaklaşık temsillerdir. Görsel süsler ve kediler çarpışma nesnesi değildir. Araç, yaya ve kedi konumları kurallarla üretilir. Kavşak sinyalleri ve yollar arasında dönüşler modellenmez.

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

### Cephe üretimi

`npm run city` komutu işletme ve referans eşleştirmesinden sonra `src/facades.mjs` ile her bina için bir `facade` kaydı üretir. İşlem OSM kimliği ve harita tohumuna göre tekrarlanabilir. Yakındaki girişler arasından 16 m içindeki en yakın iki dükkânın tabela rengi ve tente tipi yeni seçimden çıkarılır. Kayıtlı işletme adları ve `data/frontages.json` içindeki özel cepheler korunur. Eksik mimari ayrıntılar görsel tahmindir. Pencere aralığı ve kapı yüksekliği hesabı aynı `bayCount` işlevini kullanır.

Malzeme tanımları `finishes` içinde doku adı, metre cinsinden tekrar aralığı, normal şiddeti ve boyama seçeneğiyle tutulur. Her yüzeyin yerel 1K renk, OpenGL normal ve ARM haritası vardır. ARM dosyasının kırmızı kanalı ortam gölgesi, yeşil kanalı pürüzlülük için kullanılır. Yüzeyler metalik değildir. Ek [Poly Haven](https://polyhaven.com/license) malzemeleri [Worn Cracked Plaster](https://polyhaven.com/a/worn_cracked_plaster), [Old Stone Wall 02](https://polyhaven.com/a/old_stone_wall_02) ve [Weathered Plank Siding](https://polyhaven.com/a/weathered_plank_siding) setlerinden gelir.

### Pencere, kemer ve vitrin geometrisi

`src/facades.mjs` her bina için metre cinsinden pencere girintisi (`reveal`) ve hedef vitrin derinliği (`interior`) üretir. `arch`, koruma kaydı olmayan ve dükkân olarak kullanılmayan girişlerde kemeri seçer. `src/apertures.mjs` bina sınırına göre derinliği kısaltır ve açıklıkları duvar ağından çıkarır. 3,5 cm'den dar girintilerde düz yüzey korunur. Vitrin derinliği 24 cm'den, genişliği 76 cm'den azsa iç donanım üretilmez. `src/recess.ts` söveleri, kemer taşlarını ve üst camı oluşturur. `src/shopRoom.ts` camla arka dekor arasına tezgâh, raf, lamba ve ürün yerleştirir. İç mekânlar dışarıdan izlenir, çarpışma sınırı bina poligonudur.

### Ağaçlar ve güneş

`data/config.json` içindeki `species` kayıtlarında `fork` dallanmanın başladığı yüksekliğin ağaç boyuna oranı, `density` dal sayısı çarpanı, `warmth` ise yaprakların kehribar tonuna yaklaşma oranıdır. Her alan alt ve üst sınır içerir. `src/canopy.mjs` taç biçimini harita tohumu ve ağaç kimliğinden türetir. `npm run city` ağaç profillerini ve gün ışığı yönünü yeniden üretir. Ağaç geometrisi sürüş sırasında 48 metrelik hücreler hâlinde yüklenir.

`daylight.azimuth` kuzeyden saat yönünde, `altitude` ufuktan yukarı derece cinsindendir. `direct` güneş şiddetini, `ambient` çevre ışığını ve `haze` havadaki ışık saçılımını belirler. Bunlar sabit sanat yönetimi ayarlarıdır. Yapraklar ile gidon aynı güneş gölge haritasını kullanır. Tam görüntüdeki düşük çözünürlüklü ışık saçılımını devre dışı bırakıp daha küçük bir gölge haritasıyla sürmek için adres parametrelerine `lite` eklenebilir.

### Gökten ve duvarlardan seken ışık

`src/relief.mjs` mahalleyi metre başına bir noktalı yükseklik haritasına çevirir. `src/bounce.ts` açılışta bu harita üzerinde ekran kartıyla ışın yürütür ve yerden 25 metreye kadar altı katmanda, her noktanın gördüğü göğü ve güneşli duvarlarla zeminden seken rengi saklar. Three.js'in her yere eşit düşen `HemisphereLight` ışığının yerini bu harita alır; ışığın kendisi yalnızca malzemelerdeki ilgili kod satırı derlensin diye sahnede kalır. Harita sabittir, sürüş sırasında yeniden hesaplanmaz. Ağaçlar haritada yoktur. Sahneye sonradan doğrudan eklenen nesneler `childadded` olayıyla aynı ışığı alır; bu yüzden bir grup sahneye, parçaları eklendikten sonra konmalıdır.

`lite` sürümünde hücreler 2 yerine 3 metredir ve ışığın geliş yönü okunmaz.

Camlar (`src/glazing.ts`) aynı yükseklik haritasında tek bir yansıma ışını izler: karşıda bina varsa onun boyası, yoksa gökyüzü görünür. Yansıyan pencereler temsilidir. İnsanlar, araçlar ve ağaçlar camda görünmez.

Pozlama, sürücünün önündeki 24 metrenin aydınlığına göre bir iki saniyede ayarlanır (`exposure`). Tam görüntüde renk eğrisi son geçişte, `lite` sürümünde malzemelerin içinde uygulanır; formül ortaktır (`streetTone`, `src/light.ts`).

Temas gölgesinde komşu 4×4 piksel farklı yönlere bakar ve son geçiş tam bu bloğun ortalamasını alır. Blok boyu ile bakış deseni birlikte değiştirilmelidir, yoksa duvarlarda tarama izi görünür.

### Otomatik kalite

`src/pace.mjs` art arda çizilen kareler arasındaki süreyi izler ve saniyede bir karar verir. Kareler 60'ın belirgin altına inince çözünürlük, kenar başına en az %60'a kadar düşer. Bu bir denemedir: hız artmazsa neden ekran kartı değildir (30 karelik pil tasarrufu, yoğun işlemci) ve tam görüntü geri gelir. Yer açılınca görüntü küçük adımlarla netleşir; tutmayan her denemeden sonra bekleme iki katına çıkar. Tek tük uzun kareler ve arka planda geçen süre sayılmaz. Üst sınır `src/main.ts` içindeki `resize` değeridir, otomatik ayar onu aşmaz.

Adrese `hiz` eklenince altta kare hızı, çizim boyu ve ölçek görünür. `sabit` ayarı kapatır; ekran karşılaştırması ve hız ölçümü yaparken kullanın.

### Ağaç altı ve rüzgâr

`data/config.json` içindeki `vegetation` değerleri 0–3 aralığındadır. `wind` esintinin şiddetini, `shrubs` çalı adaylarının sayısını, `tufts` ot sıklığını ve `litter` dökülmüş yaprak yoğunluğunu ayarlar. Değişiklikten sonra `npm run city` çalıştırılır. `scripts/understory.mjs` her ağacın konumuna göre toprak alanı ve çevredeki bitki kümelerini belirler. Kaldırım ağaçlarında taş çerçeve kullanılır. Çalılar ve ot kümeleri temsili yerleşimlerdir. `src/understory.ts` yakın hücrelerde bitki geometrisini oluşturur. Rüzgâr yaprak ve ot uçlarını GPU üzerinde hareket ettirir. Önbellekteki gölgeler bitkilerin dinlenme konumunu kullanır.

### Zemin aşınması

`src/weathering.ts` yükleme sırasında yol, mazgal ve kaldırım geometrisinden ortak bir 2048 × 2048 doku üretir. Kırmızı kanal kenarlardaki tozu, yeşil tekerlek izlerini, mavi mazgal çevresindeki koyulaşmayı belirler. İkinci dokuda iki ölçekte yüzey değişimi ve asfalta özgü çatlaklar bulunur. Desenleri yeniden üretmek için şehir tohumu kullanılır. `src/pavers.ts` taş kırıklarını ve kabartma haritasını oluşturur. `src/world.ts` granit yolların bordürlerine farklı genişliklerde pah verir. Örnek rotalar `?road=95033317&segment=4` (Vodina) ve `?road=91597572&segment=1` (Beyceğiz).

### Duvar dipleri

`src/patina.ts` cephe ve taş duvar malzemelerine yerel arazi yüksekliğine bağlı nem ve yosun ekler. Düşey yağmur izleri yüzey yönü ve gürültü dokusundan hesaplanır. Dökülme yalnızca kireç sıva ve eski sıvada etkinleşir. Etkiler görsel tahmindir. `src/understory.ts` kaldırım sınırlarına kısa ot kümeleri yerleştirir. Geometrileri yakındaki hücrelerde üretilir. Otların yoğunluğu `vegetation.tufts`, hareketi `vegetation.wind` ile ayarlanır.

## Kurye görevleri

`data/config.json` içindeki `courier` listesine bir rota ekle. Örneğin `{"title":"Sabah simidi","road":95033317,"nodes":[1,2]}` Vodina Caddesi'ndeki yolun ikinci noktasından üçüncüsüne gider. `road` OSM yol kimliğidir. `nodes` üretilen yolun `p` dizisindeki sıfır tabanlı indislerdir. İlk indis paket alımını, sonraki indisler teslimatları gösterir. Aynı yol üzerinde artan veya azalan sırayla en az 15 metre aralıklı duraklar seç.

`npm run city` çalışınca `scripts/courier.mjs` yol çizgisini, durakları, uzunluğu ve ödülü `public/balat.json` içindeki `jobs` alanına yazar. `deliveries` depo önlerini boş tutmak için kullanılır. Görev başına her teslimat 50 puan getirir. Metre cinsinden yol uzunluğunun 20'ye ve toplam tırmanışın 2'ye bölümünü topla, en yakın tam sayıya yuvarla ve 10 ile çarp. Bu bonusu teslimat puanlarına ekle.

Oyuncu her hedefe sırayla 6 metre yaklaşınca teslimat gerçekleşir. Puanın tamamı son durakta verilir. Üretici harita sınırını, suyu ve bazı engelleri denetler. Yeni bir rotayı ekledikten veya OSM verisini güncelledikten sonra sürerek geçişi doğrula.

Her rota için `parcel` alanında paket rengini ver (örneğin `#d99040`). Üretici her durakta yolun iki yanındaki kaldırımları tarar. Bina, su, park etmiş araç ve sokak mobilyalarından uzak bir alıcı konumu bulamazsa rota üretimini hata ile durdurur. Sepette durak başına bir paket görünür. Sıradaki alıcı el sallar ve oyuncu teslim bölgesine girince paketi tutar.

Bonus süresi saniye cinsinden `ceil(4 + metre / 5 + tırmanış * 0.8 + 2 * durak)` olarak üretilir. İlk hareketle başlayan sayaç büyük haritada, görev menüsünde ve sekme gizliyken durur. Süre içinde biten rota durak başına 25 ek puan kazandırır. Geç kalmak temel puanı etkilemez.

## Birlikte sürüş

`npm run build && npm start` komutu derlenmiş oyunu ve `/ride` WebSocket sunucusunu aynı Node sürecinde çalıştırır. Portu `PORT` belirler, varsayılan değer 3000. Dış erişimde HTTPS kullan ve ters vekilin `/ride` için WebSocket yükseltme isteğini ilettiğini doğrula. Tek süreç yeterlidir. Birden fazla süreç odaları kendiliğinden paylaşmaz.

Statik siteyi ayrı tutacaksan derleme sırasında örneğin `VITE_RIDE_URL=wss://ride.example.org/ride` tanımla. Node hizmetinde `RIDE_ORIGIN=https://oyun.example.org` ile izin verilen siteyi belirt. Oyun ve WebSocket hizmetinin aynı sürümünü kullan.

Oda kodu 5 harf ve rakamdan oluşur (`src/invite.mjs`), birbirine benzeyen 0/O ve 1/I/L kullanılmaz. Kısa kodları eski oda sunucusu tanımaz, oyunu yayınlarken sunucuyu da güncelle. Davet kodu URL'nin `#oda=` bölümünde taşınır. İlk WebSocket iletisi kodu ve ismi, sonraki iletiler oyun içi x, z, yön ve hızı taşır. Bağlantıyı alan herkes boş bir koltuğa oturabilir. Odayı yalnızca arkadaşlarınla paylaş. Son oyuncu ayrılınca oda bellekte silinir. Aynı bağlantı tekrar açılırsa oda yeniden kurulur. Trafik, yayalar, görevler ve skorlar istemcide çalışır. Bisikletliler birbirini engellemez.

Bir odada dört koltuk vardır (`seats`, `src/invite.mjs`). Sunucu her gelene boş olan ilk koltuğu verir ve ilettiği konumların başına koltuk numarasını ekler. Renk, sürücü modeli ve isim yazılmamışsa görünen ad koltuktan gelir (`looks`, `src/friend.ts`). İsim en çok 12 karakterdir, tarayıcıda `isim` anahtarıyla saklanır, `{"name": …}` iletisiyle sürüş sırasında da değişir. Baş üstündeki etiketi `src/nameTag.ts` çizer; etiketler sokaktan sonra ayrı bir geçişte çizilir, bu yüzden ışıktan etkilenmez ve 120 metreye kadar evlerin arkasından da görünür.

Her oda gündüz açılır. Geceye ya da gündüze geçen kişi `{"night": …}` gönderir, sunucu bunu gönderen dahil herkese iletir ve ekran ancak o zaman değişir. Böylece aynı anda basan iki kişi de aynı saatte kalır. Sonradan gelen, odanın saatini alır.
