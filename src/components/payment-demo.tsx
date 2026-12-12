// "Kart geçer" ödeme ÖNİZLEMESİ (mock). Gerçek ödeme yok: kart/IBAN gibi hiçbir ödeme bilgisi alanı yok,
// hiçbir sağlayıcıya, bankaya ya da NFC API'sine istek atılmaz, Firestore'a ödeme verisi yazılmaz.
// Amaç: ileride partner banka SoftPOS entegrasyonuyla satıcının telefonunun nasıl temassız POS'a döneceğini göstermek.
import { useState } from "react";
import { CircleCheck, Minus, Plus } from "lucide-react";

export function PreviewBanner() {
  return (
    <div role="note" className="rounded-xl bg-sun/25 px-4 py-2.5 text-center text-xs font-semibold text-sun-foreground">
      Tasarım önizlemesi · Bu ekran ödeme almaz
    </div>
  );
}

const formatTl = (value: number) => `${new Intl.NumberFormat("tr-TR").format(value)} TL`;

/** Telefonun üst kısmı ve temassız ödeme dalgaları (hareket azaltma tercihinde sabit). */
export function ContactlessArt() {
  return (
    <svg viewBox="0 0 220 170" className="mx-auto h-44 w-auto text-foreground" role="img" aria-label="Telefonun üst kısmı ve temassız ödeme dalgaları">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="5">
        <path className="nfc-wave nfc-wave-1 text-primary" stroke="currentColor" d="M128 52a28 28 0 0 1 0 40" />
        <path className="nfc-wave nfc-wave-2 text-primary" stroke="currentColor" d="M146 38a48 48 0 0 1 0 68" />
        <path className="nfc-wave nfc-wave-3 text-primary" stroke="currentColor" d="M164 24a68 68 0 0 1 0 96" />
      </g>
      <rect x="30" y="18" width="82" height="170" rx="16" fill="var(--color-card)" stroke="currentColor" strokeWidth="5" />
      <rect x="58" y="30" width="26" height="6" rx="3" fill="currentColor" />
      <rect x="44" y="50" width="54" height="40" rx="8" fill="var(--color-secondary)" />
      <path d="M62 70l7 7 13-14" fill="none" stroke="var(--color-primary)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PaymentDemo({ unitPrice, vendorName, onClose }: { unitPrice: number; vendorName?: string | null; onClose: () => void }) {
  const [step, setStep] = useState<"amount" | "tap" | "done">("amount");
  const [quantity, setQuantity] = useState(1);
  const unit = Math.max(1, Math.round(unitPrice));
  const total = unit * quantity;

  return (
    <div className="grid gap-5">
      <PreviewBanner />
      {step === "amount" && (
        <section className="panel p-6 text-center md:p-8" aria-labelledby="tutar">
          <p className="eyebrow text-muted-foreground">{vendorName ? `${vendorName} · ` : ""}Tutar</p>
          <p id="tutar" className="mt-4 font-display text-7xl font-bold tracking-tight" data-testid="tutar">{formatTl(total)}</p>
          <p className="mt-2 text-sm text-muted-foreground">{formatTl(unit)} × {quantity} adet</p>
          <div className="mt-6 flex items-center justify-center gap-4">
            <button type="button" className="button-secondary !h-14 !w-14 !p-0" aria-label="Bir adet azalt" disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))}><Minus className="h-6 w-6" /></button>
            <span className="w-12 font-display text-3xl font-semibold tabular-nums" aria-live="polite">{quantity}</span>
            <button type="button" className="button-secondary !h-14 !w-14 !p-0" aria-label="Bir adet artır" disabled={quantity >= 99} onClick={() => setQuantity((q) => Math.min(99, q + 1))}><Plus className="h-6 w-6" /></button>
          </div>
          <button type="button" className="button-primary mt-8 w-full !min-h-14 text-base" onClick={() => setStep("tap")}>Devam</button>
        </section>
      )}
      {step === "tap" && (
        <section className="panel p-6 text-center md:p-8" aria-labelledby="yaklastir">
          <ContactlessArt />
          <h2 id="yaklastir" className="mt-6 font-display text-3xl font-semibold tracking-tight">Kartı veya telefonu yaklaştır</h2>
          <p className="mt-2 text-sm text-muted-foreground">{formatTl(total)}</p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <button type="button" className="button-ghost !min-h-10" onClick={() => setStep("amount")}>Geri</button>
            <button type="button" className="button-secondary !min-h-10 !px-4 text-xs" onClick={() => setStep("done")}>Ödemeyi simüle et</button>
          </div>
        </section>
      )}
      {step === "done" && (
        <section className="panel p-6 text-center md:p-8" aria-labelledby="sonuc">
          <CircleCheck className="mx-auto h-24 w-24 text-success" aria-hidden />
          <span className="badge mt-5">Demo</span>
          <h2 id="sonuc" className="mt-4 font-display text-3xl font-semibold tracking-tight">Demo: {formatTl(total)} ödeme alındı</h2>
          <p className="mt-2 text-sm text-muted-foreground">Gerçek bir işlem yapılmadı.</p>
          <button type="button" className="button-primary mt-8 w-full !min-h-12" onClick={onClose}>Kapat</button>
        </section>
      )}
    </div>
  );
}

