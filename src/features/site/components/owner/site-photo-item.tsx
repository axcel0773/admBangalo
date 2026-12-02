"use client";

import { ArrowDown, ArrowUp, Check, Circle, Trash2 } from "lucide-react";
import { useActionState } from "react";

import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Field } from "@/components/ui/field";
import { SelectField, type SelectOption } from "@/components/ui/select-field";
import { SubmitButton } from "@/components/ui/submit-button";
import { SwitchField } from "@/components/ui/switch-field";
import { checkedOf, fieldError, idleFormState, valueOf } from "@/lib/forms";

import { deleteSitePhoto, moveSitePhoto, setSiteHero, updateSitePhoto } from "../../actions";
import type { OwnerSitePhoto } from "../../services/site-settings";

interface SitePhotoItemProps {
  photo: OwnerSitePhoto;
  chaletOptions: SelectOption[];
  first: boolean;
  last: boolean;
}

/** Uma foto na tela da dona: miniatura, textos, ordem, capa, galeria e remover. */
export function SitePhotoItem({ photo, chaletOptions, first, last }: SitePhotoItemProps) {
  const [state, formAction] = useActionState(updateSitePhoto.bind(null, photo.id), idleFormState);
  const error = (name: string) => fieldError(state, name);
  const label = photo.caption ?? photo.alt;

  return (
    <li className="border-line flex flex-col gap-3 border-t pt-4 first:border-t-0 first:pt-0 md:flex-row md:gap-5">
      <div className="flex shrink-0 flex-col gap-2 md:w-56">
        <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-xl">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto pública do Storage, já reduzida no envio */}
          <img src={photo.url} alt={photo.alt} className="size-full object-cover" />
          {photo.isHero ? (
            <span className="bg-primary text-on-primary absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
              Capa
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <ActionForm action={moveSitePhoto.bind(null, photo.id, "up")} className="contents">
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              disabled={first}
              aria-label={`Subir a foto ${label}`}
            >
              <ArrowUp aria-hidden="true" />
            </Button>
          </ActionForm>
          <ActionForm action={moveSitePhoto.bind(null, photo.id, "down")} className="contents">
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              disabled={last}
              aria-label={`Descer a foto ${label}`}
            >
              <ArrowDown aria-hidden="true" />
            </Button>
          </ActionForm>
          <ActionForm action={setSiteHero.bind(null, photo.id)} className="contents">
            <Button
              type="submit"
              variant={photo.isHero ? "soft" : "ghost"}
              size="sm"
              aria-pressed={photo.isHero}
              disabled={photo.isHero}
            >
              {photo.isHero ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}
              {photo.isHero ? "Na capa" : "Usar na capa"}
            </Button>
          </ActionForm>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <form action={formAction} className="flex flex-col gap-3" noValidate>
          <Field
            label="Descrição da foto"
            name="alt"
            required
            minLength={3}
            maxLength={160}
            defaultValue={valueOf(state, "alt", photo.alt)}
            hint="Diga o que aparece na foto. É lida em voz alta para quem não enxerga."
            error={error("alt")}
          />
          <Field
            label="Legenda (opcional)"
            name="caption"
            maxLength={40}
            defaultValue={valueOf(state, "caption", photo.caption)}
            error={error("caption")}
          />
          <SelectField
            label="Foto de qual lugar?"
            name="chalet_id"
            options={chaletOptions}
            defaultValue={valueOf(state, "chalet_id", photo.chaletId ?? "")}
            error={error("chalet_id")}
          />
          <SwitchField
            name="in_gallery"
            label="Mostrar na galeria"
            defaultChecked={checkedOf(state, "in_gallery", photo.inGallery)}
          />
          <SwitchField
            name="in_instagram"
            label="Mostrar no Instagram"
            description="Só as 6 primeiras fotos marcadas aparecem na faixa do Instagram."
            defaultChecked={checkedOf(state, "in_instagram", photo.inInstagram)}
          />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton size="sm" variant="secondary">
              Salvar foto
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
        <ActionForm action={deleteSitePhoto.bind(null, photo.id)} className="flex flex-col">
          <ConfirmSubmit
            message="Remover esta foto da página? Ela é apagada de vez."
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
