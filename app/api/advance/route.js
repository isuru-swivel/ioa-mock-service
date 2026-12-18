import { NextResponse } from "next/server";
import { redis, redisReady, matchKey } from "@/lib/redis";
import { advance, reconstruct, STATE_DEFS } from "@/lib/logic";

export const dynamic = "force-dynamic";

// Advance to a state (Confirm / Q1 / QT / ...).
export async function POST(req) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId, state } = await req.json().catch(() => ({}));
  if (!STATE_DEFS[state]) return NextResponse.json({ error: `Unknown state: ${state}` }, { status: 400 });

  const raw = await redis.get(matchKey(matchId));
  if (!raw) return NextResponse.json({ error: "No match loaded — fetch it first", matchId }, { status: 404 });

  const next = advance(JSON.parse(raw), state);
  await redis.set(matchKey(matchId), JSON.stringify(next));
  return NextResponse.json({ ok: true, matchId, state, blob: reconstruct(next) });
}
