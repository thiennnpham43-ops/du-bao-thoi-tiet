import { NextResponse } from "next/server";
import { APP_CONFIG } from "@/config/app";
import { generateWeatherInsights } from "@/engines/insight-engine";
import { calculateOutdoorScore } from "@/engines/scoring-engine";
import {
  badParamsResponse,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/http";
import { coordQuerySchema } from "@/lib/validation/schemas";
import { fetchAirQuality } from "@/services/air-provider";
import { fetchWeatherForecast } from "@/services/weather-provider";

export async function GET(request: Request) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = coordQuerySchema.safeParse({
    lat: searchParams.get("lat"),
    lon: searchParams.get("lon"),
    name: searchParams.get("name") ?? undefined,
  });
  const langParam = searchParams.get("lang") === "en" ? "en" : "vi";

  if (!parsed.success) {
    return badParamsResponse(
      parsed.error.issues[0]?.message ?? "Invalid coordinates"
    );
  }

  try {
    const [weatherRes, aqRes] = await Promise.allSettled([
      fetchWeatherForecast({
        lat: parsed.data.lat,
        lon: parsed.data.lon,
        name: parsed.data.name,
        days: 3,
      }),
      fetchAirQuality({
        lat: parsed.data.lat,
        lon: parsed.data.lon,
      }),
    ]);

    if (weatherRes.status === "rejected") {
      return handleRouteError(weatherRes.reason);
    }

    const airQuality = aqRes.status === "fulfilled" ? aqRes.value.current : null;
    const insights = generateWeatherInsights({
      weather: weatherRes.value,
      airQuality,
      thresholds: APP_CONFIG.defaultThresholds,
      locale: langParam,
    });
    const outdoorScore = calculateOutdoorScore({
      weather: weatherRes.value,
      airQuality,
      locale: langParam,
    });

    return NextResponse.json(
      {
        insights,
        outdoorScore,
        partialAirQuality: aqRes.status === "rejected",
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
