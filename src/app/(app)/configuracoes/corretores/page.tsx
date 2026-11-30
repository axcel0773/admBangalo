import { Plus } from "lucide-react";
import type { Metadata } from "next";

import { routes } from "@/components/layout/navigation";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { BrokerList, countReservationsByBroker, listBrokers } from "@/features/commissions";

export const metadata: Metadata = { title: "Corretores" };

export default async function BrokersPage() {
  const [brokers, counts] = await Promise.all([listBrokers(), countReservationsByBroker()]);

  return (
    <>
      <PageHeader
        title="Corretores"
        description="Nome e WhatsApp de quem traz hóspedes. Na reserva, o telefone aparece sozinho."
        back={{ href: routes.settings, label: "Configurações" }}
        actions={
          brokers.length > 0 ? (
            <ButtonLink href={routes.newBroker} size="sm">
              <Plus aria-hidden="true" />
              Novo corretor
            </ButtonLink>
          ) : null
        }
      />
      <PageBody className="max-w-3xl">
        <BrokerList brokers={brokers} counts={counts} />
      </PageBody>
    </>
  );
}
