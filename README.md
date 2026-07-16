# Medical Mobil

Bu depo, Türksoy Medikal ameliyat süreçleri ve ilişkili iş tanımları için geliştirilmiş **React Native (Expo)** mobil uygulamasını içerir. Uygulama, `http://ameliyat.turksoymedikal.com` tabanlı bir backend ile JSON API üzerinden konuşur; oturum **JWT Bearer** token ile yönetilir.

Belgenin amacı, projeyi ilk kez açacak geliştiricinin mimariyi, klasörleri, sağlayıcıları (**providers**), yardımcıları (**utils**), kancaları (**hooks**) ve ekran örgüsünü tek yerden anlayabilmesidir.

---

## Teknoloji Özeti

| Alan | Sürüm / Seçim |
|------|----------------|
| Çatı | [Expo SDK](https://docs.expo.dev/versions/latest/) **54** (`expo ~54.0.33`) |
| Routing | [expo-router](https://docs.expo.dev/router/introduction/) **6** (dosya tabanlı) |
| UI çekirdeği | **React 19.1.0**, **React Native 0.81.5** |
| Dil | TypeScript **5.9** |
| Yeni mimari | Açık (`newArchEnabled: true` — `app.json`) |
| Geliştirme istemcisi | `expo-dev-client` (Expo Go yerine önerilir) |

---

## Gereksinimler

Projeyi yerelde çalıştırmak veya derlemek için aşağıdakiler gerekir:

| Araç | Önerilen sürüm |
|------|----------------|
| **Node.js** | 18.x veya 20.x LTS ([Expo SDK 54](https://docs.expo.dev/versions/v54.0.0/) uyumlu) |
| **npm** | 9+ (Node ile birlikte gelir) |
| **Git** | Depoyu klonlamak için |
| **EAS CLI** | `>= 16.28.0` (bulut derlemesi için) |

**Platforma özel (isteğe bağlı, yerel native derleme için):**

- **Android:** Android Studio, JDK 17, Android SDK; emülatör veya USB ile bağlı cihaz
- **iOS (yalnızca macOS):** Xcode 16+, CocoaPods; simülatör veya fiziksel cihaz
- **Expo Go:** Hızlı önizleme için kullanılabilir; ancak bu projede `expo-dev-client`, `@react-native-community/datetimepicker` ve diğer native modüller olduğu için **development build** tercih edilmelidir.

---

## Kurulum

Depoyu klonladıktan sonra proje kök dizininde:

```bash
# 1. Bağımlılıkları yükle (package-lock.json ile sabitlenmiş sürümler)
npm install

# 2. (İsteğe bağlı) EAS CLI — bulut derlemesi ve dağıtım için
npm install -g eas-cli
```

Kurulum sonrası `node_modules/` oluşur; bu klasör `.gitignore` içindedir ve repoya dahil edilmez.

**İlk kez EAS kullanıyorsanız:**

```bash
eas login          # Expo hesabınızla oturum açın
eas whoami         # Oturum doğrulama
```

Proje, `app.json` → `extra.eas.projectId` alanında Expo projesine bağlıdır (`f8b83732-edf6-435c-ad2f-f94f43b11913`).

---

## Bağımlılıklar ve Kütüphaneler

Tüm sürümler `package.json` / `package-lock.json` dosyalarında tanımlıdır. Özet gruplama:

### Çekirdek (React ekosistemi)

| Paket | Sürüm | Rol |
|-------|-------|-----|
| `react` | 19.1.0 | UI katmanı |
| `react-dom` | 19.1.0 | Web hedefi |
| `react-native` | 0.81.5 | Mobil çalışma zamanı |
| `react-native-web` | ~0.21.0 | Web uyumluluğu |

### Expo ve routing

| Paket | Sürüm | Rol |
|-------|-------|-----|
| `expo` | ~54.0.33 | SDK çekirdeği |
| `expo-router` | ~6.0.23 | Dosya tabanlı navigasyon |
| `expo-dev-client` | ~6.0.20 | Geliştirme derlemesi (custom dev client) |
| `expo-constants` | ~18.0.13 | Uygulama sabitleri |
| `expo-font` | ~14.0.11 | Font yükleme |
| `expo-image` | ~3.0.11 | Optimize görsel |
| `expo-image-picker` | ~17.0.10 | Galeri / kamera seçimi |
| `expo-splash-screen` | ~31.0.13 | Açılış ekranı |
| `expo-build-properties` | ~1.0.10 | Native derleme ayarları (ör. Android cleartext) |
| `expo-linking`, `expo-web-browser`, `expo-haptics`, `expo-blur`, `expo-status-bar`, `expo-system-ui`, `expo-symbols` | SDK 54 uyumlu | Yardımcı Expo modülleri |
| `@expo/vector-icons` | ^15.0.3 | İkon seti |
| `@expo/ui` | 0.2.0-beta.9 | Expo UI bileşenleri (beta) |

### Navigasyon

| Paket | Sürüm | Rol |
|-------|-------|-----|
| `@react-navigation/native` | ^7.1.8 | Navigasyon çekirdeği |
| `@react-navigation/drawer` | ^7.9.8 | Yan menü (drawer) |
| `@react-navigation/bottom-tabs` | ^7.4.0 | Alt sekme desteği |
| `@react-navigation/elements` | ^2.6.3 | Ortak navigasyon bileşenleri |
| `react-native-screens` | ~4.16.0 | Native ekran yönetimi |
| `react-native-safe-area-context` | ~5.6.0 | Çentik / güvenli alan |
| `react-native-gesture-handler` | ~2.28.0 | Dokunma jestleri |
| `react-native-reanimated` | ~4.1.1 | Animasyonlar |
| `react-native-worklets` | 0.5.1 | Reanimated worklet desteği |

### Veri, tarih ve geri bildirim

| Paket | Sürüm | Rol |
|-------|-------|-----|
| `@react-native-async-storage/async-storage` | 2.2.0 | JWT ve oturum kalıcılığı |
| `date-fns` | ^4.1.0 | Tarih biçimlendirme |
| `@react-native-community/datetimepicker` | 8.4.4 | Tarih / saat seçici |
| `react-native-toast-message` | ^2.3.3 | Başarı / hata bildirimleri |
| `react-native-svg` | 15.12.1 | SVG çizim |

### Geliştirme bağımlılıkları (`devDependencies`)

| Paket | Sürüm | Rol |
|-------|-------|-----|
| `typescript` | ~5.9.2 | Tip denetimi |
| `@types/react` | ~19.1.0 | React tip tanımları |
| `eslint` | ^9.25.0 | Kod kalitesi |
| `eslint-config-expo` | ~10.0.0 | Expo ESLint kuralları |

### npm script’leri

| Komut | Açıklama |
|-------|----------|
| `npm run start` | Metro bundler’ı başlatır (`expo start`) |
| `npm run android` | Android’de yerel derleme ve çalıştırma (`expo run:android`) |
| `npm run ios` | iOS’ta yerel derleme ve çalıştırma (`expo run:ios`) |
| `npm run web` | Web hedefinde geliştirme sunucusu |
| `npm run lint` | ESLint (`app`, `constants`, `hooks`, `providers`) |

---

## Projeyi Çalıştırma

### 1. Geliştirme sunucusu

```bash
npm install          # henüz yapılmadıysa
npm run start        # veya: npx expo start
```

Metro açıldıktan sonra:

- **`a`** — Android emülatör / cihaz
- **`i`** — iOS simülatör (macOS)
- **`w`** — web tarayıcı
- QR kod — fiziksel cihazda **development build** ile tarama

### 2. Development build (önerilen)

Native modüller (`datetimepicker`, `reanimated`, `dev-client` vb.) nedeniyle **Expo Go yerine** önce bir development build alınmalıdır.

**Yerel derleme (Android Studio / Xcode kuruluysa):**

```bash
npm run android      # android/ klasörünü oluşturur ve APK derler
npm run ios          # ios/ klasörünü oluşturur ve simülatörde açar
```

`android/` ve `ios/` klasörleri `.gitignore` içindedir; `expo run:*` komutları gerektiğinde `prebuild` ile üretir.

**EAS ile development build (bulut):**

```bash
eas build --profile development --platform android
# veya
eas build --profile development --platform ios
```

Derleme tamamlanınca cihaza yükleyin; ardından `npm run start` ile Metro’ya bağlanın.

### 3. Web (sınırlı)

```bash
npm run web
```

Ana hedef mobil; web yalnızca hızlı UI kontrolü içindir.

### 4. Lint

```bash
npm run lint
```

---

## EAS Build

Bulut üzerinde imzalı APK / AAB / IPA almak için [EAS Build](https://docs.expo.dev/build/introduction/) kullanılır. Yapılandırma `eas.json` dosyasındadır.

### Ön koşullar

1. [Expo](https://expo.dev) hesabı
2. Global veya proje içi EAS CLI: `npm install -g eas-cli`
3. Oturum: `eas login`
4. Proje zaten `app.json` içindeki `projectId` ile EAS’a bağlı

### Derleme profilleri (`eas.json`)

| Profil | Amaç | Dağıtım |
|--------|------|---------|
| **development** | `expo-dev-client` içeren geliştirme APK/IPA | `internal` |
| **preview** | Test / QA için üretime yakın derleme | `internal` |
| **production** | Mağaza veya canlı dağıtım | Mağaza; `autoIncrement: true` ile sürüm artışı |

### Yaygın komutlar

```bash
# Android — geliştirme (dev client)
eas build --profile development --platform android

# Android — önizleme / test APK veya AAB
eas build --profile preview --platform android

# Android — üretim (Play Store için genelde AAB)
eas build --profile production --platform android

# iOS — aynı profiller
eas build --profile preview --platform ios
eas build --profile production --platform ios

# Her iki platform aynı anda
eas build --profile production --platform all
```

### Derleme sonrası

- Derleme durumu: [expo.dev](https://expo.dev) → proje → **Builds**
- CLI ile indirme: `eas build:list` veya tamamlanan build sayfasındaki bağlantı
- Dahili dağıtım: `eas build` çıktısındaki QR / indirme linki ile test cihazlarına yükleme

### Mağazaya gönderim (isteğe bağlı)

```bash
eas submit --platform android --profile production
eas submit --platform ios --profile production
```

İlk üretim derlemesinde EAS, Android keystore ve iOS sertifikalarını oluşturmayı veya mevcut olanları yüklemeyi sorar; adımları CLI sihirbazı yönlendirir.

### Uygulama kimlikleri (`app.json`)

| Platform | Alan | Değer |
|----------|------|-------|
| Android | `android.package` | `turksoy.medikal.mobile` |
| iOS | `ios.bundleIdentifier` | `com.turksoymedikal.app` |
| Uygulama adı | `name` | Türksoy Medikal |
| Slug | `slug` | `turksoy-medikal-mobile` |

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

- **`package.json`** / **`package-lock.json`**: Bağımlılık sürümleri ve npm script’leri (yukarıdaki [Bağımlılıklar](#bağımlılıklar-ve-kütüphaneler) bölümüne bakın).
- **`app.json`**: Expo uygulama adı, paket kimlikleri, ikonlar, splash, `expo-router`, `typedRoutes`, EAS `projectId` vb.
- **`eas.json`**: `development`, `preview`, `production` derleme profilleri ([EAS Build](#eas-build) bölümüne bakın).
- **`tsconfig.json`**: TypeScript; `@/*` path alias’ı proje köküne işaret eder.

---

## Katkı ve Kod Stili

- TypeScript sıkı tiplendirme ve `eslint-config-expo` ile uyumluluk hedeflenir.
- Büyük özelliklerde yeni liste ekranı eklerken mevcut “kart + FAB + filtre levhası + form levhası” örüğünü (**ör. Tatil veya Operasyon**) kopyalayarak uyumlu tutmak okunabilirlik sağlar.

---

## Özet

**Medical Mobil**, Expo Router ile `(auth)` / `(drawer)` ayrımı yapan, merkezi **`AuthProvider`** ve **`utils/api`** katmanı üzerinden Türksoy medikal backend’ine bağlanan bir iş uygulamasıdır. **`hooks`** tema ve yeniden kullanılabilir küçük davranışlar içerir; **`components`** ise modüler ekran parçaları ve veri mantığıyla geniş bir domain yelpazesini kapsar. Bu README, yapının neden böyle kurulduğunu ve yeni özellik eklerken nereye dokunulacağını hatırlatır.
