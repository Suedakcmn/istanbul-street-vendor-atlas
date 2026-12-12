import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PaymentDemo, PosSetupPreview } from "@/components/payment-demo";

const BANNER = "Tasarım önizlemesi · Bu ekran ödeme almaz";

afterEach(() => vi.restoreAllMocks());

describe("Kart geçer: demo ödeme akışı", () => {
  it("tutar → yaklaştır → simüle et → sonuç; ödeme alanı ve ağ isteği yok", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const onClose = vi.fn();
    const { container } = render(<PaymentDemo unitPrice={25} vendorName="Galata Simitçisi" onClose={onClose} />);

    // Tutar ekranı: satıcının fiyatı ön dolu, +/− ile adet
    expect(screen.getByText(BANNER)).toBeInTheDocument();
    expect(screen.getByTestId("tutar")).toHaveTextContent("25 TL");
    fireEvent.click(screen.getByRole("button", { name: "Bir adet artır" }));
    expect(screen.getByTestId("tutar")).toHaveTextContent("50 TL");
    expect(screen.getByText("25 TL × 2 adet")).toBeInTheDocument();
    expect(container.querySelectorAll("input, textarea, select")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Devam" }));

    // Yaklaştır ekranı
    expect(screen.getByText(BANNER)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Kartı veya telefonu yaklaştır" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /temassız ödeme dalgaları/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ödemeyi simüle et" }));

    // Sonuç: makbuz değil; yalnızca tutar, Demo etiketi ve not
    expect(screen.getByText(BANNER)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Demo: 50 TL ödeme alındı" })).toBeInTheDocument();
    expect(screen.getByText("Demo")).toBeInTheDocument();
    expect(screen.getByText("Gerçek bir işlem yapılmadı.")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/işlem no|kart no|son kullanma|cvv|iban|\*{4}/i);
    fireEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(onClose).toHaveBeenCalledOnce();

    expect(container.querySelectorAll("input, textarea, select")).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("adet 1'in altına inmez", () => {
    render(<PaymentDemo unitPrice={40} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Bir adet azalt" })).toBeDisabled();
    expect(screen.getByTestId("tutar")).toHaveTextContent("40 TL");
  });

  it("POS kurulum önizlemesi: 3 adım, ileri/geri, son adımda demo butonu", () => {
    const onTryDemo = vi.fn();
    render(<PosSetupPreview onTryDemo={onTryDemo} />);
    expect(screen.getByText(BANNER)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Partner bankanın uygulamasını kur" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Geri" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "İleri" }));
    expect(screen.getByRole("heading", { name: "Üye işyeri başvurunu onayla" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "İleri" }));
    expect(screen.getByRole("heading", { name: "Hazırsın" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ödeme almayı dene (demo)" }));
    expect(onTryDemo).toHaveBeenCalledOnce();
  });
});
