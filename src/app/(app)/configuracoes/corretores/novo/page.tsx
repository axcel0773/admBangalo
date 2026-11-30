import type { Metadata } from "next";

import { routes } from "@/components/layout/navigation";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { BrokerForm, createBroker } from "@/features/commissions";

export const metadata: Metadata = { title: "Novo corretor" };

export default function NewBrokerPage() {
  return (
    <>
      <PageHeader title="Novo corretor" back={{ href: routes.brokers, label: "Corretores" }} />
      <PageBody className="max-w-3xl">
        <BrokerForm action={createBroker} />
      </PageBody>
    </>
  );
}
