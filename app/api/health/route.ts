import { NextResponse } from "next/server";
import { checkMongoHealth } from "@/lib/db/connection";
import { checkRedisHealth } from "@/lib/redis/client";

export async function GET() {
  const [mongo, redis] = await Promise.all([checkMongoHealth(), checkRedisHealth()]);
  const healthy = mongo && redis;
  return NextResponse.json(
    {
      status: healthy ? "ok" : "unavailable",
    },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
