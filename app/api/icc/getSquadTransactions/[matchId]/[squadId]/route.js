import { NextResponse } from "next/server";
import { redis, redisReady, txnKey } from "@/lib/redis";

export const dynamic = "force-dynamic";

// Mirrors the real ICC GET. Returns the accumulated SquadTransaction[] the app
// restores from. Point the app's TRANSACTION_API_URL at .../api/icc.
export async function GET(_req, ctx) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId, squadId } = await ctx.params;
  const raw = await redis.get(txnKey(matchId, squadId));
  return NextResponse.json(raw ? JSON.parse(raw) : []);
}
