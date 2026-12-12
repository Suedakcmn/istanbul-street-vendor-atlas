import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { PaymentDemo } from "@/components/payment-demo";
import { SaticiSubpage, useDemoVendor } from "@/components/satici-subpage";

export const Route = createFileRoute("/satici/odeme-demo")({
  ssr: false,
  validateSearch: z.object({ satici: z.string().max(80).optional() }),
  head: () => ({ meta: [{ title: "Kartla ödeme al (demo) | Tabla" }, { name: "robots", content: "noindex" }] }),
  component: PaymentDemoPage,
});

function PaymentDemoPage() {
  const { satici } = Route.useSearch();
  const navigate = useNavigate();
  const { vendor, unitPrice } = useDemoVendor(satici);
  return (
    <SaticiSubpage title="Kartla ödeme al (demo)">
      <PaymentDemo
        key={vendor?.id ?? "demo"}
        unitPrice={unitPrice}
        vendorName={vendor?.ad ?? null}
        onClose={() => void (satici ? navigate({ to: "/vendor/$vendorId", params: { vendorId: satici } }) : navigate({ to: "/vendor-dashboard" }))}
      />
    </SaticiSubpage>
  );
}
