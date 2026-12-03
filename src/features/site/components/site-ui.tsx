import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Peças visuais da página pública. A página tem paleta própria (site-*), sempre clara,
 * e não usa o design system do app (components/ui), que segue o tema escuro.
 */

/** Largura máxima e respiro lateral das seções. */
export function SiteContainer({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-[1240px] px-5 lg:px-10", className)}>{children}</div>
  );
}

/** Rótulo pequeno em caixa alta acima dos títulos ("OS BANGALÔS"). */
export function Eyebrow({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "text-site-clay-ink text-[12px] font-semibold tracking-[0.16em] uppercase lg:text-[13px]",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Título de seção em Fraunces 400 (36 px no celular, 52 px no desktop). */
export function SectionTitle({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <h2
      id={id}
      className={cn(
        "font-display m-0 text-[36px] leading-[1.05] font-normal lg:text-[52px]",
        className,
      )}
    >
      {children}
    </h2>
  );
}

/** Ícone do WhatsApp (balão), o mesmo traço da prévia aprovada. */
export function WhatsappIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
    >
      <path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z" />
    </svg>
  );
}

/** Classes dos botões-pílula da página. */
export const pill = {
  // Ao passar o mouse, sobe 2 px e ganha sombra; ao tocar, afunda de leve.
  base: "inline-flex min-h-11 items-center justify-center gap-2.5 rounded-full px-6 font-semibold no-underline transition-[color,background-color,border-color,box-shadow,transform,filter] duration-200 ease-(--ease-out-soft) hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] focus-visible:outline-site-sea",
  clay: "bg-site-clay text-site-paper hover:bg-site-clay-ink hover:shadow-[0_10px_24px_rgb(192_100_58/0.3)]",
  ink: "bg-site-ink text-site-sand hover:bg-site-night hover:shadow-[0_10px_24px_rgb(30_42_46/0.25)]",
  outline:
    "border border-site-ink text-site-ink hover:bg-site-paper hover:shadow-[0_8px_20px_rgb(30_42_46/0.1)]",
  paper: "bg-site-paper text-site-ink hover:bg-white hover:shadow-[0_8px_20px_rgb(30_42_46/0.12)]",
  whatsapp:
    "bg-whatsapp text-white hover:brightness-90 hover:shadow-[0_10px_24px_rgb(23_122_66/0.3)]",
};

/** Atributos dos links que abrem fora da página (WhatsApp e Maps). */
export const external = { target: "_blank", rel: "noopener noreferrer" } as const;
