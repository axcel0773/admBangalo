import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { routes } from "@/components/layout/navigation";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import { BrokerForm, getBroker, updateBroker } from "@/features/commissions";
import { isUuid } from "@/lib/ids";

export const metadata: Metadata = { title: "Editar corretor" };

export default async function EditBrokerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const broker = isUuid(id) ? await getBroker(id) : null;
  if (!broker) notFound();

  return (
    <>
      <PageHeader title={broker.name} back={{ href: routes.brokers, label: "Corretores" }} />
      <PageBody className="max-w-3xl">
        <BrokerForm action={updateBroker.bind(null, broker.id)} broker={broker} />
      </PageBody>
    </>
  );
}
