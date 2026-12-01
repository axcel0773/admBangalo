import { initialBooking, type BookingState } from "../domain/booking";
import { bookingParamsSchema } from "../schemas";
import type { PublicSite } from "./get-public-site";

/** ?bangalo=&entrada=&saida=&pessoas= → estado inicial do planejador (inválidos são ignorados). */
export function readBookingParams(
  searchParams: Record<string, string | string[] | undefined>,
  data: PublicSite,
): BookingState | null {
  const params = bookingParamsSchema.parse(searchParams);
  return initialBooking(
    {
      chaletId: params.bangalo,
      checkIn: params.entrada,
      checkOut: params.saida,
      guests: params.pessoas,
    },
    data.site.chalets,
    data.busy,
    data.today,
  );
}
