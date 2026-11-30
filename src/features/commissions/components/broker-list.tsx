import { Handshake } from "lucide-react";

import { paths, routes } from "@/components/layout/navigation";
import { ButtonLink } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { ListCard, ListRow } from "@/components/ui/list-row";
import { pluralize } from "@/lib/format";

import type { Broker } from "../domain";

interface BrokerListProps {
  brokers: Broker[];
  /** Quantas reservas cada corretor tem (id do corretor → total). */
  counts: Map<string, number>;
}

/** "(73) 99812-3456 · 3 reservas" ou "sem telefone · 1 reserva". */
function describeBroker(broker: Broker, count: number): string {
  return `${broker.phone ?? "sem telefone"} · ${pluralize(count, "reserva", "reservas")}`;
}

export function BrokerList({ brokers, counts }: BrokerListProps) {
  if (brokers.length === 0) {
    return (
      <EmptyState
        icon={<Handshake />}
        title="Nenhum corretor ainda"
        description="Eles aparecem aqui quando você registra uma comissão."
        action={<ButtonLink href={routes.newBroker}>Novo corretor</ButtonLink>}
      />
    );
  }

  return (
    <ListCard>
      {brokers.map((broker) => (
        <ListRow
          key={broker.id}
          href={paths.broker(broker.id)}
          leading={<Avatar name={broker.name} />}
          title={broker.name}
          subtitle={describeBroker(broker, counts.get(broker.id) ?? 0)}
        />
      ))}
    </ListCard>
  );
}
