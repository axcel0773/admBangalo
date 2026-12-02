"use server";

import { revalidatePath } from "next/cache";

import { requireOwner } from "@/features/auth/session";
import { attempt } from "@/lib/actions";
import {
  errorFormState,
  formDataToObject,
  invalidFormState,
  submittedValues,
  type FormState,
} from "@/lib/forms";
import { assertIds, INVALID_ID_MESSAGE, isUuid } from "@/lib/ids";
import { siteSlug } from "@/lib/site-env";
import { MutationError } from "@/lib/supabase/errors";

import { isOwnSitePhotoPath } from "./photo";
import {
  amenitiesFormSchema,
  faqFormSchema,
  hostFormSchema,
  houseRulesFormSchema,
  sitePhotoFormSchema,
  siteExtrasFormSchema,
  siteSettingsFormSchema,
} from "./schemas";
import { siteRepository } from "./services/site-settings";
import { movedOrder } from "./domain/photo-order";

/** Tela da dona e a página pública: as duas mostram o que acabou de mudar. */
function refresh() {
  revalidatePath("/configuracoes/site");
  revalidatePath("/reservar");
  revalidatePath("/reservar/previa");
}

/**
 * Endereço da página (slug) na primeira vez que a dona salva. Ela não escolhe: em produção
 * a linha vem do seed (bangalos-da-cleide); sem seed, usa o SITE_SLUG ou um nome provisório.
 */
function firstSlug(ownerId: string): string {
  return siteSlug() ?? `pagina-${ownerId.slice(0, 8)}`;
}

/** Cartões "Endereço da página" e "Contato": um formulário só (página no ar, WhatsApp, endereço). */
export async function saveSiteSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = siteSettingsFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);
  if (parsed.data.enabled && !parsed.data.whatsapp_phone) {
    return {
      status: "error",
      message: "Para pôr a página no ar, informe o WhatsApp.",
      fieldErrors: { whatsapp_phone: "Informe o WhatsApp que recebe os pedidos" },
      values: submittedValues(formData),
    };
  }

  try {
    const owner = await requireOwner();
    const repo = await siteRepository();
    const current = await repo.getSettings();
    await repo.upsertSettings({
      owner_id: owner.id,
      slug: current?.slug ?? firstSlug(owner.id),
      ...parsed.data,
    });
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  return {
    status: "success",
    message: parsed.data.enabled
      ? "Salvo. A página está no ar."
      : "Salvo. A página está fora do ar.",
  };
}

/**
 * Chamada depois que o navegador subiu a foto (já reduzida) para o bucket.
 * Valida os dados; se algo estiver errado, apaga o arquivo para não sobrar lixo no Storage.
 */
export async function addSitePhoto(path: string, formData: FormData): Promise<FormState> {
  const owner = await requireOwner();
  const repo = await siteRepository();
  if (!isOwnSitePhotoPath(path, owner.id)) return errorFormState("Foto inválida.", formData);

  const parsed = sitePhotoFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    await repo.removePhotoFile(path);
    return invalidFormState(parsed.error, formData);
  }

  try {
    const photos = await repo.listPhotos();
    const last = photos.reduce((max, photo) => Math.max(max, photo.position), -1);
    await repo.insertPhoto({
      owner_id: owner.id,
      path,
      ...parsed.data,
      // A primeira foto já vira a capa: a página nunca fica sem foto de topo.
      is_hero: !photos.some((photo) => photo.is_hero),
      position: last + 1,
    });
  } catch (error) {
    await repo.removePhotoFile(path);
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  return { status: "success", message: "Foto adicionada." };
}

/** Legenda, descrição, bangalô e galeria de uma foto. Use com `.bind(null, id)`. */
export async function updateSitePhoto(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(id)) return errorFormState(INVALID_ID_MESSAGE, formData);
  const parsed = sitePhotoFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);

  try {
    await (await siteRepository()).updatePhoto(id, parsed.data);
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  return { status: "success", message: "Foto salva." };
}

/** "Usar na capa": só uma foto é a capa. */
export async function setSiteHero(id: string): Promise<FormState> {
  return attempt(async () => {
    assertIds(id);
    await (await siteRepository()).setHero(id);
    refresh();
  }, "Capa trocada.");
}

/** Setas ↑↓: troca a foto de lugar com a vizinha do mesmo grupo (bangalô ou área comum). */
export async function moveSitePhoto(id: string, direction: "up" | "down"): Promise<FormState> {
  return attempt(async () => {
    assertIds(id);
    if (direction !== "up" && direction !== "down") throw new MutationError("Direção inválida.");
    const repo = await siteRepository();
    const photos = await repo.listPhotos();
    const order = movedOrder(
      photos.map((photo) => ({ id: photo.id, group: photo.chalet_id })),
      id,
      direction,
    );
    if (order) {
      await repo.reorderPhotos(order);
      refresh();
    }
  });
}

