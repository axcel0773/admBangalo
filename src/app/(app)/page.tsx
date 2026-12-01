import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { routes } from "@/components/layout/navigation";
import { PageBody } from "@/components/layout/page-header";
import { requireOwner } from "@/features/auth/session";
import {
  ChaletList,
  DashboardHeader,
  getDashboard,
  ReceivablesCard,
  Shortcuts,
  SummaryCards,
  TodayActions,
  TodayAgenda,
  UpcomingArrivals,
} from "@/features/dashboard";
import { greetingFor } from "@/lib/dates";

export const metadata: Metadata = { title: "Painel" };

/** A página só compõe: dados vêm do service, desenho vem dos componentes da feature. */
export default async function DashboardPage() {
  const [owner, dashboard] = await Promise.all([requireOwner(), getDashboard()]);

  return (
    <>
      <DashboardHeader
        greeting={greetingFor()}
        ownerName={owner.fullName}
        avatarUrl={owner.avatarUrl}
        today={dashboard.today}
        agenda={dashboard.agenda}
      />

      {/* No celular os cartões sobem sobre a faixa verde do cabeçalho. */}
      <PageBody className="relative -mt-7 md:mt-0">
        {/* Leva à tela de busca, que já abre com o teclado e completa a palavra enquanto se digita. */}
        <Link
          href={routes.search}
          className="flex h-12 items-center gap-3 rounded-control border border-line-strong bg-surface px-4 text-base text-ink-muted/80"
        >
          <Search aria-hidden="true" className="size-[18px] shrink-0 text-ink-muted" />
          Buscar página, hóspede ou reserva
        </Link>
        <SummaryCards summary={dashboard.summary} />
        {/*
          Celular: uma coluna, na ordem dos "order-*". Computador largo (xl): à esquerda o que
          acontece (hoje e chegadas), à direita o que pede ação (atenção e cobranças).
        */}
        <div className="contents xl:grid xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:items-start xl:gap-7">
          <div className="contents xl:flex xl:flex-col xl:gap-7">
            <div className="order-2 empty:hidden xl:order-none">
              <TodayAgenda events={dashboard.agenda} />
            </div>
            <div className="order-5 xl:order-none">
              <UpcomingArrivals arrivals={dashboard.upcoming} />
            </div>
          </div>
          <div className="contents xl:flex xl:flex-col xl:gap-7">
            <div className="order-1 empty:hidden xl:order-none">
              <TodayActions actions={dashboard.actions} />
            </div>
            <div className="order-4 xl:order-none">
              <ReceivablesCard receivables={dashboard.receivables} totalCount={dashboard.summary.receivableCount} />
            </div>
          </div>
        </div>
        <div className="order-3 xl:order-none">
          <ChaletList chalets={dashboard.chalets} />
        </div>
        <div className="order-6 xl:order-none">
          <Shortcuts chaletCount={dashboard.chalets.length} guestCount={dashboard.guestCount} />
        </div>
      </PageBody>
    </>
  );
}
