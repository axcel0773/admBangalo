"use client";

import { useActionState, useState } from "react";

import { routes } from "@/components/layout/navigation";
import { ButtonLink } from "@/components/ui/button";
import { ColorSwatchField } from "@/components/ui/color-swatch-field";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { FieldRow, FormActions, FormSection } from "@/components/ui/form-layout";
import { NumberStepper } from "@/components/ui/number-stepper";
import { SubmitButton } from "@/components/ui/submit-button";
import { SwitchField } from "@/components/ui/switch-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { checkedOf, fieldError, idleFormState, valueOf, type FormState } from "@/lib/forms";
import { formatMoneyInput } from "@/lib/format";
import { moneyProblem } from "@/lib/masks";

import {
  CHALET_COLORS,
  DEFAULT_CHALET_COLOR,
  MAX_CHALET_GUESTS,
  shortTime,
  SITE_SUBTITLE_MAX_LENGTH,
  type Chalet,
} from "../domain";
import { SiteHighlightsField } from "./site-highlights-field";

interface ChaletFormProps {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  chalet?: Chalet;
}

export function ChaletForm({ action, chalet }: ChaletFormProps) {
  const [state, formAction] = useActionState(action, idleFormState);
  const [maxGuests, setMaxGuests] = useState(
    Math.min(chalet?.max_guests ?? MAX_CHALET_GUESTS, MAX_CHALET_GUESTS),
  );
  const error = (name: string) => fieldError(state, name);
  const v = (name: string, saved?: string | number | null) => valueOf(state, name, saved);

  return (
    <form action={formAction} className="flex flex-col gap-4 md:gap-6" noValidate>
      <FormAlert state={state} />

      <FormSection title="Identificação">
        <Field
          label="Nome"
          name="name"
          defaultValue={v("name", chalet?.name)}
          placeholder="Bangalô Ipê"
          maxLength={60}
          required
          error={error("name")}
        />
        <TextareaField
          label="Descrição (opcional)"
          name="description"
          defaultValue={v("description", chalet?.description)}
          placeholder="Lareira, hidromassagem, vista para o vale…"
          error={error("description")}
        />
        <ColorSwatchField
          name="color"
          label="Cor no calendário"
          colors={CHALET_COLORS}
          defaultValue={v("color", chalet?.color ?? DEFAULT_CHALET_COLOR)}
          error={error("color")}
        />
      </FormSection>

      <FormSection
        title="Capacidade e diária"
        description={`Regra do condomínio: no máximo ${MAX_CHALET_GUESTS} pessoas por bangalô. A diária vale para todos.`}
      >
        <NumberStepper
          name="max_guests"
          label="Capacidade máxima"
          min={1}
          max={MAX_CHALET_GUESTS}
          value={maxGuests}
          onChange={setMaxGuests}
        />
        {error("max_guests") ? (
          <p className="text-danger-ink text-xs font-semibold">{error("max_guests")}</p>
        ) : null}
        <Field
          label="Diária base (R$)"
          name="base_nightly_rate"
          inputMode="decimal"
          defaultValue={v("base_nightly_rate", formatMoneyInput(chalet?.base_nightly_rate))}
          placeholder="350,00"
          mask="money"
          validate={(value) => moneyProblem(value, { required: true })}
          required
          error={error("base_nightly_rate")}
        />
      </FormSection>

      <FormSection title="Horários">
        <FieldRow>
          <Field
            label="Check-in a partir de"
            name="check_in_time"
            type="time"
            defaultValue={v("check_in_time", shortTime(chalet?.check_in_time ?? "14:00"))}
            error={error("check_in_time")}
          />
          <Field
            label="Check-out até"
            name="check_out_time"
            type="time"
            defaultValue={v("check_out_time", shortTime(chalet?.check_out_time ?? "12:00"))}
            error={error("check_out_time")}
          />
        </FieldRow>
      </FormSection>

      <SwitchField
        name="active"
        label="Disponível para reservas"
        description="Desligue para esconder o bangalô do calendário e das novas reservas."
        defaultChecked={checkedOf(state, "active", chalet?.active ?? true)}
      />

      <FormSection
        title="No site"
        description="Como o bangalô aparece na página de reservas que os hóspedes veem."
      >
        <SwitchField
          name="show_on_site"
          label="Mostrar no site"
          description="Desligue para o bangalô não aparecer na página de reservas."
          defaultChecked={checkedOf(state, "show_on_site", chalet?.show_on_site ?? true)}
        />
        <Field
          label="Frase curta (opcional)"
          name="site_subtitle"
          defaultValue={v("site_subtitle", chalet?.site_subtitle)}
          placeholder="Frente para o mar · Condomínio Aurora"
          maxLength={SITE_SUBTITLE_MAX_LENGTH}
          hint="Aparece em cima do nome do bangalô."
          error={error("site_subtitle")}
        />
        <SiteHighlightsField
          name="site_highlights"
          defaultValue={v("site_highlights", chalet?.site_highlights?.join("\n"))}
          error={error("site_highlights")}
        />
      </FormSection>

      <FormActions>
        <ButtonLink href={routes.chalets} variant="secondary">
          Cancelar
        </ButtonLink>
        <SubmitButton>{chalet ? "Salvar alterações" : "Cadastrar bangalô"}</SubmitButton>
      </FormActions>
    </form>
  );
}
