import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Mail, Store } from "lucide-react";
import { toast } from "sonner";
import { FirebaseError } from "firebase/app";
import { GoogleAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { Logo } from "@/components/app-header";
import { firebaseAuth } from "@/lib/firebase";
import { ensureProfile } from "@/lib/tabla-data";
import { useAuth } from "@/hooks/use-auth";
import { heroImage } from "@/lib/tabla-assets";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Giriş yap veya hesap oluştur | Tabla" },
    { name: "description", content: "Favori satıcılarını takip etmek, talep oluşturmak veya kendi tablanı yönetmek için Tabla hesabına giriş yap." },
    { property: "og:title", content: "Tabla hesabına giriş yap" },
    { property: "og:description", content: "Sokak lezzetlerini takip et veya kendi tablanı haritaya taşı." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AuthPage,
});

function GoogleMark() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;
}

function authMessage(error: unknown, fallback: string) {
  const code = error instanceof FirebaseError ? error.code : "";
  if (code === "auth/operation-not-allowed" || code === "auth/configuration-not-found") return "Bu giriş yöntemi henüz açık değil.";
  if (code === "auth/email-already-in-use") return "Bu e-posta ile zaten bir hesap var.";
  if (code === "auth/weak-password") return "Şifre en az 6 karakter olmalı.";
  if (code === "auth/unauthorized-domain") return "Bu adres Firebase'de yetkili alan olarak tanımlı değil.";
  return fallback;
}

function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  async function googleSignIn() {
    setBusy("google");
    try {
      await signInWithPopup(firebaseAuth(), new GoogleAuthProvider());
      await ensureProfile();
      await navigate({ to: "/account" });
    } catch (error) {
      if (!(error instanceof FirebaseError && error.code === "auth/popup-closed-by-user")) toast.error(authMessage(error, "Giriş tamamlanamadı. Lütfen tekrar dene."));
    }
    setBusy(null);
  }

  async function emailSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy("email");
    try {
      if (mode === "signin") {
        await signInWithEmailAndPassword(firebaseAuth(), email, password);
      } else {
        const result = await createUserWithEmailAndPassword(firebaseAuth(), email, password);
        await updateProfile(result.user, { displayName: displayName.trim() });
        await ensureProfile(displayName.trim());
      }
      await navigate({ to: "/account" });
    } catch (error) {
      toast.error(authMessage(error, mode === "signin" ? "E-posta veya şifre hatalı." : "Hesap oluşturulamadı. Bilgilerini kontrol et."));
    }
    setBusy(null);
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="flex flex-col px-5 py-6 md:px-12 lg:px-16">
        <div className="flex items-center justify-between"><Logo /><Link to="/" className="button-ghost"><ArrowLeft className="h-4 w-4" /> Haritaya dön</Link></div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          {user ? (
            <div className="panel p-8 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-secondary"><Store /></span><h1 className="mt-5 font-display text-3xl font-semibold">Zaten giriş yaptın.</h1><p className="mt-2 text-muted-foreground">Hesabına geçebilir veya haritaya dönebilirsin.</p><Link to="/account" className="button-primary mt-6 w-full">Hesabıma git</Link></div>
          ) : <>
            <p className="eyebrow text-primary">Tabla topluluğuna katıl</p>
            <h1 className="display-title mt-3 text-4xl md:text-5xl">{mode === "signin" ? "Tekrar hoş geldin." : "Sokak seni bekliyor."}</h1>
            <p className="mt-4 leading-6 text-muted-foreground">Favori satıcılarını takip et, ne aradığını söyle veya kendi tablanı haritaya taşı.</p>
            <div className="mt-7 grid gap-3">
              <button type="button" className="button-provider" disabled={busy !== null} onClick={() => void googleSignIn()}><GoogleMark /> Google ile devam et</button>
            </div>
            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /> veya e-posta ile <span className="h-px flex-1 bg-border" /></div>
            <form onSubmit={(event) => void emailSubmit(event)} className="grid gap-4">
              {mode === "signup" && <label><span className="field-label">Adın veya işletme adın</span><input className="field" required maxLength={60} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Örn. Ayşe" /></label>}
              <label><span className="field-label">E-posta</span><div className="relative"><Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input className="field !pl-11" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ornek@eposta.com" /></div></label>
              <label><span className="field-label">Şifre</span><input className="field" required minLength={6} type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="En az 6 karakter" /></label>
              <button className="button-primary w-full" disabled={busy !== null}>{busy === "email" ? "Lütfen bekle…" : mode === "signin" ? "Giriş yap" : "Hesap oluştur"}</button>
            </form>
            <p className="mt-6 text-center text-sm text-muted-foreground">{mode === "signin" ? "Henüz hesabın yok mu?" : "Zaten hesabın var mı?"}<button className="ml-1 font-semibold text-primary" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "Hesap oluştur" : "Giriş yap"}</button></p>
          </>}
        </div>
      </section>
      <aside className="relative hidden overflow-hidden lg:block">
        <img src={heroImage} alt="İstanbul'da geleneksel simit arabası" className="image-cover" />
        <div className="absolute inset-0 bg-foreground/15" />
        <div className="panel absolute bottom-10 left-10 right-10 p-7">
          <p className="eyebrow text-primary">Mahallenin hafızası</p>
          <blockquote className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight">“Bazen aradığın şey, köşe başındaki tanıdık bir tezgâhtır.”</blockquote>
          <p className="mt-4 text-sm text-muted-foreground">Tabla, sokak esnafıyla komşularını aynı haritada buluşturur.</p>
        </div>
      </aside>
    </div>
  );
}
