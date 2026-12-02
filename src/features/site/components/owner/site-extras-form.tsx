"use client";

import { useActionState } from "react";

import { CardSection } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { fieldError, idleFormState, valueOf } from "@/lib/forms";

import { saveSiteExtras } from "../../actions";

export interface SiteExtrasData {
  minNights: number;
  energyNote: string | null;
  instagramUrl: string | null;
}

/** Cartões "Reservas" (estadia mínima e energia) e "Instagram" (link do perfil). Um botão salva os dois. */
export function SiteExtrasForm({ extras }: { extras: SiteExtrasData }) {
  const [state, formAction] = useActionState(saveSiteExtras, idleFormState);
  const error = (name: string) => fieldError(state, name);

  return (
    <form action={formAction} className="flex flex-col gap-4 md:gap-6" noValidate>
      <FormAlert state={state} />

      <CardSection title="Reservas" titleId="site-bookings">
        <div className="flex flex-col gap-4">
          <Field
            label="Estadia mínima (noites)"
            name="min_nights"
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            required
            defaultValue={valueOf(state, "min_nights", extras.minNights)}
            hint="Quantas noites, no mínimo, o hóspede precisa ficar. A página não deixa escolher menos."
            error={error("min_nights")}
          />
          <Field
            label="Energia (opcional)"
            name="energy_note"
            maxLength={40}
            placeholder="a combinar"
            defaultValue={valueOf(state, "energy_note", extras.energyNote)}
            hint="Ex.: a combinar. Deixe vazio para não mostrar."
            error={error("energy_note")}
          />
        </div>
      </CardSection>

      <CardSection title="Instagram" titleId="site-instagram">
        <Field
          label="Perfil do Instagram (opcional)"
          name="instagram_url"
          inputMode="url"
          autoCapitalize="none"
          placeholder="@bangaloguaratibadacleide"
          defaultValue={valueOf(state, "instagram_url", extras.instagramUrl)}
          hint="Pode colar o link ou escrever @usuario. Sem o perfil, a faixa do Instagram não aparece."
          error={error("instagram_url")}
        />
      </CardSection>

      <SubmitButton block>Salvar</SubmitButton>
    </form>
  );
}
