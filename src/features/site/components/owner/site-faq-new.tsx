"use client";

import { Plus } from "lucide-react";
import { useActionState } from "react";

import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { TextareaField } from "@/components/ui/textarea-field";
import { fieldError, idleFormState, valueOf } from "@/lib/forms";

import { addSiteFaq } from "../../actions";

/** "Adicionar pergunta": a nova entra no fim da lista. */
export function SiteFaqNew() {
  const [state, formAction] = useActionState(addSiteFaq, idleFormState);
  const error = (name: string) => fieldError(state, name);

  return (
    <form
      action={formAction}
      className="bg-subtle flex flex-col gap-3 rounded-2xl p-3 md:p-4"
      noValidate
    >
      <Field
        label="Nova pergunta"
        name="question"
        required
        maxLength={120}
        placeholder="Tem estacionamento?"
        defaultValue={valueOf(state, "question")}
        error={error("question")}
      />
      <TextareaField
        label="Resposta"
        name="answer"
        required
        rows={3}
        maxLength={600}
        defaultValue={valueOf(state, "answer")}
        error={error("answer")}
      />
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Adicionando…">
          <Plus aria-hidden="true" />
          Adicionar pergunta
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
  );
}
