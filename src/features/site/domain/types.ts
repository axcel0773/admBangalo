import type { FeeRule, SeasonRate } from "@/features/reservations/domain";
import type { IsoDate } from "@/lib/dates";

import type { AmenityIconKey } from "./amenity-icons";

/**
 * Dados da página pública (/reservar). Vêm da função public_site do banco, que nunca
 * devolve hóspedes, reservas nem valores de reserva: só o que a dona publicou.
 */

export interface SitePhoto {
  url: string;
  /** null = área comum / geral. */
  chaletId: string | null;
  caption: string | null;
  /** Descrição para leitor de tela. */
  alt: string;
  isHero: boolean;
  inGallery: boolean;
  /** Aparece na faixa "No Instagram" (a página mostra até 6). */
  inInstagram: boolean;
}

export interface SiteChalet {
  id: string;
  name: string;
  description: string | null;
  subtitle: string | null;
  highlights: string[];
  maxGuests: number;
  baseGuests: number;
  baseNightlyRate: number;
  /** "12:00" */
  checkInTime: string;
  checkOutTime: string;
  seasons: SeasonRate[];
  photos: SitePhoto[];
}

/** Taxa automática; chaletId null = vale para todos os bangalôs. */
export interface SiteFee extends FeeRule {
  chaletId: string | null;
}

export interface SitePackage {
  name: string;
  nights: number;
  total: number;
}

/** Comodidade "Em todos os bangalôs": ícone (chave), título e texto curto. */
export interface SiteAmenity {
  icon: AmenityIconKey;
  title: string;
  text: string;
}

/** Regra da casa: rótulo ("Pets") e texto. */
export interface SiteHouseRule {
  label: string;
  text: string;
}

export interface SiteFaq {
  question: string;
  answer: string;
}

/** A anfitriã. Sem história, a seção não aparece; a frase e a foto são opcionais. */
export interface SiteHost {
  name: string;
  /** Parágrafos separados por linha em branco. */
  story: string;
  quote: string | null;
  photo: SitePhoto | null;
}

export interface SiteData {
  businessName: string;
  /** Só dígitos, com DDI 55. Nunca aparece escrito na página, só no link. */
  whatsappPhone: string | null;
  addressLine: string | null;
  mapsQuery: string | null;
  /** Estadia mínima geral, em noites (as temporadas podem pedir mais). */
  minNights: number;
  /** "a combinar": linha "Energia" na estimativa. Null = não mostra. */
  energyNote: string | null;
  /** https://www.instagram.com/usuario/ */
  instagramUrl: string | null;
  host: SiteHost | null;
  amenities: SiteAmenity[];
  houseRules: SiteHouseRule[];
  faqs: SiteFaq[];
  chalets: SiteChalet[];
  /** Todas as fotos da página, na ordem da dona (para a galeria em tela cheia). */
  photos: SitePhoto[];
  hero: SitePhoto | null;
  gallery: SitePhoto[];
  /** Até 6 fotos da faixa do Instagram. */
  instagramPhotos: SitePhoto[];
  packages: SitePackage[];
  fees: SiteFee[];
}

/** Período ocupado de um bangalô; endsOn é exclusivo (dia da saída). */
export interface BusyRange {
  chaletId: string;
  startsOn: IsoDate;
  endsOn: IsoDate;
}

/** Entrada e saída escolhidas no calendário (saída exclusiva, como check_out). */
export interface StaySelection {
  checkIn: IsoDate | null;
  checkOut: IsoDate | null;
}

export type DayState =
  | "past"
  | "busy"
  | "free"
  | "checkout-only"
  | "selected-start"
  | "selected-middle"
  | "selected-end";
