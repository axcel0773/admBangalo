"use client";

import { Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { SubmitButton } from "@/components/ui/submit-button";
import { fieldError, idleFormState } from "@/lib/forms";

import { saveHouseRules } from "../../actions";
import { moveItem } from "../../domain/list-order";
import type { SiteHouseRule } from "../../domain/types";
import { MAX_HOUSE_RULES } from "../../schemas";
import { RowButtons } from "./row-buttons";

interface Row extends SiteHouseRule {
  /** Só para o React: identifica a linha ao mover e remover. */
  key: number;
}

let rowKey = 0;
const newKey = () => rowKey++;

/** Cartão "Regras da casa": rótulo e texto de cada regra, com ↑ ↓, remover e adicionar. */
export function SiteHouseRulesCard({ rules }: { rules: SiteHouseRule[] }) {
  const [rows, setRows] = useState<Row[]>(() => rules.map((rule) => ({ ...rule, key: newKey() })));
  const [state, formAction] = useActionState(saveHouseRules, idleFormState);
  const error = (index: number, name: string) => fieldError(state, `items.${index}.${name}`);

  const change = (key: number, patch: Partial<SiteHouseRule>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const payload = JSON.stringify(rows.map(({ label, text }) => ({ label, text })));

  return (
    <CardSection title="Regras da casa" titleId="site-house-rules">
      <form action={formAction} className="flex flex-col gap-4" noValidate>
        <FormAlert state={state} />
        <p className="text-ink-muted m-0 text-sm">
          Hóspedes, pets, horários… Aparecem no cartão “Regras da casa”. Até {MAX_HOUSE_RULES}{" "}
          regras.
        </p>
        <input type="hidden" name="items" value={payload} />

        {rows.length === 0 ? (
          <p className="text-ink-muted m-0 text-sm">Nenhuma regra ainda.</p>
        ) : (
          <ul role="list" className="m-0 flex list-none flex-col gap-4 p-0">
            {rows.map((row, index) => (
              <li
                key={row.key}
                className="border-line flex flex-col gap-3 border-t pt-4 first:border-t-0 first:pt-0"
              >
                <Field
                  label="Rótulo"
                  maxLength={40}
                  placeholder="Pets"
                  value={row.label}
                  onChange={(event) => change(row.key, { label: event.target.value })}
                  error={error(index, "label")}
                />
                <Field
                  label="Texto"
                  maxLength={200}
                  placeholder="Pequeno porte, conforme as regras do contrato."
                  value={row.text}
                  onChange={(event) => change(row.key, { text: event.target.value })}
                  error={error(index, "text")}
                />
                <RowButtons
                  label={`a regra ${row.label || index + 1}`}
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
            disabled={rows.length >= MAX_HOUSE_RULES}
            onClick={() =>
              setRows((current) => [...current, { key: newKey(), label: "", text: "" }])
            }
          >
            <Plus aria-hidden="true" />
            Adicionar regra
          </Button>
          <SubmitButton>Salvar regras</SubmitButton>
        </div>
      </form>
    </CardSection>
  );
}
