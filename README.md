# Medical Mobil

Bu depo, Türksoy Medikal ameliyat süreçleri ve ilişkili iş tanımları için geliştirilmiş **React Native (Expo)** mobil uygulamasını içerir. Uygulama, `http://ameliyat.turksoymedikal.com` tabanlı bir backend ile JSON API üzerinden konuşur; oturum **JWT Bearer** token ile yönetilir.

Belgenin amacı, projeyi ilk kez açacak geliştiricinin mimariyi, klasörleri, sağlayıcıları (**providers**), yardımcıları (**utils**), kancaları (**hooks**) ve ekran örgüsünü tek yerden anlayabilmesidir.

---

## Teknoloji Özeti

| Alan | Seçim |
|------|--------|
| Çatı | [Expo](https://expo.dev) SDK ~54, [expo-router](https://docs.expo.dev/router/introduction/) (dosya tabanlı routing) |
| UI | React 19, React Native 0.81 |
| Durum ve form | Yerel bileşenler, modallar ve “bottom sheet” tarzı formlar |
| Güvenli alan | `react-native-safe-area-context` |
| Animasyon | `react-native-reanimated` |
| Kalıcı depolama | `@react-native-async-storage/async-storage` |
| Liste / navigasyon çekmecesi | `@react-navigation/drawer` |
| Tarih | `date-fns`, `@react-native-community/datetimepicker` |
| Geri bildirim | `react-native-toast-message` |
| Geliştirme derlemesi | `expo-dev-client` |

`package.json` içindeki `scripts`:

- **`npm run start`** — `expo start`
- **`npm run android`** / **`npm run ios`** — `expo run:android` / `expo run:ios`
- **`npm run web`** — web çıktısı
- **`npm run lint`** — `expo lint` (özellikle `app`, `constants`, `hooks`, `providers`)

---

## Projeyi Çalıştırma

1. Bağımlılıklar: `npm install`
2. Geliştirme sunucusu: `npx expo start`
3. Cihaz veya emülatorde Expo Go ya da **development build** ile açın (native modüller için dev client önerilir).

Üretim / önizleme derlemesi için [EAS Build](https://docs.expo.dev/build/introduction/) kullanılabilir (`eas.json` yapılandırması repoda mevcuttur).

---

## Kök Dizin Yapısı

```
app/                 Expo Router ekranları (auth drawer, vb.)
assets/             Görseller, ikonlar, splash
components/        Paylaşılan ve domain bileşenleri
constants/         Tema renkleri, font anahtarları (theme.ts)
hooks/             Yeniden kullanılabilir React kancaları
providers/         React Context sağlayıcıları (şu an: kimlik doğrulama)
utils/             API istemcisi, toast vb. sunağa yakın kod
```

**`scripts/reset-project.js`** — Expo şablonundan gelen “projeyi sıfırlama” akışı; şu an ürün kodu doğrudan `app/` içinde gelişiyor.

---

## Uygulama Girişi ve Akış (`app/_layout.tsx`)

### Kök yapı

- Tüm uygulama **`AuthProvider`** ile sarılır (`providers/auth.tsx`).
- **`RootStack`** (`app/_layout.tsx` içinde) şunları yapar:
  - `useAuth().isReady` olana kadar **hiçbir şey göstermez** (splash benzeri boş ilk kare → sonra içerik).
  - **`ThemeProvider`** ile React Navigation temasını sistem açık/koyu moduna bağlar (`useColorScheme`).
  - **`Stack`**: `(auth)` ve `(drawer)` grupları; üst başlıklar kapalı.
  - **`AuthGate`** adlı yan etki: segmentlere göre yönlendirme.
  - **`Toast`** bileşeni, `toastConfig` ile özelleştirilmiş (`utils/toast.tsx`).

### AuthGate davranışı

- **`isLoggedIn === true`** iken kullanıcı `(drawer)` dışında bir yerdeyse → `/(drawer)/ameliyat-operasyon` olarak değiştirilir.
- **`isLoggedIn === false`** iken `(auth)` dışına çıkmışsa → `/(auth)` grubuna gönderilir.

Böylece “giriş yapmış kullanıcı login ekranını görmemeli” ve “oturumu olmayan kullanıcı ana uygulamaya düşmemeli” garantisi kodda tek noktada toplanmış olur.

### `(auth)` grubu (`app/(auth)/_layout.tsx`)

- **`Stack`**; `headerShown: false`.
- Varsayılan rota sırası: `index`, `login`, `register`.

### `(drawer)` grubu (`app/(drawer)/_layout.tsx`)

- Özel **`drawerContent`**: Türkçe menü başlıkları, gruplaşmış alt öğeler, logo ve çıkış düğmesi.
- Drawer’daki **`Drawer.Screen`** kayıtları, dosya sistemindeki `app/(drawer)/*.tsx` dosyalarıyla eşleşir.

**Önemli (sistem ekranları):** Bazı `sistem-*` rotaları drawer menüsünden **bilinçli olarak çıkarılmıştır**; ekran dosyaları ve `Drawer.Screen` kayıtları gelecek kullanım için **silinmemiştir**. Menüden erişilemezler; yalnızca kod ile veya doğrudan rota adresi ile açılabilirler.

Diğer ekranlar (ameliyat operasyon, medikal tanımlar, ticari, fiziksel, gösterge paneli vb.) drawer üzerinden gruplanmış şekilde listelenir.

---

## Providers

### `providers/auth.tsx` — `AuthProvider` ve `useAuth`

Tek merkezi kimlik doğrulama bağlamı.

**Dışarı açılan tipler ve değerler**

- **`AuthUser`**: Backend’den dönen kullanıcı özeti (`FullName`, `UserName`, `Email`, **`Token`** zorunlu; `RoleCode`, `Title`, `Company`, `IsAdmin` isteğe bağlı).
- **`isReady`**: AsyncStorage + token kontrolü bitene kadar `false`.
- **`isLoggedIn`**: Oturum açılmış mı.
- **`user`**: Anlık `AuthUser | null`.

**Davranışlar**

1. **`configureApi`** (`utils/api`): Uygulama açılışında bir kez çağrılır:
   - `getToken`: Her istek için **`userRef.current?.Token`** okur (state gecikmesinden kaçınmak için ref).
   - `onUnauthorized`: HTTP 401 veya API’nin `{ ErrorId: 401, Succeded: false }` gövdesi geldiğinde:
     - Kalıcı oturum anahtarlarını temizler,
     - kullanıcıyı çıkartır,
     - kısa gecikmeyle hata toast’ı gösterir.

2. **Açılışta oturum geri yükleme**  
   - `auth:isLoggedIn` ve `auth:user` AsyncStorage anahtarları okunur.  
   - JWT’nin süresi (`exp`) **dolmuşsa** kayıtlar silinir, oturum kapalı kalır.

3. **`login`**  
   - `POST /api/account/login` ile gövde: `SiteCode: 'turksoy_web'`, `Language: 'tr'`, kullanıcı adı ve şifre.  
   - `Succeded` ve `Token` kontrolü.  
   - Başarıda `resetApiUnauthorizedLatch()` (bir sonraki 401 yeniden yakalanabilsin).  
   - **`remember === false`**: hiçbir şey saklanmaz (sadece bellek içi oturum).  
   - **`remember !== false`** (varsayılan): `auth:isLoggedIn` ve serileştirilmiş `auth:user` yazılır.

4. **`register`**  
   - Şablon uyumluluğu için bırakılmış; gerçek kayıt API’si bağlanmamışsa sadece depoya `auth:isLoggedIn` yazar — üretimde burayı kesin olarak netleştirmek gerekir.

5. **`logout`**  
   - Anahtarları siler ve state’i temizler.

**Kullanım:** `const { user, login, logout, isReady, isLoggedIn } = useAuth();`  
Bağlam dışında `useAuth` çağrılırsa hata fırlatır (`AuthProvider` zorunlu).

---

## Utils

### `utils/api.ts` — HTTP İstemcisi

- **`API_BASE_URL`**: `http://ameliyat.turksoymedikal.com` — tüm göreli yollar bunun üzerinden çözülür.
- Her istek URL’sine **`rand`** query parametresi eklenir (önbellek / tekrarlayan GET benzeri durumlara karşı).

**Export edilen fonksiyonlar**

| Fonksiyon | Açıklama |
|-----------|----------|
| `configureApi({ getToken, onUnauthorized })` | Token üretici ve oturumu sonlandırma geri çağrısı |
| `resetApiUnauthorizedLatch()` | Başarılı girişten sonra 401 yakalayıcı kilidini sıfırlar |
| `getApiToken()` | Geçerli yapılandırmadan token okuma |
| `apiPostJson` / `apiPutJson` / `apiGetJson` | JSON gövdeli REST çağrıları |
| `assertSucceded(resp)` | `Succeded === false` ise sunucunun `Message` metniyle `Error` fırlatır |
| Sınıf `UnauthorizedError` | 401 yakalandığında; ekranlarda `instanceof UnauthorizedError` ile yakalanıp toast gösterilmeyerek sessiz çıkış yapılabilir |

**İstek başlığı:** `Authorization: Bearer <token>` (`Content-Type: application/json` ile birlikte).

**Özel durumlar**

- **`res.ok` değilse ve status 401** → `rejectAsUnauthorized` (tekrarlı spam’ı `unauthorizedTriggered` ile keser).
- **Gövde** `{ ErrorId: 401, Succeded: false }` ise → aynı akış.

Backend tarafında coğrafi veya güvenlik duvarı kaynaklı erişim kısıtları geliştirme ortamında görülebilir; gerçek cihazdan veya VPN üzerinden test etmek gerekebilir.

### `utils/toast.tsx` — Bildirimler

- **`toastConfig`**: Başarı (yeşil çerçeve, onay ikonu) ve hata (kırmızı çerçeve) için `Toast` bileşeni stilleri.
- **`showSuccessToast` / `showErrorToast`**: `title` ve isteğe bağlı `message`; üstte, `toastTopOffset` ile konumlandırılır.

Kök düzen `Toast` bileşeniyle bağlandığı için tüm projede tek tip görünüm elde edilir.

---

## Hooks

### `hooks/use-color-scheme.ts`

- Doğrudan `react-native` içinden `useColorScheme` yeniden dışa aktarılır.
- Mobil ve masaüstü yerel görünüm modunu okur (**light / dark / null**).

### `hooks/use-color-scheme.web.ts`

- Web için **sıvı bağlanma** (hydration): ilk render sabit olarak `'light'`; `useEffect` sonrasında gerçek sistem modu kullanılır.
- Böylece sunucuda statik çıktı ile istemci uyuşmazlığı azaltılır.

### `hooks/use-theme-color.ts`

- `constants/theme.ts` içindeki **`Colors.light` / `Colors.dark`** nesnesinden seçilen anahtarı döndürür.
- Bileşen props’undan `light` / `dark` için override renk geçilebilir; yoksa tema tablosundan okunur.

---

## Constants

### `constants/theme.ts`

- **`Colors`**: Açık ve koyu mod için `text`, `background`, `tint`, sekme ikon renkleri.
- **`Fonts`**: Platforma göre font ailesi ipuçları (iOS / Android / web).

Auth ekranı ve şablon sekmeleri bu renkleri kullanabilir; drawer ve birçok iş ekranı kendi **`constants`** dosyasında (ör. `components/ameliyat-operasyon/constants.ts`) markalı renk paletleri tutar.

---

## Components (`components/`) — Genel Bakış

Kod tekrarını azaltmak için ekranlar genelde küçük **kart**, **filtre levhası**, **form levhası** ve **`use*` kancalı veri katmanına** bölünür.

| Klasör / alan | Rol |
|---------------|-----|
| `ameliyat-operasyon/` | Ameliyat operasyon listesi ve formları, görseller, yardımcılar |
| `ameliyat-esleme/` | Faturalarla eşleme akışları |
| `fatura-esleme/` | Fatura kartları, filtreler, stoğa ilişkin tipler |
| `teslim-formları/` | Teslim formu listesi ve düzenlemeler |
| `medikal-*` | Hastane, bölge, doktor, ürün grubu/tipi/tanımı ekran ortak bileşenleri ve `useMedikal*` veri mantığı |
| `medikal-common/` | Hastane doktor filtresi, dinamik filtre yardımcıları (`dynamicFilter.ts`), ortak çoklu filtre levhası |
| `personel/`, `marka/` | Temel tanımlar altındaki personel ve marka UI + API tipleri |
| `genel-parametreler/` | Genel parametre ekranı veri mantığı |
| `holiday/` | Tatil günleri kartı, filtre ve form bileşenleri |
| `users/` | Kullanıcı listesi bileşenleri (menüden gizli rota için hazır yapı) |
| `UnderConstructionPlaceholder.tsx` | Henüz geliştirilmemiş ekranlarda kullanılan yer tutucu |

**Sunucu sözleşmesi:** Çoğu `Data` endpoint’i `Succeded`, `Result.Data`, bazen `[[NULL]]` gibi dizge ile “boş alan” taşır — ekranlar `assertSucceded` ve yerel mapper fonksiyonları ile uyumlu olacak şekilde yazılır.

---

## API Kullanım Kalıpları (Kısa)

1. Liste: `POST /api/Data/<Varlık>` — gövde tipik olarak `Format`, `Filter`, `Sort`, `Page` içerir.
2. Oluşturma: sıklıkla `POST /api/Data/<Varlık>/0` ile `{ Body: { ... }, Format: null }`.
3. Güncelleme: `PUT /api/Data/<Varlık>/<Id>` ile aynı `Body` düzeni.

Giriş: `POST /api/account/login` — detay **`AuthProvider`** içinde sabit **`SiteCode`** ile tanımlıdır.

---

## Güvenlik ve Üretim Notları

- **Token** AsyncStorage’da saklanır; cihaz ele geçirilirse oturum riski oluşur — hassas kurumlarda güvenlik modeli gözden geçirilmelidir.
- **`API_BASE_URL`** kodda sabit; farklı ortamlar için `app.config.*` veya ortam değişkenleri ile parametreleştirmek gelecekte faydalı olur.
- Kayıtlı kullanıcıda **`remember`** false ise çıkış veya yeniden başlatma sonrası oturum düşer.

---

## Yapılandırma Dosyaları

- **`app.json`**: Expo uygulama adı, paket kimlikleri (`com.medicalmobil.app`), ikonlar, splash, `expo-router`, `typedRoutes` deneyi vb.
- **`eas.json`**: `development`, `preview`, `production` derleme profilleri (`internal` dağıtım, production’da otomatik sürüm artışı seçenekleri).

---

## Katkı ve Kod Stili

- TypeScript sıkı tiplendirme ve `eslint-config-expo` ile uyumluluk hedeflenir.
- Büyük özelliklerde yeni liste ekranı eklerken mevcut “kart + FAB + filtre levhası + form levhası” örüğünü (**ör. Tatil veya Operasyon**) kopyalayarak uyumlu tutmak okunabilirlik sağlar.

---

## Özet

**Medical Mobil**, Expo Router ile `(auth)` / `(drawer)` ayrımı yapan, merkezi **`AuthProvider`** ve **`utils/api`** katmanı üzerinden Türksoy medikal backend’ine bağlanan bir iş uygulamasıdır. **`hooks`** tema ve yeniden kullanılabilir küçük davranışlar içerir; **`components`** ise modüler ekran parçaları ve veri mantığıyla geniş bir domain yelpazesini kapsar. Bu README, yapının neden böyle kurulduğunu ve yeni özellik eklerken nereye dokunulacağını hatırlatır.
