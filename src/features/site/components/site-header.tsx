import { cn } from "@/lib/cn";

import { SiteMenu } from "./site-menu";
import { pill } from "./site-ui";

export interface SiteNavLink {
  href: string;
  label: string;
}

const LINKS: SiteNavLink[] = [
  { href: "#bangalos", label: "Bangalôs" },
  { href: "#reservar", label: "Disponibilidade" },
  { href: "#comodidades", label: "Comodidades" },
  { href: "#perguntas", label: "Perguntas" },
  { href: "#local", label: "Localização" },
];

/** Links do menu. Seção que não está na página (sem conteúdo) não ganha link. */
export function navLinks(sections: { amenities: boolean; faqs: boolean }): SiteNavLink[] {
  return LINKS.filter(
    (link) =>
      (link.href !== "#comodidades" || sections.amenities) &&
      (link.href !== "#perguntas" || sections.faqs),
  );
}

export function SiteHeader({
  businessName,
  links = LINKS,
}: {
  businessName: string;
  links?: SiteNavLink[];
}) {
  return (
    // Fica preso no alto ao rolar (fundo areia quase opaco) e ganha sombra depois de 48 px.
    <header className="site-header-shadow bg-site-sand/95 sticky top-0 z-30 border-b border-transparent backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-[1240px] items-center justify-between gap-6 px-5 py-3 lg:px-10 lg:py-4">
        <a href="#topo" className="text-site-ink flex flex-col no-underline">
          <span className="font-display text-[21px] leading-[1.1] font-semibold lg:text-[24px]">
            {businessName}
          </span>
          <span className="text-site-muted text-[11px] tracking-[0.14em] uppercase lg:text-[12px]">
            Guaratiba · Prado · Bahia
          </span>
        </a>
        <nav
          aria-label="Seções da página"
          className="hidden items-center gap-7 text-[15px] lg:flex"
        >
          {links.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-site-ink hover:text-site-sea no-underline underline-offset-[6px] transition-colors duration-200 hover:underline hover:decoration-1"
            >
              {link.label}
            </a>
          ))}
          <a href="#reservar" className={cn(pill.base, pill.ink, "h-[46px] px-[22px]")}>
            Reservar
          </a>
        </nav>
        <SiteMenu links={links} />
      </div>
    </header>
  );
}
