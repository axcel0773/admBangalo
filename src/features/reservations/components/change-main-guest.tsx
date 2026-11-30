"use client";

import { UserRoundPen } from "lucide-react";
import { useActionState, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SubmitButton } from "@/components/ui/submit-button";
import { fieldError, idleFormState, type FormState } from "@/lib/forms";

import { GuestPicker, type GuestMode, type GuestOption, type NewGuestDraft } from "./new-reservation/guest-picker";

interface ChangeMainGuestProps {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  current: { id: string; full_name: string };
  /** Hóspedes cadastrados (para escolher quem fica no lugar). */
  guests: GuestOption[];
}

const EMPTY_GUEST: NewGuestDraft = { full_name: "", phone: "", document: "" };

/**
 * "Trocar" ao lado do responsável: escolhe outra pessoa (cadastrada ou nova) sem apagar a
 * reserva. Pagamentos, taxas, comissão e datas não mudam.
 */
export function ChangeMainGuest({ action, current, guests }: ChangeMainGuestProps) {
  const [state, formAction] = useActionState(action, idleFormState);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<GuestMode>("new");
  const [selectedId, setSelectedId] = useState("");
  const [newGuest, setNewGuest] = useState<NewGuestDraft>(EMPTY_GUEST);
  const [keep, setKeep] = useState<"yes" | "no">("no");

  // Fecha e limpa depois de trocar (ajuste durante a renderização, sem efeito).
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.status === "success") {
      setOpen(false);
      setSelectedId("");
      setNewGuest(EMPTY_GUEST);
      setKeep("no");
    }
  }

  const options = guests.filter((guest) => guest.id !== current.id);
  const firstName = current.full_name.split(" ")[0] ?? current.full_name;

  if (!open) {
    return (
      <>
        <Button variant="soft" size="sm" onClick={() => setOpen(true)} className="shrink-0">
          <UserRoundPen aria-hidden="true" />
          Trocar
        </Button>
        {state.status === "success" ? (
          <div className="basis-full">
            <FormAlert state={state} />
          </div>
        ) : null}
      </>
    );
  }

  return (
    <form
      action={formAction}
      noValidate
      aria-labelledby="change-guest-title"
      className="animate-expand flex basis-full origin-top flex-col gap-4 rounded-2xl bg-canvas p-3"
    >
      <div>
        <p id="change-guest-title" className="font-display text-lg font-semibold">
          Trocar responsável
        </p>
        <p className="text-sm text-ink-muted">
          Hoje: <span className="font-semibold text-ink">{current.full_name}</span>. Quem fica no lugar?
        </p>
      </div>
      <FormAlert state={state} />

      <GuestPicker
        guests={options}
        mode={mode}
        onModeChange={setMode}
        selectedId={selectedId}
        onSelect={setSelectedId}
        newGuest={newGuest}
        onNewGuestChange={setNewGuest}
        errors={{
          main_guest_id: fieldError(state, "main_guest_id"),
          new_guest_name: fieldError(state, "new_guest_name"),
          new_guest_phone: fieldError(state, "new_guest_phone"),
          new_guest_document: fieldError(state, "new_guest_document"),
        }}
      />

      <SegmentedControl
        label={`${firstName} também vai se hospedar?`}
        name="keep_previous"
        options={[
          { value: "no", label: "Não, tirar da reserva" },
          { value: "yes", label: "Sim, fica na lista" },
        ]}
        value={keep}
        onChange={setKeep}
      />

      <div className="flex items-center gap-3 rounded-xl bg-surface px-3 py-2.5 text-sm text-ink-soft">
        <Avatar name={current.full_name} size="sm" />
        <p>
          Pagamentos, taxas, comissão e datas continuam iguais. O cadastro de {firstName} não é apagado.
        </p>
      </div>

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <SubmitButton className="flex-1" pendingLabel="Trocando…">
          Trocar responsável
        </SubmitButton>
      </div>
    </form>
  );
}
