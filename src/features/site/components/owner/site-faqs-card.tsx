import { CardSection } from "@/components/ui/card";

import { MAX_FAQS } from "../../schemas";
import type { OwnerSiteFaq } from "../../services/site-settings";
import { SiteFaqItem } from "./site-faq-item";
import { SiteFaqNew } from "./site-faq-new";

/** Cartão "Perguntas frequentes": cada pergunta com texto, ↑ ↓ e remover; e "Adicionar pergunta". */
export function SiteFaqsCard({ faqs }: { faqs: OwnerSiteFaq[] }) {
  return (
    <CardSection title="Perguntas frequentes" titleId="site-faqs">
      <div className="flex flex-col gap-5">
        <p className="text-ink-muted m-0 text-sm">
          A primeira pergunta já aparece aberta na página. A página mostra até {MAX_FAQS} perguntas.
        </p>
        {faqs.length > MAX_FAQS ? (
          <p
            role="status"
            className="bg-accent-soft text-accent-ink m-0 rounded-xl p-3 text-xs font-semibold"
          >
            Você tem {faqs.length} perguntas. Só as {MAX_FAQS} primeiras aparecem na página.
          </p>
        ) : null}
        <SiteFaqNew />
        {faqs.length === 0 ? (
          <p className="text-ink-muted m-0 text-sm">Nenhuma pergunta ainda.</p>
        ) : (
          <ul role="list" className="m-0 flex list-none flex-col gap-4 p-0">
            {faqs.map((faq, index) => (
              <SiteFaqItem
                key={faq.id}
                faq={faq}
                first={index === 0}
                last={index === faqs.length - 1}
              />
            ))}
          </ul>
        )}
      </div>
    </CardSection>
  );
}
