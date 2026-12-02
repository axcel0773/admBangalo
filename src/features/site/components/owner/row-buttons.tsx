"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Setas ↑ ↓ e remover de uma linha de lista editável (muda só na tela; vale ao salvar o cartão). */
export function RowButtons({
  label,
  first,
  last,
  onMove,
  onRemove,
}: {
  /** Nome da linha para o leitor de tela ("comodidade Wi-Fi"). */
  label: string;
  first: boolean;
  last: boolean;
  onMove: (direction: "up" | "down") => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        disabled={first}
        aria-label={`Subir ${label}`}
        onClick={() => onMove("up")}
      >
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        disabled={last}
        aria-label={`Descer ${label}`}
        onClick={() => onMove("down")}
      >
        <ArrowDown aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="text-danger-ink"
        aria-label={`Remover ${label}`}
        onClick={onRemove}
      >
        <Trash2 aria-hidden="true" />
        Remover
      </Button>
    </div>
  );
}
