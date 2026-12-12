import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { PosSetupPreview } from "@/components/payment-demo";
import { SaticiSubpage } from "@/components/satici-subpage";

export const Route = createFileRoute("/satici/pos-kurulum")({
  ssr: false,
  validateSearch: z.object({ satici: z.string().max(80).optional() }),
  head: () => ({ meta: [{ title: "Telefonunu POS'a çevir | Tabla" }, { name: "robots", content: "noindex" }] }),
  component: PosSetupPage,
});

function PosSetupPage() {
  const { satici } = Route.useSearch();
  const navigate = useNavigate();
  return (
    <SaticiSubpage title="Telefonunu POS'a çevir">
      <PosSetupPreview onTryDemo={() => void navigate({ to: "/satici/odeme-demo", search: satici ? { satici } : {} })} />
    </SaticiSubpage>
  );
}
