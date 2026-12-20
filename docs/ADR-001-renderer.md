# ADR-001: Atmospheric & Globe 3D Renderer Architecture

- **Status:** Accepted
- **Date:** 2026-12-20
- **Repository Baseline:** `next@16.5.3`, `react@19.3.1`, `three@0.187.0`, `@react-three/fiber@9.8.2`, `@react-three/drei@10.7.9`, `maplibre-gl@6.23.0`

## Context

ATMOS renders three real-time WebGL surfaces:
1. **Main Atmospheric Hero Scene** (`engines/weather-scene/`): Rayleigh/Mie sky dome shader, 3-layer FBM procedural clouds, 3-depth instanced rain system, snow shader points, atmospheric fog, controlled lightning, and optional foreground glass rain overlay.
2. **Interactive 3D Earth Globe** (`engines/globe/`): Natural Earth surface texture, UTC day/night terminator, cloud shell, Fresnel atmosphere rim, and live Open-Meteo city markers.
3. **Astronomy Night Sky** (`components/astronomy/NightSkyCanvas.tsx`): Phase-accurate 3D Moon and starfield.
4. **Radar & Map** (`components/maps/RadarMapCenter.tsx`): MapLibre GL JS v6 WebGL2 vector basemap + RainViewer observed radar raster overlay.

We evaluated whether to stay on **Three.js `WebGLRenderer` (WebGL 2) + GLSL + React Three Fiber**, or migrate to **Three.js `WebGPURenderer` + TSL (Three Shading Language)**.

## Comparative Evaluation Matrix

| Criterion | Three.js `WebGLRenderer` (WebGL 2) + GLSL + R3F | Three.js `WebGPURenderer` + TSL | MapLibre GL JS v6 |
|---|---|---|---|
| **Browser compatibility** | Universal across Chrome, Edge, Firefox, Safari 15+ (desktop & mobile) | Partial: Safari & Firefox WebGPU support still varies by OS/driver; headless/VM webviews often lack WebGPU adapters | WebGL 2 across all modern desktop & mobile browsers |
| **Mobile compatibility** | Mature on iOS Safari & Android Chrome; predictable DPR & context-loss handling | Inconsistent GPU adapter availability on mid-range Android & older iOS | Mature mobile touch/pinch gestures & tile worker |
| **React 19 / R3F compatibility** | Native synchronous setup in `@react-three/fiber@9.8.2` + `@react-three/drei@10.7.9` | Requires async `renderer.init()` bootstrap and custom R3F `gl` factory; Drei helpers (`OrbitControls`, `Html`) assume synchronous WebGL assumptions | Imperative container mount in `useEffect`, zero React reconciliation overhead |
| **Shader compatibility** | Standard GLSL works cleanly across all ATMOS sky, FBM cloud, snow, star, and Fresnel shaders | Requires full rewrite of all 5 GLSL shaders to TSL node graphs; no direct GLSL reuse | Own MapLibre Style Spec shaders |
| **Migration complexity** | Zero breaking rewrite; incremental 3-layer instanced rain & stability upgrades fit cleanly | High: rewrites all 3 R3F canvases + shaders + async error paths | N/A (separate map engine) |
| **Bundle impact** | Already bundled (`three@0.187.0` ~170 KB gzipped, dynamically imported per route) | Adds `three/webgpu` + `three/tsl` runtime (~90–140 KB extra gzipped) and risks duplicate Three chunks if mixed | Dedicated route chunk on `/radar` + static `/maplibre-worker.js` |
| **Frame time** | `< 4 ms` CPU / `60 FPS` desktop on 3-layer instanced rain (< 15 draw calls total, zero shadow maps) | No measurable gain for < 3,000 instanced particles & 3 cloud planes; overhead comes from fill rate, not WebGL draw-call submission | Smooth 60 FPS map panning/zooming |
| **GPU memory** | Low & bounded (`< 25 MB` across buffers & procedural textures), explicit `dispose()` on unmount | Similar texture memory, higher pipeline compilation memory | Managed internally by MapLibre tile cache |
| **Fallback behavior** | Deterministic `webglcontextlost`, shader compile check, and instant 2D SVG/CSS `FallbackScene2D` | Must maintain a full WebGL2 fallback anyway, doubling code paths | Graceful tile/radar error states |
| **Maintenance cost** | Single well-understood shader & lifecycle path | High: dual backend maintenance (WebGPU + WebGL2 fallback) on fast-changing TSL APIs | Isolated to `RadarMapCenter.tsx` |

## Decision

1. **Retain Three.js `WebGLRenderer` (WebGL 2) + GLSL + React Three Fiber** for the Atmospheric Hero, 3D Earth, and Astronomy scenes, and **MapLibre GL JS v6** for the Radar Map.
2. **Do not migrate to `WebGPURenderer`/TSL yet.** Our scene uses < 15 draw calls and instanced buffers (`InstancedMesh` + `BufferGeometry` + custom GLSL), so WebGL 2 is not draw-call bound. Introducing an experimental dual renderer would add bundle weight and destabilize R3F 9 / Safari / mobile compatibility without measurable FPS benefit.
3. **Detect WebGPU capability in `MaxAutoGraphicsController`** (`navigator.gpu`) and expose it in developer diagnostics so future adoption can be gated on real telemetry.
4. **Harden the WebGL 2 path** with:
   - Centralized `MaxAutoGraphicsController` (`MAXIMUM` → `HIGH` → `BALANCED` → `LOW-POWER` → `FALLBACK`) using rolling frame-time windows, hysteresis, and cooldown.
   - Explicit shader compile verification (`gl.getShaderParameter` / WebGL error checks) and `webglcontextlost` recovery into `FallbackScene2D`.
   - Zero per-frame allocations, 3-depth instanced rain layers, and automatic render pausing when tab-hidden or scrolled out of view.

## Revisit Criteria

Re-evaluate `WebGPURenderer` + TSL only when:
- `@react-three/fiber` and `@react-three/drei` ship first-class stable async WebGPU support across Safari, Firefox, Chrome, iOS, and Android, AND
- ATMOS introduces GPU compute workloads (e.g., > 50,000 volumetric fluid/cloud-raymarching particles) that measurably exceed WebGL 2 frame budgets.
