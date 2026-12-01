import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Tabela larga para o computador (as telas de lista usam ListCard no celular).
 * Cada linha é clicável pelo link da primeira coluna, que cobre a linha toda.
 */
export function DataTable({ children, className, label }: { children: ReactNode; className?: string; label: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-card bg-surface px-2 py-1 shadow-card", className)}>
      <table aria-label={label} className="w-full border-collapse text-sm">
        {children}
      </table>
    </div>
  );
}

export function Th({ children, numeric, className }: { children?: ReactNode; numeric?: boolean; className?: string }) {
  return (
    <th
      scope="col"
      className={cn(
        "border-b border-line px-4 py-3 text-[11px] font-bold tracking-wide whitespace-nowrap text-ink-muted uppercase",
        numeric ? "text-right" : "text-left",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, numeric, className }: { children?: ReactNode; numeric?: boolean; className?: string }) {
  return (
    <td className={cn("border-b border-line px-4 py-3 align-middle tabular-nums", numeric ? "text-right" : "text-left", className)}>
      {children}
    </td>
  );
}

/** Linha clicável: o link fica na primeira célula e se estende por cima da linha toda. */
export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-ink after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
      {children}
    </Link>
  );
}

export const rowClass =
  "relative transition-colors hover:bg-subtle focus-within:bg-subtle [&:last-child>td]:border-b-0";

/** Bolinha com a cor do bangalô + nome curto ("Asahi 03"). */
export function ChaletTag({ name, color }: { name: string; color?: string | null }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: color ?? "var(--color-primary)" }} />
      {name.replace(/^Bangalô\s+/i, "")}
    </span>
  );
}
