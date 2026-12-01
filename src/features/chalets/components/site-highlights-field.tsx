"use client";

import { Plus, X } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { inputClassName } from "@/components/ui/input-styles";
import { cn } from "@/lib/cn";

import { SITE_HIGHLIGHT_MAX_LENGTH, SITE_HIGHLIGHTS_MAX } from "../domain";

interface SiteHighlightsFieldProps {
  name: string;
  /** Destaques iniciais, um por linha (como o campo é enviado). */
  defaultValue: string;
  error?: string;
}

function linesOf(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Etiquetas curtas do bangalô na página pública ("Até 6 pessoas", "Ar-condicionado").
 * Envia um campo escondido com um destaque por linha.
 */
export function SiteHighlightsField({ name, defaultValue, error }: SiteHighlightsFieldProps) {
  const inputId = useId();
  const hintId = useId();
  const [items, setItems] = useState(() => linesOf(defaultValue));
  const [draft, setDraft] = useState("");
  const full = items.length >= SITE_HIGHLIGHTS_MAX;

  function add() {
    const value = draft.trim();
    if (!value || full) return;
    if (!items.includes(value)) setItems([...items, value]);
    setDraft("");
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-ink-soft text-[13px] font-semibold">
        Destaques (opcional)
      </label>
      {items.length > 0 ? (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Destaques do bangalô">
          {items.map((item) => (
            <li
              key={item}
              className="bg-subtle inline-flex min-h-9 items-center gap-1 rounded-full py-1 pr-1 pl-3 text-[13px]"
            >
              {item}
              <button
                type="button"
                onClick={() => setItems(items.filter((other) => other !== item))}
                aria-label={`Tirar o destaque ${item}`}
                className="text-ink-muted hover:bg-muted inline-flex size-7 items-center justify-center rounded-full"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex gap-2">
        <input
          id={inputId}
          value={draft}
          maxLength={SITE_HIGHLIGHT_MAX_LENGTH}
          disabled={full}
          placeholder={full ? "Limite de destaques" : "Ex.: Ar-condicionado"}
          aria-describedby={hintId}
          aria-invalid={error ? true : undefined}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            // Enter adiciona a etiqueta em vez de enviar o formulário inteiro.
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
          className={cn(inputClassName, "min-w-0 flex-1")}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={add}
          disabled={full || !draft.trim()}
          aria-label="Adicionar destaque"
        >
          <Plus aria-hidden="true" />
          Adicionar
        </Button>
      </div>
      <input type="hidden" name={name} value={items.join("\n")} />
      <p
        id={hintId}
        className={cn("text-xs", error ? "text-danger-ink font-semibold" : "text-ink-muted")}
      >
        {error ??
          `Até ${SITE_HIGHLIGHTS_MAX} etiquetas curtas, de até ${SITE_HIGHLIGHT_MAX_LENGTH} letras.`}
      </p>
    </div>
  );
}
