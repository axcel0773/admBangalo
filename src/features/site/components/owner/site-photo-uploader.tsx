"use client";

import { Camera } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SelectField, type SelectOption } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { fieldError, idleFormState, type FormState } from "@/lib/forms";
import { shrinkImage } from "@/lib/images";
import { uploadToBucket } from "@/lib/supabase/storage";

import { addSitePhoto } from "../../actions";
import { SITE_PHOTO_ACCEPT, SITE_PHOTO_BUCKET, sitePhotoPath, sitePhotoProblem } from "../../photo";

interface SitePhotoUploaderProps {
  ownerId: string;
  chaletOptions: SelectOption[];
}

function revokePreview(url: string | null) {
  if (url) URL.revokeObjectURL(url);
}

/** Mesma redução da página: lado maior com 1600 px, JPEG 0,8. */
const SHRINK = { maxSide: 1600, quality: 0.8 };

/**
 * "Adicionar foto": escolhe a foto, preenche a descrição (obrigatória) e envia.
 * A foto é reduzida no celular, sobe direto para o Storage e só então é registrada.
 */
export function SitePhotoUploader({ ownerId, chaletOptions }: SitePhotoUploaderProps) {
  const inputId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const previewUrl = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<FormState>(idleFormState);

  // URL temporária da miniatura: liberada ao trocar de foto e quando o cartão sai da tela.
  useEffect(() => () => revokePreview(previewUrl.current), []);

  function show(file: File | null) {
    revokePreview(previewUrl.current);
    const url = file ? URL.createObjectURL(file) : null;
    previewUrl.current = url;
    setPicked(file && url ? { file, url } : null);
  }

  function pick(next: File | undefined) {
    setState(idleFormState);
    if (!next) return;
    const problem = sitePhotoProblem({ type: next.type, size: 0 });
    if (problem) return setState({ status: "error", message: problem });
    show(next);
  }

  function reset() {
    show(null);
    form.current?.reset();
  }

  // onSubmit (e não action=): o React limpa o formulário depois de uma action, e a
  // descrição digitada sumiria quando o servidor recusasse.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!picked) return;
    const formData = new FormData(event.currentTarget);
    // Confere a descrição antes de subir o arquivo (o servidor confere de novo).
    if (String(formData.get("alt") ?? "").trim().length < 3) {
      return setState({
        status: "error",
        message: "Confira os campos destacados.",
        fieldErrors: { alt: "Descreva a foto com pelo menos 3 letras" },
      });
    }
    setBusy(true);
    setState(idleFormState);
    try {
      const { blob, type } = await shrinkImage(picked.file, SHRINK);
      const problem = sitePhotoProblem({ type, size: blob.size });
      if (problem) return setState({ status: "error", message: problem });

      const path = sitePhotoPath({ ownerId, id: crypto.randomUUID(), contentType: type });
      await uploadToBucket({ bucket: SITE_PHOTO_BUCKET, path, file: blob, contentType: type });
      const result = await addSitePhoto(path, formData);
      setState(result);
      if (result.status === "success") reset();
    } catch {
      setState({ status: "error", message: "Não foi possível enviar a foto. Tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      ref={form}
      onSubmit={(event) => void submit(event)}
      className="bg-subtle flex flex-col gap-3 rounded-2xl p-3 md:p-4"
      noValidate
    >
      {picked ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob:) antes do envio */}
          <img src={picked.url} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" />
          <Field
            label="Descrição da foto"
            name="alt"
            required
            minLength={3}
            maxLength={160}
            placeholder="Piscina do condomínio com coqueiros e o mar ao fundo"
            hint="Diga o que aparece na foto. É lida em voz alta para quem não enxerga."
            error={fieldError(state, "alt")}
          />
          <Field
            label="Legenda (opcional)"
            name="caption"
            maxLength={40}
            placeholder="Piscina do condomínio"
            hint="Etiqueta curta que aparece em cima da foto."
            error={fieldError(state, "caption")}
          />
          <SelectField
            label="Foto de qual lugar?"
            name="chalet_id"
            options={chaletOptions}
            defaultValue=""
            error={fieldError(state, "chalet_id")}
          />
          <SwitchField
            name="in_gallery"
            label="Mostrar na galeria"
            description="O mosaico “Por dentro” mostra até 4 fotos."
          />
          <SwitchField
            name="in_instagram"
            label="Mostrar no Instagram"
            description="Só as 6 primeiras fotos marcadas aparecem na faixa do Instagram."
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Enviando…" : "Salvar foto"}
            </Button>
            <Button type="button" variant="ghost" onClick={reset} disabled={busy}>
              Cancelar
            </Button>
          </div>
        </>
      ) : (
        <label
          htmlFor={inputId}
          className="bg-primary text-on-primary rounded-control inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 px-5 text-sm font-semibold"
        >
          <Camera className="size-[18px]" aria-hidden="true" />
          Adicionar foto
        </label>
      )}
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
    </form>
  );
}
