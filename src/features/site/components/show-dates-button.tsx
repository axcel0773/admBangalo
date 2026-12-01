"use client";

import { cn } from "@/lib/cn";

import { scrollToPlanner, useBooking } from "./booking-state";
import { pill } from "./site-ui";

/** "Ver datas do Sora": escolhe o bangalô no planejador e rola até o calendário. */
export function ShowDatesButton({ chaletId, shortName }: { chaletId: string; shortName: string }) {
  const { selectChalet } = useBooking();

  return (
    <button
      type="button"
      onClick={() => {
        selectChalet(chaletId);
        scrollToPlanner();
      }}
      className={cn(
        pill.base,
        pill.outline,
        "lg:bg-site-clay lg:text-site-paper lg:hover:bg-site-clay-ink h-[50px] w-full px-6 text-[16px] lg:mt-3 lg:w-auto lg:border-0",
      )}
    >
      Ver datas do {shortName}
    </button>
  );
}
