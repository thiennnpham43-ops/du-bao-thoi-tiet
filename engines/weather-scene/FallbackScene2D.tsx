"use client";

import type { AtmosphericSceneParams } from "@/engines/weather-scene/params";

/**
 * Lightweight atmospheric 2D fallback / loading poster rendered when WebGL is
 * unavailable, in Eco mode, or before the 3D scene chunk finishes hydrating.
 */
export function FallbackScene2D({
  params,
}: {
  params: AtmosphericSceneParams;
}) {
  const isNight = params.dayPhase === "night" || params.dayPhase === "dusk";
  const sunTopPct = Math.max(12, Math.min(76, 68 - params.sunElevation * 52));
  const cloudOpacity = Math.max(
    0.15,
    Math.min(0.88, (params.cloudLow * 0.55 + params.cloudMid * 0.45) * 0.95)
  );

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: `linear-gradient(180deg, ${params.skyZenith} 0%, ${params.skyMid} 54%, ${params.skyHorizon} 100%)`,
      }}
      aria-hidden="true"
    >
      {/* Stars at night */}
      {params.starOpacity > 0.08 ? (
        <svg
          className="absolute inset-0 h-full w-full"
          style={{ opacity: params.starOpacity * 0.85 }}
          viewBox="0 0 800 360"
          preserveAspectRatio="xMidYMid slice"
        >
          {[
            [60, 42, 1.2], [140, 28, 0.9], [230, 68, 1.5], [320, 35, 1.0],
            [420, 52, 1.3], [510, 22, 0.8], [610, 64, 1.4], [690, 38, 1.1],
            [745, 76, 0.9], [115, 108, 0.8], [285, 120, 1.1], [468, 98, 0.9],
            [565, 126, 1.2], [658, 104, 0.8], [760, 134, 1.0], [185, 82, 0.7],
            [372, 86, 1.0], [492, 66, 1.1], [728, 16, 1.2], [44, 118, 0.9],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#eef4fb" opacity={0.7 + (i % 3) * 0.1} />
          ))}
        </svg>
      ) : null}

      {/* Sun or Moon disc */}
      {isNight ? (
        <div
          className="absolute right-[16%] h-14 w-14 rounded-full"
          style={{
            top: "20%",
            background:
              "radial-gradient(circle at 38% 36%, #f8fbff 0%, #c8dcf5 62%, rgba(200,220,245,0.08) 100%)",
            boxShadow: `0 0 42px rgba(180,212,255,${0.25 * params.moonIntensity})`,
            opacity: Math.max(0.25, params.moonIntensity),
          }}
        />
      ) : (
        <div
          className="absolute right-[18%] h-24 w-24 -translate-y-1/2 rounded-full transition-all duration-700"
          style={{
            top: `${sunTopPct}%`,
            background: `radial-gradient(circle, ${params.sunColor} 0%, rgba(255,220,170,0.45) 36%, rgba(255,220,170,0) 74%)`,
            opacity: Math.max(0.2, params.sunIntensity),
          }}
        />
      )}

      {/* Layered atmospheric cloud silhouettes */}
      <svg
        className="absolute bottom-0 left-0 right-0 h-[72%] w-full transition-opacity duration-700"
        style={{ opacity: cloudOpacity }}
        viewBox="0 0 1200 320"
        preserveAspectRatio="none"
      >
        <path
          d="M0,210 C150,150 280,190 420,160 C580,125 710,185 880,150 C1020,122 1120,165 1200,140 L1200,320 L0,320 Z"
          fill={params.cloudShadowColor}
          opacity="0.45"
        />
        <path
          d="M0,245 C190,195 320,235 520,205 C690,180 860,230 1040,195 C1120,180 1165,190 1200,185 L1200,320 L0,320 Z"
          fill={params.cloudColor}
          opacity="0.22"
        />
      </svg>

      {/* Subtle rain/snow static streaks for fallback */}
      {params.rainIntensity > 0.1 ? (
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "repeating-linear-gradient(106deg, transparent 0px, transparent 36px, rgba(165,205,255,0.45) 37px, transparent 38px)",
          }}
        />
      ) : null}
    </div>
  );
}
