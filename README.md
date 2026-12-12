# Istanbul Street Vendor Atlas

/skill:migrate-external-project Source: code archive. Migrate the attached project into Lovable.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://istanbul-street-vendor-atlas.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0234be30-6322-4d38-a900-dab902a20d68).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Veritabanı: Firebase (Firestore)

Uygulama verisi Firestore'da durur (`buradayim-f9abe`, Tabla ile aynı veritabanı). Giriş Firebase Auth ile yapılır.

- **Ayarlar:** `.env` içindeki `VITE_FIREBASE_*` değerleri (web yapılandırması, gizli değildir). Belediye PIN'i de `.env` içindeki `VITE_BELEDIYE_PIN` ile okunur (istemci tarafında; bkz. bilinen sınır).
- **Firebase Console'da açık olmalı:** Authentication → Sign-in method → *Anonymous*, *Email/Password*, *Google*; Authentication → Settings → Authorized domains'e yayın adresi (ör. `istanbul-street-vendor-atlas.lovable.app`).
- **Güvenlik kuralları:** `firestore.rules`. Değişince yükleyin: `npx firebase deploy --only firestore:rules`.
- **Mock satıcılar:** repodaki 10 demo satıcı, ürünleri ve değerlendirmeleriyle `saticilar/demo-01 … demo-10` olarak durur; eksikse uygulama ilk açılışta bir kez yazar. Belediyenin "Örnek veriyi sil" butonu bunlara dokunmaz.
- **Emülatör testi (isteğe bağlı):**
  ```sh
  npx firebase emulators:start --only firestore,auth --project demo-atlas
  RUN_FIRESTORE_EMULATOR_TESTS=1 VITE_FIREBASE_PROJECT_ID=demo-atlas npx vitest run src/test/firestore-flow.test.ts
  ```

## Belediye paneli (`/belediye`)

Satıcı izinlerini onaylar ve talebi/arzı canlı izler (Firestore `onSnapshot`; süreye bağlı sayılar her 60 sn yeniden çizilir).

- **Giriş:** PIN (`VITE_BELEDIYE_PIN`); doğru PIN tarayıcı oturumu boyunca hatırlanır (`sessionStorage`).
- **Talep yoğunluğu:** son 24 saatin talepleri, her biri ~90 m yarı saydam daire. Talep konumu ~100 m'ye yuvarlanır, isim tutulmaz; satıcıların yalnızca son konumu tutulur, konum geçmişi yoktur.
- **Sayılar:** şu an açık satıcı (ürün dağılımıyla), aktif satıcı (son 7 günde en az 3 farklı gün "Buradayım": satıcı kaydında yalnızca son 7 günün gün numaraları tutulur), son 24 saatin talepleri, 7 günlük indirim duyuruları (`indirimler` koleksiyonu).
- **Talep var, satıcı yok:** (bölge, ürün) gruplarının merkezine o üründen en yakın açık satıcı 500 m'den uzaksa.
- **Onay bekleyenler → Onayla:** `izinOnay = true`, `onayZamani = şimdi`; "Belediye izinli" işareti müşteri haritasında, satıcı panelinde ve satıcı sayfasında anında görünür.
- **Örnek veri:** "Örnek veri yükle" / "Örnek veriyi sil" yalnızca `seed: true` kayıtlarla çalışır.

**Bilinen sınır:** PIN istemci tarafında kontrol edilir ve derlenmiş JavaScript'in içindedir; kurallar onay alanlarını ayrı bir güncelleme yoluna sınırlasa da teknik bilgisi olan biri bu alanı yazabilir. Hackathon kapsamında kabul edildi; gerçek sürümde belediye hesabı + custom claim (ya da sunucu tarafı onay) gerekir. Aynı şekilde bildirimler sunucu olmadan istemciden yazılır.
