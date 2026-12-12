// /satici alt sayfaları: sol üstte geri butonu, ortada başlık; içerik dar ve büyük yazılı.
import type { ReactNode } from "react";
import { useMemo } from "react";
import { useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useMyVendor, useVendorDocs, useVendorProducts } from "@/hooks/use-tabla";
import { unitPriceOf } from "@/lib/tabla-data";

export function SaticiSubpage({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  function back() {
    if (typeof window !== "undefined" && window.history.length > 1) router.history.back();
    else void router.navigate({ to: "/vendor-dashboard" });
  }
  return (
    <div className="min-h-screen">
      <header className="relative z-40 border-b border-border/70 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-[64px] max-w-xl items-center gap-3 px-4">
          <button type="button" className="button-ghost !min-h-10 !px-3" onClick={back} aria-label="Geri"><ArrowLeft className="h-5 w-5" /> Geri</button>
          <h1 className="min-w-0 flex-1 font-display text-base font-semibold leading-tight tracking-tight sm:text-center sm:text-lg">{title}</h1>
          <span className="hidden w-[76px] sm:block" aria-hidden />
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-6">{children}</main>
    </div>
  );
}

/** Demo için satıcı: ?satici=<id> (ör. örnek verideki kartKabul satıcıları) ya da giriş yapan satıcının kendisi. */
export function useDemoVendor(vendorId: string | undefined) {
  const { user } = useAuth();
  const all = useVendorDocs();
  const mine = useMyVendor(vendorId ? undefined : user?.id);
  const vendor = vendorId ? all?.find((v) => v.id === vendorId) ?? null : mine ?? null;
  const products = useVendorProducts(vendor?.id ?? null);
  return useMemo(() => ({ vendor, unitPrice: unitPriceOf(vendor, products) }), [vendor, products]);
}
