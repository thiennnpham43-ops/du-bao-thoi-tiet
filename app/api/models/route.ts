import { NextResponse } from "next/server";
import {
  badParamsResponse,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/http";
import { coordQuerySchema } from "@/lib/validation/schemas";
import { fetchMultiModelComparison } from "@/services/models-provider";

export async function GET(request: Request) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = coordQuerySchema.safeParse({
    lat: searchParams.get("lat"),
    lon: searchParams.get("lon"),
    days: searchParams.get("days") ?? 7,
  });

  if (!parsed.success) {
    return badParamsResponse(
      parsed.error.issues[0]?.message ?? "Invalid coordinates"
    );
  }

  try {
    const data = await fetchMultiModelComparison({
      lat: parsed.data.lat,
      lon: parsed.data.lon,
      days: parsed.data.days,
    });
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
