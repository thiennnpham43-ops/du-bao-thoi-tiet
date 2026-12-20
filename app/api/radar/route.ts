import { NextResponse } from "next/server";
import { enforceRateLimit, handleRouteError } from "@/lib/api/http";
import { fetchRadarManifest } from "@/services/radar-provider";

export async function GET(request: Request) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;

  try {
    const manifest = await fetchRadarManifest();
    return NextResponse.json(manifest, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
