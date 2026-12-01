"use client";

import { ExternalLink } from "lucide-react";
import { useActionState } from "react";

import { ButtonLink } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { CopyField } from "@/components/ui/copy-field";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { SwitchField } from "@/components/ui/switch-field";
import { checkedOf, fieldError, idleFormState, valueOf } from "@/lib/forms";
import { maskPhone, phoneProblem } from "@/lib/masks";

import { saveSiteSettings } from "../../actions";

export interface SiteSettingsFormData {
  enabled: boolean;
  whatsappPhone: string | null;
  addressLine: string | null;
  mapsQuery: string | null;
}

interface SiteSettingsFormProps {
  /** Endereço público da página (https://…/reservar). */
  pageUrl: string;
  /** Prévia para a dona (funciona mesmo com a página desligada). */
  previewHref: string;
  settings: SiteSettingsFormData;
  /** Aviso quando o endereço ainda não aponta para esta página (SITE_SLUG). */
  notice: string | null;
}

/** "5573999866477" → "(73) 99986-6477" */
function whatsappInput(phone: string | null): string {
  return phone ? maskPhone(phone.replace(/^55/, "")) : "";
}

/** Cartões "Endereço da página" e "Contato". Um botão salva os dois. */
export function SiteSettingsForm({
  pageUrl,
  previewHref,
  settings,
  notice,
}: SiteSettingsFormProps) {
  const [state, formAction] = useActionState(saveSiteSettings, idleFormState);
  const error = (name: string) => fieldError(state, name);

  return (
    <form action={formAction} className="flex flex-col gap-4 md:gap-6" noValidate>
      <FormAlert state={state} />

      <CardSection title="Endereço da página" titleId="site-address">
        <div className="flex flex-col gap-4">
          <CopyField
            label="Link da página"
            value={pageUrl}
            hint="É este link que vai no campo “Site” do seu perfil do Google."
          />
          <ButtonLink href={previewHref} target="_blank" variant="secondary" className="self-start">
            <ExternalLink aria-hidden="true" />
            Ver como fica
          </ButtonLink>
          {notice ? (
            <p
              role="status"
              className="bg-accent-soft text-accent-ink rounded-xl p-3 text-xs font-semibold"
            >
              {notice}
            </p>
          ) : null}
          <SwitchField
            name="enabled"
            label="Página no ar"
            description="Quando desligado, ninguém vê a página."
            defaultChecked={checkedOf(state, "enabled", settings.enabled)}
          />
        </div>
      </CardSection>

      <CardSection title="Contato" titleId="site-contact">
        <div className="flex flex-col gap-4">
          <Field
            label="WhatsApp que recebe os pedidos"
            name="whatsapp_phone"
            inputMode="tel"
            mask="phone"
            validate={phoneProblem}
            placeholder="(73) 99986-6477"
            defaultValue={valueOf(state, "whatsapp_phone", whatsappInput(settings.whatsappPhone))}
            hint="O número não aparece escrito na página: ele só abre a conversa."
            error={error("whatsapp_phone")}
          />
          <Field
            label="Endereço (opcional)"
            name="address_line"
            maxLength={160}
            placeholder="R. Villagge Azzurra, Guaratiba – Prado, BA"
            defaultValue={valueOf(state, "address_line", settings.addressLine)}
            error={error("address_line")}
          />
          <Field
            label="Nome no Google Maps (opcional)"
            name="maps_query"
            maxLength={120}
            placeholder="Bangalo Guaratiba da Cleide"
            defaultValue={valueOf(state, "maps_query", settings.mapsQuery)}
            hint="O nome que aparece no seu perfil do Google. É ele que o mapa procura."
            error={error("maps_query")}
          />
        </div>
      </CardSection>

      <SubmitButton block>Salvar</SubmitButton>
    </form>
  );
}
