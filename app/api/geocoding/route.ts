import { NextResponse } from "next/server";
import {
  badParamsResponse,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/http";
import { geocodingQuerySchema } from "@/lib/validation/schemas";
import { searchLocations } from "@/services/geocoding";

export async function GET(request: Request) {
  const limited = enforceRateLimit(request);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const parsed = geocodingQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
    lang: searchParams.get("lang") ?? "vi",
    count: searchParams.get("count") ?? 7,
  });

  if (!parsed.success) {
    return badParamsResponse(
      parsed.error.issues[0]?.message ?? "Query must be at least 2 characters"
    );
  }

  try {
    const results = await searchLocations({
      query: parsed.data.q,
      lang: parsed.data.lang,
      count: parsed.data.count,
    });
    return NextResponse.json(
      { results },
      {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
