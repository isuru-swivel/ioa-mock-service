import { NextResponse } from "next/server";
import { redis, redisReady, matchKey } from "@/lib/redis";
import { newSession } from "@/lib/logic";

export const dynamic = "force-dynamic";

const SDP_API_URL = process.env.SDP_API_URL || "https://api.afl.championdata.io/v1";

// Fetch the real match from SDP and seed a session.
export async function POST(req) {
  if (!(await redisReady())) return NextResponse.json({ error: "Redis not connected" }, { status: 503 });
  const { matchId, token } = await req.json().catch(() => ({}));
  if (!matchId) return NextResponse.json({ error: "matchId is required" }, { status: 400 });
  if (!token) return NextResponse.json({ error: "Auth token is required" }, { status: 400 });

  const url = `${SDP_API_URL}/matches/${matchId}`;
  let sdpRes;
  try {
    sdpRes = await fetch(url, {
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    });
  } catch (e) {
    return NextResponse.json({ error: `Could not reach SDP: ${e.message}`, url }, { status: 502 });
  }
  if (!sdpRes.ok) {
    const body = await sdpRes.text().catch(() => "");
    return NextResponse.json(
      { error: `SDP ${sdpRes.status} ${sdpRes.statusText}`, url, body: body.slice(0, 500) },
      { status: sdpRes.status }
    );
  }

  const base = await sdpRes.json();
  const id = base?.id ?? matchId;
  await redis.set(matchKey(id), JSON.stringify(newSession(base)));
  return NextResponse.json({
    ok: true,
    matchId: id,
    summary: { id: base.id, name: base.name, code: base.code, venue: base.venue?.name, status: base.status },
  });
}
