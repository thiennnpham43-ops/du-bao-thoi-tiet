import { NextResponse } from "next/server";
import {
  badParamsResponse,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/http";
import { coordQuerySchema } from "@/lib/validation/schemas";
import { fetchAirQuality } from "@/services/air-provider";

export async function GET(request: Request) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = coordQuerySchema.safeParse({
    lat: searchParams.get("lat"),
    lon: searchParams.get("lon"),
  });

  if (!parsed.success) {
    return badParamsResponse(
      parsed.error.issues[0]?.message ?? "Invalid coordinates"
    );
  }

  try {
    const data = await fetchAirQuality({
      lat: parsed.data.lat,
      lon: parsed.data.lon,
    });
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
