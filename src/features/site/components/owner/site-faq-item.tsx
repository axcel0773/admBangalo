"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useActionState } from "react";

import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { TextareaField } from "@/components/ui/textarea-field";
import { fieldError, idleFormState, valueOf } from "@/lib/forms";

import { deleteSiteFaq, moveSiteFaq, updateSiteFaq } from "../../actions";
import type { OwnerSiteFaq } from "../../services/site-settings";

/** Uma pergunta na tela da dona: texto, resposta, ordem e remover. */
export function SiteFaqItem({
  faq,
  first,
  last,
}: {
  faq: OwnerSiteFaq;
  first: boolean;
  last: boolean;
}) {
  const [state, formAction] = useActionState(updateSiteFaq.bind(null, faq.id), idleFormState);
  const error = (name: string) => fieldError(state, name);

  return (
    <li className="border-line flex flex-col gap-3 border-t pt-4 first:border-t-0 first:pt-0">
      <form action={formAction} className="flex flex-col gap-3" noValidate>
        <Field
          label="Pergunta"
          name="question"
          required
          maxLength={120}
          defaultValue={valueOf(state, "question", faq.question)}
          error={error("question")}
        />
        <TextareaField
          label="Resposta"
          name="answer"
          required
          rows={4}
          maxLength={600}
          defaultValue={valueOf(state, "answer", faq.answer)}
          error={error("answer")}
        />
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton size="sm" variant="secondary">
            Salvar pergunta
          </SubmitButton>
          {state.status === "success" ? (
            <span role="status" className="text-primary-ink text-xs font-semibold">
              {state.message}
            </span>
          ) : state.status === "error" ? (
            <span role="alert" className="text-danger-ink text-xs font-semibold">
              {state.message}
            </span>
          ) : null}
        </div>
      </form>
      <div className="flex flex-wrap items-center gap-1">
        <ActionForm action={moveSiteFaq.bind(null, faq.id, "up")} className="contents">
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            disabled={first}
            aria-label={`Subir a pergunta ${faq.question}`}
          >
            <ArrowUp aria-hidden="true" />
          </Button>
        </ActionForm>
        <ActionForm action={moveSiteFaq.bind(null, faq.id, "down")} className="contents">
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            disabled={last}
            aria-label={`Descer a pergunta ${faq.question}`}
          >
            <ArrowDown aria-hidden="true" />
          </Button>
        </ActionForm>
        <ActionForm action={deleteSiteFaq.bind(null, faq.id)} className="flex flex-col">
          <ConfirmSubmit
            message="Remover esta pergunta da página?"
            confirmLabel="Remover"
            pendingLabel="Removendo…"
            triggerVariant="ghost"
            triggerSize="sm"
            block={false}
          >
            <Trash2 aria-hidden="true" />
            Remover
          </ConfirmSubmit>
        </ActionForm>
      </div>
    </li>
  );
}
