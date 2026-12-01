import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import {
  ACCESS_COOKIE,
  accessCookieOptions,
  accessGate,
  accessToken,
  BLOCKED_HEADERS,
  BLOCKED_HTML,
  hasAccess,
} from "@/lib/access-gate";
import { env } from "@/lib/env";
import { isOpenPath, isPublicPath } from "@/lib/public-paths";
import type { Database } from "@/types/database";

/**
 * Renova a sessão do Supabase a cada requisição e protege as rotas do app.
 * Segue o padrão oficial do @supabase/ssr: não coloque lógica entre
 * createServerClient e getUser(), senão a sessão pode expirar aleatoriamente.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Porta do app: sem login e sem o cookie do link de acesso, o app "não existe" (404),
  // inclusive a tela de login. Só a página pública e as rotas abertas respondem.
  const gate = accessGate();
  const cookie = request.cookies.get(ACCESS_COOKIE)?.value;
  const allowed = gate.key !== null && (await hasAccess(cookie, gate.key));
  if (gate.enabled && !user && !allowed && !isOpenPath(pathname)) {
    return new NextResponse(BLOCKED_HTML, { status: 404, headers: BLOCKED_HEADERS });
  }

  if (!user && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && pathname === "/login") {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl);
  }

  // Dona logada sem o cookie (ex.: entrou antes da porta existir): grava o acesso
  // neste aparelho, para a tela de login abrir quando a sessão vencer.
  if (user && gate.key && !allowed) {
    response.cookies.set(
      ACCESS_COOKIE,
      await accessToken(gate.key),
      accessCookieOptions(request.nextUrl.protocol === "https:"),
    );
  }

  return response;
}
