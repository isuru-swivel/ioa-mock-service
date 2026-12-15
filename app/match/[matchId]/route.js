import { NextResponse } from "next/server";
import { redis, redisReady, matchKey } from "@/lib/redis";
import { reconstruct } from "@/lib/logic";

export const dynamic = "force-dynamic"; // never cache — the clock ticks per request

// The endpoint the app-under-test polls.
export async function GET(_req, ctx) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId } = await ctx.params;
  const raw = await redis.get(matchKey(matchId));
  if (!raw) return NextResponse.json({ error: "No match loaded", matchId }, { status: 404 });
  return NextResponse.json(reconstruct(JSON.parse(raw)));
}
