import { NextResponse } from "next/server";
import { redisReady } from "@/lib/redis";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    redis: await redisReady(),
    sdp: process.env.SDP_API_URL || "https://api.afl.championdata.io/v1",
  });
}
