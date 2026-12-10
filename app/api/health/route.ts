import { NextResponse } from "next/server";
import { checkMongoHealth } from "@/lib/db/connection";
import { checkRedisHealth } from "@/lib/redis/client";

export async function GET() {
  const [mongo, redis] = await Promise.all([checkMongoHealth(), checkRedisHealth()]);
  const healthy = mongo;
  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      services: { mongo, redis },
      time: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
