import { createClient } from "@supabase/supabase-js";

/** Slug da página nos testes: o servidor do E2E roda com SITE_SLUG=pagina-e2e. */
export const E2E_SITE_SLUG = "pagina-e2e";
export const SECRET_GUEST = "Hóspede Secreto";
export const E2E_WHATSAPP = "5573999866477";
export const E2E_INSTAGRAM = "https://www.instagram.com/bangalo.e2e/";
/** Texto da energia na estimativa (vem do banco, não do código). */
export const E2E_ENERGY_NOTE = "a combinar";
/** Perguntas do seed de teste, na ordem em que aparecem. */
export const E2E_FAQS = [
  { question: "Como faço a reserva E2E?", answer: "Escolha as datas e toque em Pedir orçamento." },
  { question: "Tem estadia mínima E2E?", answer: "Sim, 2 noites." },
  { question: "Posso levar meu pet E2E?", answer: "Pets de pequeno porte são bem-vindos." },
] as const;

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(url)) {
    throw new Error("Os testes E2E só rodam contra o Supabase local (127.0.0.1/localhost).");
  }
  return createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** "Hoje" no fuso do teste (America/Sao_Paulo), em AAAA-MM-DD. */
export function todayInBrazil(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export interface SeededSite {
  /** Fotos na galeria em tela cheia do Sora (2 dele + área comum + capa). */
  soraGalleryPhotos: number;
  soraId: string;
  asahiId: string;
  today: string;
  /** Noites ocupadas do Sora: entrada e saída da reserva do hóspede secreto. */
  busy: { checkIn: string; checkOut: string };
}

/**
 * Página pública ligada para o dono de teste: 2 bangalôs, uma taxa, uma reserva
 * de um "Hóspede Secreto" e um bloqueio vindo do Airbnb (iCal).
 */
export async function seedPublicSite(ownerId: string): Promise<SeededSite> {
  const db = admin();
  const today = todayInBrazil();
  const busy = { checkIn: addDays(today, 4), checkOut: addDays(today, 7) };

  const must = <T extends { error: unknown }>(result: T): T => {
    if (result.error) throw result.error;
    return result;
  };

  must(await db.from("profiles").update({ business_name: "Bangalôs E2E" }).eq("id", ownerId));
  // Sobra de uma execução que caiu no meio: o slug é único.
  must(await db.from("site_settings").delete().eq("slug", E2E_SITE_SLUG));
  must(
    await db.from("site_settings").insert({
      owner_id: ownerId,
      slug: E2E_SITE_SLUG,
      enabled: true,
      whatsapp_phone: E2E_WHATSAPP,
      address_line: "R. de Teste, Guaratiba – Prado, BA, 45980-000",
      maps_query: "Bangalo Guaratiba da Cleide",
      // Seções novas (mesmo formato do seed de produção: supabase/seed-site-secoes.sql).
      min_nights: 2,
      energy_note: E2E_ENERGY_NOTE,
      instagram_url: E2E_INSTAGRAM,
      host_name: "Helena",
      host_story: "Primeiro parágrafo da história E2E.\n\nSegundo parágrafo da história E2E.",
      host_quote: "Frase de destaque E2E.",
      amenities: [
        { icon: "wifi", title: "Wi-Fi E2E", text: "Rápido o bastante para o teste." },
        { icon: "churrasqueira", title: "Churrasqueira E2E", text: "Cada bangalô tem a sua." },
        { icon: "foguete-inexistente", title: "Item sem ícone E2E", text: "" },
      ],
      house_rules: [
        { label: "Pets E2E", text: "Pequeno porte." },
        { label: "Fumo E2E", text: "Proibido dentro do bangalô." },
      ],
    }),
  );
  must(
    await db
      .from("site_faqs")
      .insert(E2E_FAQS.map((faq, index) => ({ owner_id: ownerId, ...faq, position: index + 1 }))),
  );

  const chalets = must(
    await db
      .from("chalets")
      .insert([
        {
          owner_id: ownerId,
          name: "Bangalô Sora",
          max_guests: 6,
          base_guests: 6,
          base_nightly_rate: 550,
          check_in_time: "12:00",
          check_out_time: "10:00",
          site_subtitle: "Frente para o mar",
          site_highlights: ["Até 6 pessoas", "Ar-condicionado"],
        },
        {
          owner_id: ownerId,
          name: "Bangalô Asahi 03",
          max_guests: 6,
          base_guests: 6,
          base_nightly_rate: 600,
          check_in_time: "12:00",
          check_out_time: "10:00",
          // Inserção de várias linhas: coluna que falta vira null (não o padrão da tabela).
          site_subtitle: null,
          site_highlights: [],
        },
      ])
      .select("id, name"),
  ).data;
  const soraId = chalets?.find((chalet) => chalet.name === "Bangalô Sora")?.id as string;
  const asahiId = chalets?.find((chalet) => chalet.name === "Bangalô Asahi 03")?.id as string;

  must(
    await db.from("fees").insert({
      owner_id: ownerId,
      name: "Taxa de limpeza",
      kind: "other",
      mode: "per_stay",
      amount: 250,
    }),
  );

  // Fotos só como linhas (sem arquivo no Storage): bastam para a página montar o botão
  // "Ver as N fotos" e a faixa do Instagram. Sora: 2 próprias + a da área comum + a capa.
  // Inserção de várias linhas: coluna que falta vira null, então os booleanos vão explícitos.
  const photo = (name: string, extra: Record<string, unknown>) => ({
    owner_id: ownerId,
    path: `${ownerId}/${name}.jpg`,
    alt: `Foto ${name} do teste`,
    chalet_id: null,
    is_hero: false,
    in_gallery: false,
    in_instagram: false,
    ...extra,
  });
  must(
    await db
      .from("site_photos")
      .insert([
        photo("capa", { is_hero: true, position: 0 }),
        photo("sora-1", { chalet_id: soraId, position: 1 }),
        photo("sora-2", { chalet_id: soraId, position: 2 }),
        photo("jardim", { in_instagram: true, position: 3 }),
      ]),
  );

  const guest = must(
    await db
      .from("guests")
      .insert({ owner_id: ownerId, full_name: SECRET_GUEST })
      .select("id")
      .single(),
  ).data;
  must(
    await db.from("reservations").insert({
      owner_id: ownerId,
      chalet_id: soraId,
      main_guest_id: guest?.id,
      check_in: busy.checkIn,
      check_out: busy.checkOut,
      adults: 2,
      nightly_rate: 550,
    }),
  );

  const source = must(
    await db
      .from("chalet_ical_sources")
      .insert({
        owner_id: ownerId,
        chalet_id: soraId,
        label: "Airbnb",
        url: "https://www.airbnb.com/calendar/ical/e2e.ics",
      })
      .select("id")
      .single(),
  ).data;
  must(
    await db.from("chalet_blocks").insert({
      owner_id: ownerId,
      chalet_id: soraId,
      starts_on: addDays(today, 20),
      ends_on: addDays(today, 23),
      reason: "Airbnb",
      source: "ical",
      ical_source_id: source?.id,
      external_uid: "e2e@airbnb",
    }),
  );

  return { soraId, asahiId, today, busy, soraGalleryPhotos: 4 };
}

/** Liga ou desliga a página (para o teste do 404). */
export async function setSiteEnabled(ownerId: string, enabled: boolean): Promise<void> {
  const result = await admin().from("site_settings").update({ enabled }).eq("owner_id", ownerId);
  if (result.error) throw result.error;
}
