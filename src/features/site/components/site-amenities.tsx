import { amenityIcon } from "../domain/amenity-icons";
import type { SiteAmenity, SiteHouseRule } from "../domain/types";
import { Eyebrow, SectionTitle, SiteContainer } from "./site-ui";

/** "Em todos os bangalôs": comodidades com ícone e o cartão "Regras da casa". Os textos vêm do banco. */
export function SiteAmenities({
  amenities,
  houseRules,
}: {
  amenities: SiteAmenity[];
  houseRules: SiteHouseRule[];
}) {
  if (amenities.length === 0 && houseRules.length === 0) return null;

  return (
    <section
      id="comodidades"
      aria-labelledby="titulo-comodidades"
      className="scroll-mt-4 pt-14 lg:pt-[88px]"
    >
      <SiteContainer className="flex flex-col gap-6 lg:gap-9">
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between lg:gap-6">
          <div className="flex flex-col gap-1.5 lg:gap-2.5">
            <Eyebrow>Em todos os bangalôs</Eyebrow>
            <SectionTitle id="titulo-comodidades">
              Tudo pronto para <em className="text-site-sea">você chegar</em>
            </SectionTitle>
          </div>
          <p className="text-site-ink-soft m-0 max-w-[420px] text-[15px] lg:text-[17px]">
            Os bangalôs têm as mesmas comodidades e as mesmas regras.
            <span className="hidden lg:inline"> Escolha pelo jeito de cada um.</span>
          </p>
        </div>

        {amenities.length > 0 ? (
          <ul className="m-0 grid list-none grid-cols-1 gap-x-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {amenities.map((item) => {
              const Icon = amenityIcon(item.icon);
              return (
                <li
                  key={`${item.icon}-${item.title}`}
                  className="border-site-line flex items-start gap-4 border-t py-[18px] lg:py-[22px]"
                >
                  <Icon
                    className="text-site-sea size-[26px] shrink-0 lg:size-7"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-display text-[19px] lg:text-[21px]">{item.title}</span>
                    {item.text ? (
                      <span className="text-site-ink-soft text-[15px]">{item.text}</span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}

        {houseRules.length > 0 ? (
          <div className="bg-site-paper flex flex-col gap-[18px] rounded-[22px] p-[22px] lg:gap-[22px] lg:rounded-3xl lg:px-9 lg:py-8">
            <h3 className="font-display m-0 text-[26px] leading-[1.15] font-normal lg:text-[30px]">
              Regras da casa
            </h3>
            <dl className="m-0 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-9 lg:gap-y-6">
              {houseRules.map((rule) => (
                <div key={rule.label} className="flex flex-col gap-1">
                  <dt className="text-site-muted text-[12px] tracking-[0.08em] uppercase lg:text-[13px]">
                    {rule.label}
                  </dt>
                  <dd className="text-site-ink m-0">{rule.text}</dd>
                </div>
              ))}
            </dl>
            <p className="text-site-muted m-0 text-[14px]">
              Os detalhes vão no contrato da reserva.
            </p>
          </div>
        ) : null}
      </SiteContainer>
    </section>
  );
}
