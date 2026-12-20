import { NextResponse } from "next/server";
import {
  badParamsResponse,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/http";
import { coordQuerySchema } from "@/lib/validation/schemas";
import { fetchWeatherForecast } from "@/services/weather-provider";

export async function GET(request: Request) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = coordQuerySchema.safeParse({
    lat: searchParams.get("lat"),
    lon: searchParams.get("lon"),
    name: searchParams.get("name") ?? undefined,
    country: searchParams.get("country") ?? undefined,
    admin1: searchParams.get("admin1") ?? undefined,
    days: searchParams.get("days") ?? undefined,
  });

  if (!parsed.success) {
    return badParamsResponse(
      parsed.error.issues[0]?.message ?? "Invalid coordinates"
    );
  }

  try {
    const data = await fetchWeatherForecast(parsed.data);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
