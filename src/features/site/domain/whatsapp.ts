import { formatShortDate, type IsoDate } from "@/lib/dates";
import { pluralize } from "@/lib/format";

/**
 * Links da página pública. O telefone só vive dentro do link (wa.me): a página nunca
 * mostra o número escrito, a pedido do dono.
 */

export function whatsappUrl(phoneDigits: string, text: string): string {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`;
}

/** Mensagem pronta do pedido de orçamento. Sem o valor estimado: o preço final é da dona. */
export function bookingMessage(input: {
  chaletName: string;
  checkIn?: IsoDate | null;
  checkOut?: IsoDate | null;
  nights?: number;
  guests?: number;
}): string {
  const base = `Olá! Vi o site e gostaria de um orçamento para o ${input.chaletName}`;
  if (!input.checkIn || !input.checkOut || !input.nights) return `${base}.`;

  const stay = `de ${formatShortDate(input.checkIn)} a ${formatShortDate(input.checkOut)} (${pluralize(input.nights, "noite", "noites")})`;
  const people = input.guests ? `, para ${pluralize(input.guests, "pessoa", "pessoas")}` : "";
  return `${base}, ${stay}${people}.`;
}

/** Mensagem dos botões gerais ("Falar no WhatsApp" do topo e da chamada final). */
export function generalMessage(businessName: string): string {
  const name = businessName.trim();
  return name
    ? `Olá! Vi o site dos ${name} e gostaria de mais informações.`
    : "Olá! Vi o site e gostaria de mais informações.";
}

export function mapsEmbedUrl(query: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}

export function mapsLinkUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** "Bangalô Sora" → "Sora" (botões e barra do celular). */
export function shortChaletName(name: string): string {
  const short = name.replace(/^bangal[oô]\s+/i, "").trim();
  return short || name;
}
