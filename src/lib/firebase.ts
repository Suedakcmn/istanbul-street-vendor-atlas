// Firebase istemcisi (yalnızca tarayıcıda başlatılır; SSR sırasında hiçbir bağlantı açılmaz).
import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously, type Auth, type User } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

const env = import.meta.env as Record<string, string | undefined>;
const config = {
  apiKey: env["VITE_FIREBASE_API_KEY"],
  authDomain: env["VITE_FIREBASE_AUTH_DOMAIN"],
  projectId: env["VITE_FIREBASE_PROJECT_ID"],
  storageBucket: env["VITE_FIREBASE_STORAGE_BUCKET"],
  messagingSenderId: env["VITE_FIREBASE_MESSAGING_SENDER_ID"],
  appId: env["VITE_FIREBASE_APP_ID"],
};

export const firebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

function init() {
  if (typeof window === "undefined") throw new Error("Firebase yalnızca tarayıcıda kullanılabilir.");
  if (!firebaseConfigured) throw new Error("Firebase ayarları eksik (.env içindeki VITE_FIREBASE_* değerleri).");
  if (!app) {
    app = getApps().length ? getApp() : initializeApp(config as FirebaseOptions);
    db = getFirestore(app);
    auth = getAuth(app);
    // Yerel test: VITE_FIREBASE_EMULATOR=1 ise emülatörlere bağlan.
    if (env["VITE_FIREBASE_EMULATOR"] === "1") {
      const host = window.location.hostname;
      connectFirestoreEmulator(db, host, Number(env["VITE_FIRESTORE_EMULATOR_PORT"] ?? 8080));
      connectAuthEmulator(auth, `http://${host}:${env["VITE_AUTH_EMULATOR_PORT"] ?? 9099}`, { disableWarnings: true });
    }
  }
  return { db: db!, auth: auth! };
}

export const firestore = () => init().db;
export const firebaseAuth = () => init().auth;

export async function currentUser(): Promise<User | null> {
  const a = firebaseAuth();
  await a.authStateReady();
  return a.currentUser;
}

/** Yazma için oturum gerekir; giriş yapılmamışsa cihazda kalıcı anonim oturum açılır (belediye paneli, örnek veri). */
export async function ensureSignedIn(): Promise<User> {
  const user = await currentUser();
  if (user) return user;
  const result = await signInAnonymously(firebaseAuth());
  return result.user;
}

/** Hesap gerektiren işlemler: anonim oturum yeterli değildir. */
export async function requireAccount(): Promise<User> {
  const user = await currentUser();
  if (!user || user.isAnonymous) throw new Error("Bu işlem için giriş yapmalısın.");
  return user;
}
