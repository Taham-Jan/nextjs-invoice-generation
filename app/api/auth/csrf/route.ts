import { NextResponse } from "next/server";
import { createCsrfToken, setCsrfCookie } from "@/lib/auth/cookies";

/** Refresh the signed double-submit token before a public login submission. */
export function GET() {
  const response = NextResponse.json({ success: true, data: null });
  response.headers.set("Cache-Control", "no-store, max-age=0");
  setCsrfCookie(response, createCsrfToken());
  return response;
}