/** Remove a linha e o arquivo do bucket. */
export async function deleteSitePhoto(id: string): Promise<FormState> {
  return attempt(async () => {
    assertIds(id);
    const repo = await siteRepository();
    const photo = await repo.findPhoto(id);
    if (!photo) throw new MutationError("Foto não encontrada.");
    await repo.deletePhoto(id);
    await repo.removePhotoFile(photo.path);
    refresh();
  }, "Foto removida.");
}

// ---------------------------------------------------------------------------
// Seções novas: reservas e Instagram, comodidades, regras, perguntas e anfitriã.
// ---------------------------------------------------------------------------

/** Cartões "Reservas" e "Instagram": estadia mínima, energia e link do perfil. */
export async function saveSiteExtras(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = siteExtrasFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);

  try {
    const owner = await requireOwner();
    await (await siteRepository()).updateSettings(owner.id, parsed.data);
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  return { status: "success", message: "Salvo." };
}

/** Cartão "Comodidades": a lista inteira (ícone, título e texto) vai de uma vez. */
export async function saveAmenities(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = amenitiesFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);

  try {
    const owner = await requireOwner();
    await (await siteRepository()).updateSettings(owner.id, { amenities: parsed.data.items });
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  return { status: "success", message: "Comodidades salvas." };
}

/** Cartão "Regras da casa". */
export async function saveHouseRules(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = houseRulesFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);

  try {
    const owner = await requireOwner();
    await (await siteRepository()).updateSettings(owner.id, { house_rules: parsed.data.items });
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  return { status: "success", message: "Regras salvas." };
}

/** Cartão "A anfitriã": nome, história e frase em destaque (a foto tem ação própria). */
export async function saveHost(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = hostFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);

  try {
    const owner = await requireOwner();
    await (await siteRepository()).updateSettings(owner.id, parsed.data);
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  return { status: "success", message: "Salvo." };
}

/**
 * Chamada depois que o navegador subiu a foto da anfitriã (já reduzida) para o bucket.
 * Troca o caminho gravado e apaga o arquivo antigo, para não sobrar lixo no Storage.
 */
export async function setHostPhoto(path: string): Promise<FormState> {
  const owner = await requireOwner();
  const repo = await siteRepository();
  if (!isOwnSitePhotoPath(path, owner.id)) {
    return { status: "error", message: "Foto inválida." };
  }

  try {
    const previous = (await repo.getSettings())?.host_photo_path ?? null;
    await repo.updateSettings(owner.id, { host_photo_path: path });
    if (previous && previous !== path) await repo.removePhotoFile(previous);
  } catch (error) {
    await repo.removePhotoFile(path);
    if (error instanceof MutationError) return { status: "error", message: error.message };
    throw error;
  }

  refresh();
  return { status: "success", message: "Foto da anfitriã salva." };
}

/** Tira a foto da anfitriã (a seção passa a mostrar um bloco de cor). */
export async function removeHostPhoto(): Promise<FormState> {
  return attempt(async () => {
    const owner = await requireOwner();
    const repo = await siteRepository();
    const previous = (await repo.getSettings())?.host_photo_path ?? null;
    await repo.updateSettings(owner.id, { host_photo_path: null });
    if (previous) await repo.removePhotoFile(previous);
    refresh();
  }, "Foto removida.");
}

/** "Adicionar pergunta": entra no fim da lista. */
export async function addSiteFaq(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = faqFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);

  try {
    const owner = await requireOwner();
    const repo = await siteRepository();
    const faqs = await repo.listFaqs();
    const last = faqs.reduce((max, faq) => Math.max(max, faq.position), 0);
    await repo.insertFaq({ owner_id: owner.id, ...parsed.data, position: last + 1 });
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  return { status: "success", message: "Pergunta adicionada." };
}

/** Texto de uma pergunta. Use com `.bind(null, id)`. */
export async function updateSiteFaq(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isUuid(id)) return errorFormState(INVALID_ID_MESSAGE, formData);
  const parsed = faqFormSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalidFormState(parsed.error, formData);

  try {
    await (await siteRepository()).updateFaq(id, parsed.data);
  } catch (error) {
    if (error instanceof MutationError) return errorFormState(error.message, formData);
    throw error;
  }

  refresh();
  return { status: "success", message: "Pergunta salva." };
}

/** Setas ↑↓ das perguntas: troca de lugar com a vizinha. */
export async function moveSiteFaq(id: string, direction: "up" | "down"): Promise<FormState> {
  return attempt(async () => {
    assertIds(id);
    if (direction !== "up" && direction !== "down") throw new MutationError("Direção inválida.");
    const repo = await siteRepository();
    const faqs = await repo.listFaqs();
    // Todas as perguntas formam um grupo só (group: null).
    const order = movedOrder(
      faqs.map((faq) => ({ id: faq.id, group: null })),
      id,
      direction,
    );
    if (order) {
      await repo.reorderFaqs(order);
      refresh();
    }
  });
}

export async function deleteSiteFaq(id: string): Promise<FormState> {
  return attempt(async () => {
    assertIds(id);
    await (await siteRepository()).deleteFaq(id);
    refresh();
  }, "Pergunta removida.");
}
