# Pedal İstanbul · Balat

[![Balat’ın renkli evleri arasında Kiremit Caddesi’nden iniş](docs/media/kiremit-inisi.gif)](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3)

**[Tarayıcıda oyna](https://pedal-istanbul-4529b9.up.flect.run/)** · [English](README.md) · [Nasıl yaptık?](docs/PROJECT.tr.md) · [Katkıda bulun](CONTRIBUTING.tr.md)

Vodina Caddesi’nde pedal çevir, önünden geçen kediye zil çal, sonra Balat’ın renkli evlerine doğru yokuşu tırman. İstersen sahile inip T5 tramvayıyla yan yana sür. Pedal İstanbul, bilgisayarda ve dokunmatik cihazlarda oynanan bir serbest sürüş prototipi. Üyelik ya da kurulum gerekmiyor.

**Kurye görevleri** için sağ üstteki paket simgesine dokun veya **K** tuşuna bas. Rota seçtiğinde paketle başlangıca geçersin. Haritadaki sarı noktalardan sırayla geç. El sallayan alıcıya yaklaşınca sepetten bir paket eksilir. Süre içinde bitirirsen durak başına 25 ek puan kazanırsın. Son durakta puanın bu tarayıcıya kaydedilir ve serbest sürüş devam eder. Görevi menüden bırakabilir veya **R** ile ilk konumuna dönebilirsin.

**Birlikte sürüş** (en çok dört kişi) için sağ üstteki iki kişi simgesinden **Oda oluştur** seçeneğini aç. 5 haneli kodu arkadaşlarına söyle, onlar da **Oyuna katıl** alanına yazsın. Aynı pencerede ismini yazabilir, istediğin zaman değiştirebilirsin. Davet bağlantısını da gönderebilirsin. Herkesin haritada ve başının üstünde kendi rengi ve ismi görünür. Oda gündüz başlar, gece ve gündüz herkes için birlikte değişir. Mesafe düğmesinden istediğin arkadaşının yanına gidebilir ya da odadan ayrılabilirsin. Yanına gitmek etkin teslimatı iptal eder. Kurye puanları kişiseldir.

Yerelde iki sekmeyle denemek için `npm run dev` yeterli. Aynı ağda iki cihaz için `npm run build` ve ardından `npm start` çalıştır. Oyunu sunucunun yerel ağ adresi ve 3000 numaralı port üzerinden açıp bağlantıyı oradan paylaş. İnternet üzerinden oynamak için [WebSocket sunucusu](docs/TECHNICAL.tr.md#birlikte-sürüş) gerekir.

## Nereden başlamak istersin?

| Başlangıç | Yolda neler var? |
| --- | --- |
| [Vodina Caddesi](https://pedal-istanbul-4529b9.up.flect.run/?road=95033317&segment=4) | Parke taşları, vitrinler ve yola düşen ağaç gölgeleri |
| [Balat’ın renkli evleri](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=3) | Kiremit Caddesi’nde sağdaki cumbalar ve yokuşa göre değişen kapı basamakları |
| [Fener İskelesi](https://pedal-istanbul-4529b9.up.flect.run/?lat=41.0307848&lon=28.9525746&heading=39) | Haliç kıyısından iskele binası ve karşı kıyının silüeti |
| [Kiremit çıkışı](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=0) · [inişi](https://pedal-istanbul-4529b9.up.flect.run/?road=95039314&segment=1&reverse) | Eğim farkını hissetmek için aynı yolu iki yönde sür |
| [Mürselpaşa Caddesi](https://pedal-istanbul-4529b9.up.flect.run/?road=329582423&segment=3) | Haliç kıyısından Fener yönüne git |

**Kedi olarak dolaşmak** için kedi simgesine tıkla veya C'ye bas. Sarman, tekir ya da smokin seç. W yürür, Shift koşar, boşluk arabaların, masaların ve duvarların üstüne zıplar, E miyavlar, V kedinin gözünden bakar. Resmi sürükleyerek etrafına bakabilirsin.

**Klavye** — W/↑ pedal, A/D veya ←/→ yön, S/↓ fren ve geri, boşluk zil. M haritayı açar ve sürüşü duraklatır. N sesi kapatır ve açar. R seçtiğin başlangıca döndürür. H arayüzü gizler veya geri getirir.

**Dokunmatik** — Soldaki pedi kaydırarak yön ver. Sağdan pedal, fren ve zili kullan. Haritayı büyütmek veya kapatmak için üzerine dokun. Dokunmatik girişin öncelikli olduğu cihazlarda [hafif sürüm](https://pedal-istanbul-4529b9.up.flect.run/?lite) açılır. [Tam ayrıntılı görünümü](https://pedal-istanbul-4529b9.up.flect.run/?full) de deneyebilirsin.

## Ne kadarı gerçek?

Sokak ve bina geometrisinin temeli OpenStreetMap. Yokuşları Copernicus yükseklik verisi şekillendiriyor. Üretici eksik ayrıntıları cephe, ağaç ve sokak yaşamı kurallarıyla tamamlıyor. Seçili yapılar için özel modeller var. Dükkân adları, girişler, eğimler ve trafik bugünkü sokaktan farklı olabilir. Oyun yol tarifi için uygun değil.

[Bike NYC](https://bikenyc.netlify.app/) bize bir fikir verdi. Bir mahalleyi tekrar kullanılabilir kurallarla ne kadar kurabiliriz? Nerede mahalleyi tanıyan birinin bilgisine ihtiyacımız var? [Kiremit Caddesi’ndeki sıra evleri nasıl modellediğimizi oku](docs/PROJECT.tr.md).

## Bilgisayarda çalıştır

Node.js 22.12+, npm ve WebGL 2 destekli bir tarayıcı gerekiyor. İlk kurulumda şu komutları çalıştır.

```sh
git clone https://github.com/hwbates/pedal-istanbul.git
cd pedal-istanbul
npm ci
npm run dev
```

Vite’ın yazdırdığı adresi aç. Hazır harita ve dokular depoda bulunuyor. Normal üretim için yapay zekâ servisi, API anahtarı veya yeni harita indirmesi gerekmiyor.

| Komut | Sonuç |
| --- | --- |
| `npm run city` | Yerel girdilerden `public/balat.json` dosyasını üretir |
| `npm test` | Geçici çıktıyla üretim, yerleşim, geometri ve hareket kurallarını sınar |
| `npm run build` | Haritayı yeniler, TypeScript denetimini yapar ve `dist/` dizinini hazırlar |
| `npx vite preview` | Derlenmiş sürümü yerelde açar |

Kalıcı değişiklikleri `data/`, `scripts/` ve `src/` içinde yap. Derleme `public/balat.json` dosyasını yeniden yazar. [Üretim hikâyesi](docs/PROJECT.tr.md) ve [ayrıntılı teknik notlar](docs/TECHNICAL.tr.md) nasıl ilerleyebileceğini anlatıyor.

## Bir sokağı birlikte iyileştirelim

Bildiğin bir sokakta eksik bir çeşme mi var? Bir köşede bisiklet takılıyor mu? Başlangıç bağlantısı, yakındaki bir işaret ve gözleminle [bir GitHub bildirimi](https://github.com/hwbates/pedal-istanbul/issues/new/choose) açabilirsin. Telefon testi, çeviri veya bir cephe çizimiyle de katkı verebilirsin. [İlk katkını seç](CONTRIBUTING.tr.md).

## Kaynaklar ve lisans

Özgün kod ve belgeler [MIT lisanslıdır](LICENSE). Araç, arkadaşının bisikleti, güvercin ve martı modelleri [Houssam Haidar'ın Toronto](https://github.com/hhaidar/toronto-simulator) projesinden gelir, 25 Aralık 2026'da değiştirildi ve MIT değildir: [Toronto Simulator License 1.0](vendor/toronto/LICENSE) altında kalır. Bu lisans, modelleri içeren bir oyunun yayınlanması için de şart koyar. Harita verisi © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) kapsamındadır. Yükseklik verisi, belediye istatistikleri, dokular ve bağımlılıklar kendi koşullarını korur. [Kaynak dökümü](docs/SOURCES.md) ve [oyun künyesine](public/CREDITS.txt) bakabilirsin.
