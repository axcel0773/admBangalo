"use client";

import { Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/cn";
import { fieldError, idleFormState } from "@/lib/forms";

import { saveAmenities } from "../../actions";
import {
  AMENITY_ICON_KEYS,
  amenityIcon,
  amenityIconLabel,
  type AmenityIconKey,
} from "../../domain/amenity-icons";
import { moveItem } from "../../domain/list-order";
import type { SiteAmenity } from "../../domain/types";
import { MAX_AMENITIES } from "../../schemas";
import { RowButtons } from "./row-buttons";

interface Row extends SiteAmenity {
  /** Só para o React: identifica a linha ao mover e remover. */
  key: number;
}

let rowKey = 0;
const newKey = () => rowKey++;

/** Seletor de ícone: cada opção mostra o desenho (não só o nome). */
function IconPicker({
  value,
  onChange,
  label,
}: {
  value: AmenityIconKey;
  onChange: (icon: AmenityIconKey) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-6 gap-1.5">
      {AMENITY_ICON_KEYS.map((key) => {
        const Icon = amenityIcon(key);
        const checked = key === value;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={amenityIconLabel(key)}
            title={amenityIconLabel(key)}
            onClick={() => onChange(key)}
            className={cn(
              "flex size-11 items-center justify-center rounded-xl border",
              checked
                ? "border-primary bg-primary-soft text-primary-ink"
                : "border-line-strong bg-surface text-ink-soft hover:bg-subtle",
            )}
          >
            <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

/** Cartão "Comodidades": ícone, título e texto de cada item, com ↑ ↓, remover e adicionar. */
export function SiteAmenitiesCard({ amenities }: { amenities: SiteAmenity[] }) {
  const [rows, setRows] = useState<Row[]>(() =>
    amenities.map((item) => ({ ...item, key: newKey() })),
  );
  const [state, formAction] = useActionState(saveAmenities, idleFormState);
  const error = (index: number, name: string) => fieldError(state, `items.${index}.${name}`);

  const change = (key: number, patch: Partial<SiteAmenity>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const payload = JSON.stringify(rows.map(({ icon, title, text }) => ({ icon, title, text })));

  return (
    <CardSection title="Comodidades" titleId="site-amenities">
      <form action={formAction} className="flex flex-col gap-4" noValidate>
        <FormAlert state={state} />
        <p className="text-ink-muted m-0 text-sm">
          O que todos os bangalôs têm. Aparece na seção “Tudo pronto para você chegar”. Até{" "}
          {MAX_AMENITIES} itens.
        </p>
        <input type="hidden" name="items" value={payload} />

        {rows.length === 0 ? (
          <p className="text-ink-muted m-0 text-sm">Nenhuma comodidade ainda.</p>
        ) : (
          <ul role="list" className="m-0 flex list-none flex-col gap-4 p-0">
            {rows.map((row, index) => (
              <li
                key={row.key}
                className="border-line flex flex-col gap-3 border-t pt-4 first:border-t-0 first:pt-0"
              >
                <IconPicker
                  label={`Ícone da comodidade ${index + 1}`}
                  value={row.icon}
                  onChange={(icon) => change(row.key, { icon })}
                />
                <Field
                  label="Título"
                  maxLength={40}
                  value={row.title}
                  onChange={(event) => change(row.key, { title: event.target.value })}
                  error={error(index, "title")}
                />
                <Field
                  label="Texto (opcional)"
                  maxLength={120}
                  value={row.text}
                  onChange={(event) => change(row.key, { text: event.target.value })}
                  error={error(index, "text")}
                />
                <RowButtons
                  label={`a comodidade ${row.title || index + 1}`}
                  first={index === 0}
                  last={index === rows.length - 1}
                  onMove={(direction) => setRows((current) => moveItem(current, index, direction))}
                  onRemove={() =>
                    setRows((current) => current.filter((item) => item.key !== row.key))
                  }
                />
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={rows.length >= MAX_AMENITIES}
            onClick={() =>
              setRows((current) => [
                ...current,
                { key: newKey(), icon: "outro", title: "", text: "" },
              ])
            }
          >
            <Plus aria-hidden="true" />
            Adicionar comodidade
          </Button>
          <SubmitButton>Salvar comodidades</SubmitButton>
        </div>
      </form>
    </CardSection>
  );
}
