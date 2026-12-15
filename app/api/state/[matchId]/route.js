import { NextResponse } from "next/server";
import { redis, redisReady, matchKey } from "@/lib/redis";
import { reconstruct } from "@/lib/logic";

export const dynamic = "force-dynamic";

// Current state (for the panel).
export async function GET(_req, ctx) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId } = await ctx.params;
  const raw = await redis.get(matchKey(matchId));
  if (!raw) return NextResponse.json({ loaded: false, matchId });
  const session = JSON.parse(raw);
  return NextResponse.json({
    loaded: true,
    matchId,
    state: session.state,
    summary: { id: session.base?.id, name: session.base?.name, venue: session.base?.venue?.name },
    blob: reconstruct(session),
  });
}

// Clear a match.
export async function DELETE(_req, ctx) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId } = await ctx.params;
  await redis.del(matchKey(matchId));
  return NextResponse.json({ ok: true });
}
