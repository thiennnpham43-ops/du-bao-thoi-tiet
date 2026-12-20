import { NextResponse } from "next/server";
import { checkRateLimit, ServiceError } from "@/services/data-cache";
import type { ApiErrorBody } from "@/types/weather";

export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() ?? "unknown";
  return request.headers.get("x-real-ip") ?? "local";
}

export function enforceRateLimit(request: Request): NextResponse<ApiErrorBody> | null {
  const ip = getClientIp(request);
  const check = checkRateLimit(ip);
  if (!check.allowed) {
    return NextResponse.json<ApiErrorBody>(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau ít giây.",
          retryable: true,
        },
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.max(1, Math.ceil((check.resetAt - Date.now()) / 1000))),
        },
      }
    );
  }
  return null;
}

export function handleRouteError(err: unknown): NextResponse<ApiErrorBody> {
  if (err instanceof ServiceError) {
    return NextResponse.json<ApiErrorBody>(
      {
        error: {
          code: err.code,
          message: err.message,
          retryable: err.retryable,
        },
      },
      { status: err.status }
    );
  }
  return NextResponse.json<ApiErrorBody>(
    {
      error: {
        code: "UPSTREAM_ERROR",
        message: "Internal service error while fetching weather data.",
        retryable: true,
      },
    },
    { status: 500 }
  );
}

export function badParamsResponse(message: string): NextResponse<ApiErrorBody> {
  return NextResponse.json<ApiErrorBody>(
    {
      error: {
        code: "INVALID_PARAMS",
        message,
        retryable: false,
      },
    },
    { status: 400 }
  );
}
