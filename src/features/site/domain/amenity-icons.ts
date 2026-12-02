import {
  AirVent,
  Armchair,
  BedDouble,
  Car,
  Check,
  CookingPot,
  Flame,
  PawPrint,
  Tv,
  Waves,
  WavesLadder,
  Wifi,
  type LucideIcon,
} from "lucide-react";

/**
 * Ícones das comodidades. O banco guarda só a chave (texto); aqui fica o desenho de cada uma.
 * Chave desconhecida (por exemplo, de uma versão futura) cai em "outro".
 */
const ICONS = {
  praia: { icon: Waves, label: "Praia" },
  piscina: { icon: WavesLadder, label: "Piscina" },
  wifi: { icon: Wifi, label: "Wi-Fi" },
  ar: { icon: AirVent, label: "Ar-condicionado" },
  tv: { icon: Tv, label: "TV" },
  cozinha: { icon: CookingPot, label: "Cozinha" },
  churrasqueira: { icon: Flame, label: "Churrasqueira" },
  rede: { icon: Armchair, label: "Varanda e rede" },
  cama: { icon: BedDouble, label: "Cama e roupa de cama" },
  carro: { icon: Car, label: "Estacionamento" },
  pet: { icon: PawPrint, label: "Pets" },
  outro: { icon: Check, label: "Outro" },
} satisfies Record<string, { icon: LucideIcon; label: string }>;

export type AmenityIconKey = keyof typeof ICONS;

/** Chaves válidas, na ordem do seletor da tela da dona (usado também pelo zod). */
export const AMENITY_ICON_KEYS = Object.keys(ICONS) as [AmenityIconKey, ...AmenityIconKey[]];

export function isAmenityIconKey(value: string): value is AmenityIconKey {
  return Object.hasOwn(ICONS, value);
}

export function amenityIcon(key: string): LucideIcon {
  return isAmenityIconKey(key) ? ICONS[key].icon : ICONS.outro.icon;
}

export function amenityIconLabel(key: AmenityIconKey): string {
  return ICONS[key].label;
}
