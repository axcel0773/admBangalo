"use client";

import { Camera, Trash2 } from "lucide-react";
import { useActionState, useEffect, useId, useRef, useState } from "react";

import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { TextareaField } from "@/components/ui/textarea-field";
import { fieldError, idleFormState, valueOf, type FormState } from "@/lib/forms";
import { shrinkImage } from "@/lib/images";
import { uploadToBucket } from "@/lib/supabase/storage";

import { removeHostPhoto, saveHost, setHostPhoto } from "../../actions";
import { SITE_PHOTO_ACCEPT, SITE_PHOTO_BUCKET, sitePhotoPath, sitePhotoProblem } from "../../photo";

export interface SiteHostData {
  name: string | null;
  story: string | null;
  quote: string | null;
  photoUrl: string | null;
}

/** Mesma redução das fotos do site: lado maior com 1600 px, JPEG 0,8. */
const SHRINK = { maxSide: 1600, quality: 0.8 };

/** Foto da anfitriã: escolhe, reduz no celular, sobe para o Storage e só então registra. */
function HostPhoto({ ownerId, photoUrl }: { ownerId: string; photoUrl: string | null }) {
  const inputId = useId();
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const previewUrl = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<FormState>(idleFormState);

  useEffect(
    () => () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    },
    [],
  );

  function show(file: File | null) {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    const url = file ? URL.createObjectURL(file) : null;
    previewUrl.current = url;
    setPicked(file && url ? { file, url } : null);
  }

  function pick(file: File | undefined) {
    setState(idleFormState);
    if (!file) return;
    const problem = sitePhotoProblem({ type: file.type, size: 0 });
    if (problem) return setState({ status: "error", message: problem });
    show(file);
  }

  async function save() {
    if (!picked) return;
    setBusy(true);
    setState(idleFormState);
    try {
      const { blob, type } = await shrinkImage(picked.file, SHRINK);
      const problem = sitePhotoProblem({ type, size: blob.size });
      if (problem) return setState({ status: "error", message: problem });

      const path = sitePhotoPath({ ownerId, id: crypto.randomUUID(), contentType: type });
      await uploadToBucket({ bucket: SITE_PHOTO_BUCKET, path, file: blob, contentType: type });
      const result = await setHostPhoto(path);
      setState(result);
      if (result.status === "success") show(null);
    } catch {
      setState({ status: "error", message: "Não foi possível enviar a foto. Tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  const shown = picked?.url ?? photoUrl;

  return (
    <div className="bg-subtle flex flex-col gap-3 rounded-2xl p-3 md:p-4">
      <span className="text-ink-soft text-[13px] font-semibold">Foto da anfitriã</span>
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto pública do Storage ou miniatura local (blob:)
        <img
          src={shown}
          alt="Foto da anfitriã"
          className="aspect-[4/3] w-full max-w-sm rounded-xl object-cover"
        />
      ) : (
        <p className="text-ink-muted m-0 text-sm">
          Nenhuma foto ainda: a seção mostra um bloco de cor.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {picked ? (
          <>
            <Button onClick={() => void save()} disabled={busy}>
              {busy ? "Enviando…" : "Salvar foto"}
            </Button>
            <Button variant="ghost" onClick={() => show(null)} disabled={busy}>
              Cancelar
            </Button>
          </>
        ) : (
          <label
            htmlFor={inputId}
            className="bg-primary text-on-primary rounded-control inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 px-5 text-sm font-semibold"
          >
            <Camera className="size-[18px]" aria-hidden="true" />
            {photoUrl ? "Trocar foto" : "Escolher foto"}
          </label>
        )}
        {photoUrl && !picked ? (
          <ActionForm action={removeHostPhoto} className="flex flex-col">
            <ConfirmSubmit
              message="Remover a foto da anfitriã? Ela é apagada de vez."
              confirmLabel="Remover"
              pendingLabel="Removendo…"
              triggerVariant="ghost"
              block={false}
            >
              <Trash2 aria-hidden="true" />
              Remover foto
            </ConfirmSubmit>
          </ActionForm>
        ) : null}
      </div>
      <input
        id={inputId}
        type="file"
        accept={SITE_PHOTO_ACCEPT}
        className="sr-only"
        disabled={busy}
        onChange={(event) => {
          pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {state.status !== "idle" && state.message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={
            state.status === "error"
              ? "text-danger-ink text-xs font-semibold"
              : "text-primary-ink text-xs font-semibold"
          }
        >
          {state.message}
        </p>
      ) : null}
    </div>
  );
}

/** Cartão "A anfitriã": nome, história, frase em destaque e a foto. */
export function SiteHostCard({ ownerId, host }: { ownerId: string; host: SiteHostData }) {
  const [state, formAction] = useActionState(saveHost, idleFormState);
  const error = (name: string) => fieldError(state, name);

  return (
    <CardSection title="A anfitriã" titleId="site-host">
      <div className="flex flex-col gap-4">
        <p className="text-ink-muted m-0 text-sm">
          Aparece na seção “Um sonho antigo em Guaratiba”. Sem nome e história, a seção não aparece.
        </p>
        <form action={formAction} className="flex flex-col gap-4" noValidate>
          <FormAlert state={state} />
          <Field
            label="Nome"
            name="host_name"
            maxLength={40}
            placeholder="Cleide"
            defaultValue={valueOf(state, "host_name", host.name)}
            error={error("host_name")}
          />
          <TextareaField
            label="História"
            name="host_story"
            rows={8}
            maxLength={1500}
            defaultValue={valueOf(state, "host_story", host.story)}
            hint="Deixe uma linha em branco entre os parágrafos."
            error={error("host_story")}
          />
          <TextareaField
            label="Frase em destaque (opcional)"
            name="host_quote"
            rows={3}
            maxLength={240}
            defaultValue={valueOf(state, "host_quote", host.quote)}
            hint="Só preencha depois que a anfitriã aprovar a frase. Vazio: a frase não aparece."
            error={error("host_quote")}
          />
          <SubmitButton block>Salvar anfitriã</SubmitButton>
        </form>
        <HostPhoto ownerId={ownerId} photoUrl={host.photoUrl} />
      </div>
    </CardSection>
  );
}
