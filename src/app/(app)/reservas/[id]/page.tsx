import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { routes } from "@/components/layout/navigation";
import { PageBody, PageHeader } from "@/components/layout/page-header";
import {
  ChargesCard,
  EnergyCard,
  findEnergyCharge,
  getReservationBilling,
  guestMoneySteps,
  ReservationPaymentsCard,
  saveMeterReading,
  taxDefaults,
} from "@/features/billing";
import { requireOwner } from "@/features/auth/session";
import {
  CommissionCard,
  commissionOf,
  guestShapedPlan,
  listBrokers,
  listCommissionInstallments,
} from "@/features/commissions";
import { listFees } from "@/features/fees";
import { listGuestContacts } from "@/features/guests";
import {
  ChangeMainGuest,
  changeMainGuest,
  DeleteReservationCard,
  getReservationDetail,
  ReservationDetail,
} from "@/features/reservations";
import { roundMoney } from "@/features/reservations/domain";
import { todayIso } from "@/lib/dates";

export const metadata: Metadata = { title: "Reserva" };

export default async function ReservationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, owner, brokers, fees, contacts, commissionInstallments] = await Promise.all([
    getReservationDetail(id),
    requireOwner(),
    listBrokers(),
    listFees(),
    listGuestContacts(),
    listCommissionInstallments(id),
  ]);
  if (!detail) notFound();

  const { reservation, financials, charges, mainGuest } = detail;
  const billing = await getReservationBilling({
    reservationId: id,
    chaletId: reservation.chalet_id,
    balance: financials.balance_due,
    paid: financials.paid_total,
  });

  const energy = findEnergyCharge(charges);
  const energyTariff = energy?.unit_amount ?? billing.meteredFee?.amount ?? null;
  const cancelled = reservation.status === "cancelled";

  return (
    <>
      <PageHeader title="Reserva" back={{ href: routes.reservations, label: "Reservas" }} />
      <PageBody>
        <ReservationDetail
          detail={detail}
          businessName={owner.businessName}
          changeGuest={
            <ChangeMainGuest
              action={changeMainGuest.bind(null, id)}
              current={{ id: mainGuest.id, full_name: mainGuest.full_name }}
              guests={[...contacts].sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR"))}
            />
          }
          billing={
            <>
              {/* Sem taxa de energia cadastrada não há leitura a fazer: o cartão nem aparece. */}
              {!cancelled && energyTariff !== null ? (
                <EnergyCard
                  action={saveMeterReading.bind(null, id)}
                  status={reservation.status}
                  reading={{ start: energy?.meter_start ?? null, end: energy?.meter_end ?? null }}
                  tariff={energyTariff}
                />
              ) : null}
              <ChargesCard
                reservation={reservation}
                charges={charges}
                grandTotal={financials.grand_total}
                taxDefaults={taxDefaults(fees, reservation.chalet_id)}
              />
              {/* No celular, excluir fica por último, depois de tudo. */}
              <div className="order-last lg:order-none">
                <DeleteReservationCard reservationId={id} paid={financials.paid_total} />
              </div>
            </>
          }
          aside={
            <>
              <ReservationPaymentsCard
                reservationId={id}
                ownerId={billing.ownerId}
                total={financials.grand_total}
                paid={financials.paid_total}
                balance={financials.balance_due}
                cancelled={cancelled}
                checkIn={reservation.check_in}
                today={todayIso()}
                payments={billing.payments}
                schedule={billing.schedule}
                firstPaidOn={billing.firstPaidOn}
                pix={billing.pix}
                nextPix={billing.nextInstallmentPix}
                hasPixKey={billing.hasPixKey}
                guestName={mainGuest.full_name}
                guestPhone={mainGuest.phone}
              />
              <CommissionCard
                reservationId={id}
                commission={commissionOf(
                  reservation,
                  brokers.find((b) => b.id === reservation.broker_id)?.phone ?? null,
                )}
                lodging={financials.lodging_total}
                chargesTotal={roundMoney(financials.grand_total - financials.lodging_total)}
                cancelled={cancelled}
                brokers={brokers}
                today={todayIso()}
                installments={commissionInstallments}
                guestPlan={
                  reservation.commission_amount === null
                    ? []
                    : guestShapedPlan({
                        commission: reservation.commission_amount,
                        lodging: financials.lodging_total,
                        steps: guestMoneySteps({
                          payments: billing.payments,
                          schedule: billing.schedule,
                          balance: financials.balance_due,
                          paid: financials.paid_total,
                          checkIn: reservation.check_in,
                          today: todayIso(),
                        }),
                        alreadyPaid: commissionInstallments
                          .filter((item) => item.paidOn)
                          .reduce((sum, item) => sum + item.amount, 0),
                        fallbackDate: reservation.check_in,
                      })
                }
                checkIn={reservation.check_in}
                ownerId={billing.ownerId}
              />
            </>
          }
        />
      </PageBody>
    </>
  );
}
