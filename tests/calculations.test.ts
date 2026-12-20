import { describe, expect, it } from "vitest";
import { getWmoDescriptor, isPrecipitationCode } from "@/config/wmo";
import {
  computeSolarContext,
  estimateSkyVisibility,
  getMoonPhaseLabel,
} from "@/lib/calculations/astronomy";
import {
  convertPrecip,
  convertPressure,
  convertTemp,
  convertVisibility,
  convertWind,
  degreesToCompass,
  rollingAverage,
  shortestAngleDelta,
} from "@/lib/calculations/units";
import {
  extractClockHHMM,
  formatCoordinates,
  parseProviderLocalTimeToUtcMs,
} from "@/lib/time/timezone";

describe("WMO weather code mapping", () => {
  it("maps standard WMO codes accurately", () => {
    expect(getWmoDescriptor(0).state).toBe("clear");
    expect(getWmoDescriptor(3).state).toBe("overcast");
    expect(getWmoDescriptor(45).state).toBe("fog");
    expect(getWmoDescriptor(65).state).toBe("heavy_rain");
    expect(getWmoDescriptor(75).state).toBe("snow");
    expect(getWmoDescriptor(95).hasLightning).toBe(true);
    expect(getWmoDescriptor(99).state).toBe("thunderstorm");
  });

  it("handles null and unknown codes safely without crashing", () => {
    expect(getWmoDescriptor(null).code).toBe(-1);
    expect(getWmoDescriptor(999).code).toBe(-1);
    expect(isPrecipitationCode(61)).toBe(true);
    expect(isPrecipitationCode(0)).toBe(false);
    expect(isPrecipitationCode(null)).toBe(false);
  });
});

describe("Unit conversions and null preservation", () => {
  it("converts temperature, wind, precip, pressure, visibility", () => {
    expect(convertTemp(0, "f")).toBeCloseTo(32, 3);
    expect(convertTemp(100, "f")).toBeCloseTo(212, 3);
    expect(convertTemp(null, "f")).toBeNull();

    expect(convertWind(36, "ms")).toBeCloseTo(10, 3);
    expect(convertWind(null, "mph")).toBeNull();

    expect(convertPrecip(25.4, "in")).toBeCloseTo(1, 3);
    expect(convertPressure(1013.25, "inhg")).toBeCloseTo(29.92, 2);
    expect(convertVisibility(10000, "km")).toBeCloseTo(10, 3);
    expect(convertVisibility(null, "mi")).toBeNull();
  });

  it("converts wind degrees to compass labels and picks shortest rotation", () => {
    expect(degreesToCompass(0, "en")).toBe("N");
    expect(degreesToCompass(90, "en")).toBe("E");
    expect(degreesToCompass(225, "en")).toBe("SW");
    expect(degreesToCompass(90, "vi")).toBe("Đ");
    expect(degreesToCompass(null, "vi")).toBeNull();

    // Shortest angle across the 350° -> 10° boundary must be +20°, not -340°
    expect(shortestAngleDelta(350, 10)).toBeCloseTo(20, 5);
    expect(shortestAngleDelta(10, 350)).toBeCloseTo(-20, 5);
    expect(shortestAngleDelta(0, 180)).toBeCloseTo(180, 5);
  });

  it("rollingAverage preserves null slots and real spikes", () => {
    const out = rollingAverage([10, null, 20, 30, 40], 3);
    expect(out[1]).toBeNull();
    expect(out[3]).toBeCloseTo(30, 3);
  });
});

describe("Timezone parsing and formatting", () => {
  it("converts provider local timestamps with explicit UTC offset", () => {
    // 2026-12-20T15:00 at GMT+7 (+25200s) equals 2026-12-20T08:00:00Z
    const utcMs = parseProviderLocalTimeToUtcMs("2026-12-20T15:00", 25200);
    expect(new Date(utcMs).toISOString()).toBe("2026-12-20T08:00:00.000Z");

    // Negative offset (New York EST -18000s)
    const nyUtc = parseProviderLocalTimeToUtcMs("2026-12-20T08:00", -18000);
    expect(new Date(nyUtc).toISOString()).toBe("2026-12-20T13:00:00.000Z");
  });

  it("extracts HH:mm clock and formats coordinates cleanly", () => {
    expect(extractClockHHMM("2026-12-20T06:15")).toBe("06:15");
    expect(extractClockHHMM(null)).toBe("—");
    expect(formatCoordinates(21.0246, 105.8412)).toBe("21.025°N, 105.841°E");
  });
});

describe("Solar and lunar astronomy", () => {
  it("places Hanoi noon sun high in the sky and midnight well below horizon", () => {
    const noonUtc = new Date("2026-06-21T05:00:00Z"); // 12:00 GMT+7
    const midnightUtc = new Date("2026-06-21T17:00:00Z"); // 00:00 GMT+7

    const noon = computeSolarContext(noonUtc, 21.0285, 105.8542);
    const midnight = computeSolarContext(midnightUtc, 21.0285, 105.8542);

    expect(noon.altitudeDeg).toBeGreaterThan(70);
    expect(noon.dayPhase).toBe("noon");
    expect(midnight.altitudeDeg).toBeLessThan(-35);
    expect(midnight.dayPhase).toBe("night");
    expect(getMoonPhaseLabel(0.5, "en")).toBe("Full Moon");
    expect(getMoonPhaseLabel(0.0, "vi")).toBe("Trăng mới");
  });

  it("returns unavailable sky visibility when cloud cover is missing", () => {
    expect(
      estimateSkyVisibility({ cloudCover: null, moonFraction: 0.4, visibilityM: 10000 })
    ).toEqual({ score: null, rating: "unavailable" });
    expect(
      estimateSkyVisibility({ cloudCover: 5, moonFraction: 0.05, visibilityM: 20000 }).rating
    ).toBe("excellent");
  });
});
