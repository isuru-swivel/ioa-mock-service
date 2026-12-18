import { NextResponse } from "next/server";
import { redis, redisReady, txnKey } from "@/lib/redis";

export const dynamic = "force-dynamic";

// Control-plane view of what the app has stored (or you've seeded).
export async function GET(_req, ctx) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId, squadId } = await ctx.params;
  const raw = await redis.get(txnKey(matchId, squadId));
  const transactions = raw ? JSON.parse(raw) : [];
  return NextResponse.json({ matchId, squadId, count: transactions.length, transactions });
}

// Seed a scenario — REPLACES the stored set with exactly what's posted (unlike
// the app-facing route, which upserts). Use this to set up a known state.
export async function POST(req, ctx) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId, squadId } = await ctx.params;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body must be a JSON array of transactions" }, { status: 400 });
  }
  if (!Array.isArray(body)) {
    return NextResponse.json({ error: "Body must be a JSON array of transactions" }, { status: 400 });
  }

  await redis.set(txnKey(matchId, squadId), JSON.stringify(body));
  return NextResponse.json({ ok: true, count: body.length });
}

// Clear the stored set.
export async function DELETE(_req, ctx) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId, squadId } = await ctx.params;
  await redis.del(txnKey(matchId, squadId));
  return NextResponse.json({ ok: true });
}
