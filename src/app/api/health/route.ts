import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";

export async function GET() {
  try {
    const env = getPublicEnv();
    const response = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { status: "degraded", auth: response.status },
        { status: 503 },
      );
    }

    return NextResponse.json({
      status: "ok",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
