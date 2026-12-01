import { FileText } from "lucide-react";

import { paths, routes } from "@/components/layout/navigation";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconTile } from "@/components/ui/icon-tile";
import { ChaletTag, DataTable, RowLink, rowClass, Td, Th } from "@/components/ui/data-table";
import { ListCard, ListRow } from "@/components/ui/list-row";
import { daysBetween, formatShortDate, formatStayRange, todayIso } from "@/lib/dates";
import { formatCurrency, pluralize } from "@/lib/format";

import type { QuoteListItem } from "../services";
import { QuoteStatusBadge } from "./quote-status-badge";

interface QuoteListProps {
  quotes: QuoteListItem[];
  filtered?: boolean;
  /** Cor de cada bangalô, pelo id (tabela do computador). */
  chaletColors?: Record<string, string>;
}

/** "vence amanhã", "venceu há 3 dias"… (só para orçamentos em aberto). */
function validityLabel(validUntil: string, today: string): string {
  const days = daysBetween(today, validUntil);
  if (days === 0) return "vence hoje";
  if (days === 1) return "vence amanhã";
  if (days > 1) return `vence em ${pluralize(days, "dia", "dias")}`;
  return `venceu há ${pluralize(-days, "dia", "dias")}`;
}

export function QuoteList({ quotes, filtered = false, chaletColors = {} }: QuoteListProps) {
  if (quotes.length === 0) {
    return filtered ? (
      <p className="py-8 text-center text-sm text-ink-muted">Nenhum orçamento nesta situação.</p>
    ) : (
      <EmptyState
        icon={<FileText />}
        title="Nenhum orçamento ainda"
        description="Simule uma hospedagem e envie o orçamento em PDF para o hóspede."
        action={<ButtonLink href={routes.newQuote}>Novo orçamento</ButtonLink>}
      />
    );
  }

  const today = todayIso();
  return (
    <>
    <ListCard className="lg:hidden">
      {quotes.map((quote) => {
        return (
          <ListRow
            key={quote.id}
            href={paths.quote(quote.id)}
            leading={<IconTile tone="neutral"><FileText /></IconTile>}
            title={quote.guest_name}
            subtitle={`${quote.chaletName} · ${formatShortDate(quote.check_in)} a ${formatShortDate(quote.check_out)}`}
            trailing={
              <div className="flex flex-col items-end gap-1">
                <span className="text-sm font-semibold">{formatCurrency(quote.total)}</span>
                <QuoteStatusBadge quote={quote} today={today} />
                {quote.datesTaken ? <Badge tone="warning">Datas ocupadas</Badge> : null}
              </div>
            }
          />
        );
      })}
    </ListCard>

    {/* Computador: tabela larga. */}
    <DataTable label="Orçamentos" className="hidden lg:block">
      <thead>
        <tr>
          <Th>Hóspede</Th>
          <Th>Bangalô</Th>
          <Th>Datas</Th>
          <Th numeric>Noites</Th>
          <Th numeric>Valor</Th>
          <Th>Situação</Th>
          <Th>Validade</Th>
        </tr>
      </thead>
      <tbody>
        {quotes.map((quote) => {
          const open = quote.status === "draft" || quote.status === "sent";
          return (
            <tr key={quote.id} className={rowClass}>
              <Td>
                <span className="flex items-center gap-3">
                  <IconTile tone="neutral" className="size-8 [&_svg]:size-4">
                    <FileText />
                  </IconTile>
                  <RowLink href={paths.quote(quote.id)}>
                    <span className="font-semibold whitespace-nowrap">{quote.guest_name}</span>
                  </RowLink>
                </span>
              </Td>
              <Td>
                <ChaletTag name={quote.chaletName} color={chaletColors[quote.chalet_id]} />
              </Td>
              <Td className="whitespace-nowrap">{formatStayRange(quote.check_in, quote.check_out)}</Td>
              <Td numeric>{daysBetween(quote.check_in, quote.check_out)}</Td>
              <Td numeric className="font-semibold whitespace-nowrap">
                {formatCurrency(quote.total)}
              </Td>
              <Td>
                <span className="flex flex-wrap items-center gap-1.5">
                  <QuoteStatusBadge quote={quote} today={today} />
                  {quote.datesTaken ? <Badge tone="warning">Datas ocupadas</Badge> : null}
                </span>
              </Td>
              <Td className="whitespace-nowrap text-ink-muted">
                {open ? validityLabel(quote.valid_until, today) : formatShortDate(quote.valid_until)}
              </Td>
            </tr>
          );
        })}
      </tbody>
    </DataTable>
    </>
  );
}