const SETUP_STEPS = [
  { title: "Partner bankanın uygulamasını kur", text: "Banka, telefonunu temassız ödeme alabilen bir POS'a çevirir.", art: true },
  { title: "Üye işyeri başvurunu onayla", text: "TABLA'daki satıcı bilgilerin başvuruya hazır gelir.", art: false },
  { title: "Hazırsın", text: "Müşteri kartını veya telefonunu yaklaştırır, ödeme hesabına geçer.", art: false },
];

function PhoneIcon() {
  return (
    <svg viewBox="0 0 80 120" className="mx-auto h-28 w-auto text-foreground" role="img" aria-label="Telefon">
      <rect x="10" y="4" width="60" height="112" rx="12" fill="var(--color-card)" stroke="currentColor" strokeWidth="5" />
      <rect x="30" y="14" width="20" height="5" rx="2.5" fill="currentColor" />
      <rect x="22" y="34" width="36" height="28" rx="6" fill="var(--color-secondary)" />
      <path d="M32 48h16M40 40v16" stroke="var(--color-primary)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="40" cy="100" r="5" fill="currentColor" />
    </svg>
  );
}

export function PosSetupPreview({ onTryDemo }: { onTryDemo: () => void }) {
  const [index, setIndex] = useState(0);
  const step = SETUP_STEPS[index]!;
  const last = index === SETUP_STEPS.length - 1;
  return (
    <div className="grid gap-5">
      <PreviewBanner />
      <section className="panel p-6 text-center md:p-10" aria-labelledby="kurulum-adim">
        <p className="eyebrow text-muted-foreground">Adım {index + 1} / {SETUP_STEPS.length}</p>
        <div className="mt-6 grid min-h-28 place-items-center">
          {step.art ? <PhoneIcon /> : last ? <CircleCheck className="h-24 w-24 text-success" aria-hidden /> : <span className="grid h-24 w-24 place-items-center rounded-full bg-secondary font-display text-4xl font-bold">{index + 1}</span>}
        </div>
        <h2 id="kurulum-adim" className="mt-6 font-display text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{step.title}</h2>
        <p className="mx-auto mt-3 max-w-sm text-lg leading-7 text-muted-foreground">{step.text}</p>
        {last && <button type="button" className="button-primary mt-8 w-full !min-h-12" onClick={onTryDemo}>Ödeme almayı dene (demo)</button>}
        <div className="mt-6 flex items-center justify-between gap-3">
          <button type="button" className="button-ghost" disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>Geri</button>
          <button type="button" className="button-secondary" disabled={last} onClick={() => setIndex((i) => Math.min(SETUP_STEPS.length - 1, i + 1))}>İleri</button>
        </div>
      </section>
    </div>
  );
}
