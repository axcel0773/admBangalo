import "server-only";

import { createClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Cliente anônimo SEM cookies, só com a chave anon: usado pela página pública (/reservar).
 * Não enxerga sessão nenhuma; o visitante só chega aos dados pelas funções
 * public_site e public_site_busy (security definer, liberadas para anon).
 */
export function createSupabasePublicClient() {
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export type PublicDbClient = ReturnType<typeof createSupabasePublicClient>;
