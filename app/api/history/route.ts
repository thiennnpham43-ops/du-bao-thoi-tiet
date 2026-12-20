import { NextResponse } from "next/server";
import {
  badParamsResponse,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/http";
import { historyQuerySchema } from "@/lib/validation/schemas";
import { fetchHistoricalWeather } from "@/services/weather-provider";

export async function GET(request: Request) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = historyQuerySchema.safeParse({
    lat: searchParams.get("lat"),
    lon: searchParams.get("lon"),
    start: searchParams.get("start") ?? "",
    end: searchParams.get("end") ?? "",
  });

  if (!parsed.success) {
    return badParamsResponse(
      parsed.error.issues[0]?.message ?? "Invalid historical query parameters"
    );
  }

  try {
    const data = await fetchHistoricalWeather({
      lat: parsed.data.lat,
      lon: parsed.data.lon,
      startDate: parsed.data.start,
      endDate: parsed.data.end,
    });
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=43200, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
