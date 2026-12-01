/**
 * Rodapé: nome e endereço, sem telefone. O espaço extra para a barra fixa do celular
 * vem da própria barra (MobileBookingBar), só quando ela está na tela.
 */
export function SiteFooter({
  businessName,
  addressLine,
}: {
  businessName: string;
  addressLine: string | null;
}) {
  // Endereço curto: sem o CEP no fim.
  const shortAddress = addressLine?.replace(/,\s*\d{5}-?\d{3}\s*$/, "");

  return (
    <footer className="border-site-line mt-10 border-t lg:mt-0">
      <div className="text-site-muted mx-auto flex w-full max-w-[1240px] flex-col gap-1 px-5 pt-6 pb-8 text-[13px] lg:flex-row lg:flex-wrap lg:justify-between lg:gap-4 lg:px-10 lg:pt-8 lg:pb-11 lg:text-[14px]">
        <span className="font-display text-site-ink text-[18px] lg:text-[20px]">
          {businessName}
        </span>
        <span>{[shortAddress, "Reservas pelo WhatsApp"].filter(Boolean).join(" · ")}</span>
      </div>
    </footer>
  );
}
