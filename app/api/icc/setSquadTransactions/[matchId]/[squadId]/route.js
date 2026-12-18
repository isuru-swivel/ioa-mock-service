import { NextResponse } from "next/server";
import { redis, redisReady, txnKey } from "@/lib/redis";
import { mergeTransactions } from "@/lib/txn-store";

export const dynamic = "force-dynamic";

// Mirrors the real ICC POST. The app posts a delta (the transactions for the
// current action); we upsert them by transactionId into the stored set. The real
// API returns no body and the app ignores it on success — we return the merged
// set so direct testing is inspectable.
export async function POST(req, ctx) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId, squadId } = await ctx.params;

  let incoming;
  try {
    incoming = await req.json();
  } catch {
    return NextResponse.json({ error: "Body must be a JSON array of transactions" }, { status: 400 });
  }
  if (!Array.isArray(incoming)) {
    return NextResponse.json({ error: "Body must be a JSON array of transactions" }, { status: 400 });
  }

  const key = txnKey(matchId, squadId);
  const raw = await redis.get(key);
  const merged = mergeTransactions(raw ? JSON.parse(raw) : [], incoming);
  await redis.set(key, JSON.stringify(merged));
  return NextResponse.json(merged);
}
