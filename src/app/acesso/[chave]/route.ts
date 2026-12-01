import { NextResponse, type NextRequest } from "next/server";

import {
  ACCESS_COOKIE,
  accessCookieOptions,
  accessGate,
  accessToken,
  BLOCKED_HEADERS,
  BLOCKED_HTML,
  safeEqual,
} from "@/lib/access-gate";

/**
 * Link secreto da dona: /acesso/<LOGIN_ACCESS_KEY>. Grava o cookie que libera a tela de
 * login neste aparelho e leva para o login. Chave errada (ou porta desligada): 404 neutro.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ chave: string }> },
) {
  const { chave } = await params;
  const gate = accessGate();
  if (!gate.key || !safeEqual(chave, gate.key)) {
    return new NextResponse(BLOCKED_HTML, { status: 404, headers: BLOCKED_HEADERS });
  }

  const response = NextResponse.redirect(new URL("/login", request.url));
  response.cookies.set(
    ACCESS_COOKIE,
    await accessToken(gate.key),
    accessCookieOptions(request.nextUrl.protocol === "https:"),
  );
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
