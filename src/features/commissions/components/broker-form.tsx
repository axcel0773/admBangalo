"use client";

import { Trash2 } from "lucide-react";
import { useActionState } from "react";

import { routes } from "@/components/layout/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { FormActions, FormSection } from "@/components/ui/form-layout";
import { SubmitButton } from "@/components/ui/submit-button";
import { fieldError, idleFormState, valueOf, type FormState } from "@/lib/forms";
import { phoneProblem } from "@/lib/masks";

import { deleteBroker } from "../actions";
import type { Broker } from "../domain";

interface BrokerFormProps {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  broker?: Broker;
}

/** Cadastro de corretor (Configurações › Corretores): nome e WhatsApp. */
export function BrokerForm({ action, broker }: BrokerFormProps) {
  const [state, formAction] = useActionState(action, idleFormState);
  const error = (name: string) => fieldError(state, name);
  const v = (name: string, saved?: string | null) => valueOf(state, name, saved);

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <form action={formAction} className="flex flex-col gap-4 md:gap-6" noValidate>
        <FormAlert state={state} />

        <FormSection
          title="Corretor"
          description="O WhatsApp aparece sozinho quando você escolhe este corretor numa reserva."
        >
          <Field
            label="Nome"
            name="name"
            defaultValue={v("name", broker?.name)}
            placeholder="Débora"
            autoComplete="off"
            maxLength={80}
            required
            error={error("name")}
            hint={broker ? "Mudar o nome também atualiza as reservas deste corretor." : undefined}
          />
          <Field
            label="WhatsApp (opcional)"
            name="phone"
            type="tel"
            inputMode="tel"
            mask="phone"
            validate={phoneProblem}
            defaultValue={v("phone", broker?.phone)}
            placeholder="(11) 98765-4321"
            error={error("phone")}
          />
        </FormSection>

        <FormActions>
          <ButtonLink href={routes.brokers} variant="secondary">
            Cancelar
          </ButtonLink>
          <SubmitButton>{broker ? "Salvar alterações" : "Salvar corretor"}</SubmitButton>
        </FormActions>
      </form>

      {broker ? (
        <ActionForm action={deleteBroker.bind(null, broker.id)}>
          <ConfirmSubmit
            message="Excluir este corretor? As reservas continuam mostrando o nome, só perdem o telefone."
            confirmLabel="Sim, excluir"
            pendingLabel="Excluindo…"
            triggerVariant="secondary"
          >
            <Trash2 aria-hidden="true" />
            Excluir corretor
          </ConfirmSubmit>
        </ActionForm>
      ) : null}
    </div>
  );
}
