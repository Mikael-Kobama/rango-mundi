import { NextRequest, NextResponse } from "next/server";
import { play } from "../../../lib/game";

// depende do dia e dos chutes: nunca pode ser cacheada
export const dynamic = "force-dynamic";

// Só pra testar "outros dias" em desenvolvimento: /api/play?at=2026-12-05T12:00:00-03:00
function clock(req: NextRequest): Date {
  const at = req.nextUrl.searchParams.get("at");
  if (process.env.NODE_ENV !== "production" && at && !Number.isNaN(Date.parse(at))) return new Date(at);
  return new Date();
}

const noStore = { headers: { "Cache-Control": "no-store" } };

export function GET(req: NextRequest) {
  return NextResponse.json(play([], clock(req)), noStore);
}

export async function POST(req: NextRequest) {
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "json inválido" }, { status: 400 });
  }
  const { guesses, number } = (body ?? {}) as { guesses?: unknown; number?: unknown };
  if (!Array.isArray(guesses) || guesses.length > 50) {
    return NextResponse.json({ error: "guesses deve ser uma lista" }, { status: 400 });
  }
  return NextResponse.json(
    play(guesses, clock(req), typeof number === "number" ? number : undefined),
    noStore,
  );
}
