import "server-only";

import type { IsoDate } from "@/lib/dates";
import { assertMutation, MutationError } from "@/lib/supabase/errors";
import type { PublicDbClient } from "@/lib/supabase/public";
import { unwrap, unwrapList } from "@/lib/supabase/result";
import type { DbClient } from "@/lib/supabase/server";
import type { Json, Tables, TablesInsert, TablesUpdate } from "@/types/database";

import { SITE_PHOTO_BUCKET } from "../photo";

/** Leitura pública: serve tanto o cliente anônimo quanto o da dona logada (prévia). */
type SiteReader = PublicDbClient | DbClient;

export type SiteSettingsRow = Tables<"site_settings">;
export type SitePhotoRow = Tables<"site_photos">;
export type SiteFaqRow = Tables<"site_faqs">;

/** Dados da página (JSON cru de public_site) ou null se desligada/inexistente. */
export async function fetchPublicSite(
  db: SiteReader,
  slug: string,
  preview: boolean,
): Promise<Json | null> {
  const result = await (db as PublicDbClient).rpc("public_site", {
    p_slug: slug,
    p_preview: preview,
  });
  if (result.error) return unwrap(result, "Carregar a página pública");
  return result.data;
}

/** Períodos ocupados (reservas e bloqueios) dos bangalôs da página. */
export async function fetchBusyRanges(
  db: SiteReader,
  slug: string,
  from: IsoDate,
  to: IsoDate,
  preview: boolean,
): Promise<{ chalet_id: string; starts_on: string; ends_on: string }[]> {
  const result = await (db as PublicDbClient).rpc("public_site_busy", {
    p_slug: slug,
    p_from: from,
    p_to: to,
    p_preview: preview,
  });
  return unwrapList(result, "Carregar as datas ocupadas");
}

/** URL pública da foto (bucket público; não faz chamada de rede). */
export function publicPhotoUrl(db: SiteReader, path: string): string {
  return (db as PublicDbClient).storage.from(SITE_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Funções da dona (Configurações › Página do site). O RLS limita ao próprio dono. */
export function createSiteRepository(db: DbClient) {
  return {
    async getSettings(): Promise<SiteSettingsRow | null> {
      const result = await db.from("site_settings").select("*").maybeSingle();
      if (result.error) return unwrap(result, "Buscar a página do site");
      return result.data;
    },

    async upsertSettings(input: TablesInsert<"site_settings">): Promise<void> {
      const result = await db.from("site_settings").upsert(input, { onConflict: "owner_id" });
      assertMutation(result, "Não foi possível salvar a página do site.");
    },

    /**
     * Grava só os campos informados da configuração (comodidades, regras, anfitriã, extras).
     * A linha nasce no cartão de contato; sem ela, não há onde gravar.
     */
    async updateSettings(ownerId: string, input: TablesUpdate<"site_settings">): Promise<void> {
      const result = await db
        .from("site_settings")
        .update(input)
        .eq("owner_id", ownerId)
        .select("owner_id");
      assertMutation(result, "Não foi possível salvar a página do site.");
      if (!result.data || result.data.length === 0) {
        throw new MutationError("Salve primeiro o contato da página, no começo desta tela.");
      }
    },

    async listFaqs(): Promise<SiteFaqRow[]> {
      const result = await db.from("site_faqs").select("*").order("position").order("created_at");
      return unwrapList(result, "Listar as perguntas frequentes");
    },

    async insertFaq(input: TablesInsert<"site_faqs">): Promise<void> {
      const result = await db.from("site_faqs").insert(input);
      assertMutation(result, "Não foi possível salvar a pergunta.");
    },

    async updateFaq(id: string, input: TablesUpdate<"site_faqs">): Promise<void> {
      const result = await db.from("site_faqs").update(input).eq("id", id).select("id");
      assertMutation(result, "Não foi possível salvar a pergunta.");
      if (!result.data || result.data.length === 0) {
        throw new MutationError("Pergunta não encontrada.");
      }
    },

    async deleteFaq(id: string): Promise<void> {
      const result = await db.from("site_faqs").delete().eq("id", id);
      assertMutation(result, "Não foi possível remover a pergunta.");
    },

    /** Grava a ordem (position = índice) das perguntas informadas. */
    async reorderFaqs(ids: string[]): Promise<void> {
      for (const [index, id] of ids.entries()) {
        const result = await db.from("site_faqs").update({ position: index }).eq("id", id);
        assertMutation(result, "Não foi possível mudar a ordem das perguntas.");
      }
    },

    async listPhotos(): Promise<SitePhotoRow[]> {
      const result = await db.from("site_photos").select("*").order("position").order("created_at");
      return unwrapList(result, "Listar fotos do site");
    },

    async findPhoto(id: string): Promise<SitePhotoRow | null> {
      const result = await db.from("site_photos").select("*").eq("id", id).maybeSingle();
      if (result.error) return unwrap(result, "Buscar foto do site");
      return result.data;
    },

    async insertPhoto(input: TablesInsert<"site_photos">): Promise<void> {
      const result = await db.from("site_photos").insert(input);
      assertMutation(result, "Não foi possível salvar a foto.");
    },

    async updatePhoto(id: string, input: TablesUpdate<"site_photos">): Promise<void> {
      const result = await db.from("site_photos").update(input).eq("id", id).select("id");
      assertMutation(result, "Não foi possível salvar a foto.");
      if (!result.data || result.data.length === 0) throw new MutationError("Foto não encontrada.");
    },

    /** Tira a capa atual (só pode haver uma) e marca a nova. */
    async setHero(id: string): Promise<void> {
      const cleared = await db.from("site_photos").update({ is_hero: false }).eq("is_hero", true);
      assertMutation(cleared, "Não foi possível trocar a capa.");
      await this.updatePhoto(id, { is_hero: true });
    },

    async deletePhoto(id: string): Promise<void> {
      const result = await db.from("site_photos").delete().eq("id", id);
      assertMutation(result, "Não foi possível remover a foto.");
    },

    /** Grava a ordem (position = índice) das fotos informadas. */
    async reorderPhotos(ids: string[]): Promise<void> {
      for (const [index, id] of ids.entries()) {
        const result = await db.from("site_photos").update({ position: index }).eq("id", id);
        assertMutation(result, "Não foi possível mudar a ordem das fotos.");
      }
    },

    async removePhotoFile(path: string): Promise<void> {
      await db.storage.from(SITE_PHOTO_BUCKET).remove([path]);
    },

    photoUrl(path: string): string {
      return publicPhotoUrl(db, path);
    },
  };
}

export type SiteRepository = ReturnType<typeof createSiteRepository>;
