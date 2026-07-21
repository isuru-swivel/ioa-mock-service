import { NextResponse } from "next/server";
import { STATE_ORDER, STATE_DEFS } from "@/lib/logic";

export async function GET() {
  return NextResponse.json({ order: STATE_ORDER, defs: STATE_DEFS });
}
