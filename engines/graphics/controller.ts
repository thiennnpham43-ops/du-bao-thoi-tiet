import { APP_CONFIG } from "@/config/app";
import type { InternalGraphicsProfile } from "@/types/weather";

export type DeviceCapabilities = {
  webgl2Available: boolean;
  webgl1Available: boolean;
  webgpuAvailable: boolean;
  maxTextureSize: number;
  floatTexturesSupported: boolean;
  shaderCompileOk: boolean;
  devicePixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
  hardwareConcurrency: number;
  deviceMemoryGb: number | null;
  isMobileViewport: boolean;
  prefersReducedMotion: boolean;
  rendererName: string;
};

export type GraphicsProfileSpec = {
  profile: InternalGraphicsProfile;
  useWebGL: boolean;
  dpr: [number, number];
  antialias: boolean;
  nearRainCount: number;
  midRainCount: number;
  farRainCount: number;
  snowCount: number;
  starCount: number;
  cloudOctaves: number;
  allowGlassTrails: boolean;
  maxSplashDrops: number;
};

export const GRAPHICS_PROFILE_SPECS: Record<
  InternalGraphicsProfile,
  GraphicsProfileSpec
> = {
  MAXIMUM: {
    profile: "MAXIMUM",
    useWebGL: true,
    dpr: [1, 2],
    antialias: true,
    nearRainCount: 340,
    midRainCount: 460,
    farRainCount: 380,
    snowCount: 640,
    starCount: 700,
    cloudOctaves: 5,
    allowGlassTrails: true,
    maxSplashDrops: 54,
  },
  HIGH: {
    profile: "HIGH",
    useWebGL: true,
    dpr: [1, 1.5],
    antialias: true,
    nearRainCount: 240,
    midRainCount: 320,
    farRainCount: 260,
    snowCount: 460,
    starCount: 480,
    cloudOctaves: 4,
    allowGlassTrails: true,
    maxSplashDrops: 38,
  },
  BALANCED: {
    profile: "BALANCED",
    useWebGL: true,
    dpr: [1, 1.25],
    antialias: false,
    nearRainCount: 150,
    midRainCount: 200,
    farRainCount: 140,
    snowCount: 280,
    starCount: 320,
    cloudOctaves: 3,
    allowGlassTrails: false,
    maxSplashDrops: 26,
  },
  "LOW-POWER": {
    profile: "LOW-POWER",
    useWebGL: true,
    dpr: [1, 1],
    antialias: false,
    nearRainCount: 90,
    midRainCount: 110,
    farRainCount: 0,
    snowCount: 140,
    starCount: 180,
    cloudOctaves: 3,
    allowGlassTrails: false,
    maxSplashDrops: 14,
  },
  FALLBACK: {
    profile: "FALLBACK",
    useWebGL: false,
    dpr: [1, 1],
    antialias: false,
    nearRainCount: 0,
    midRainCount: 0,
    farRainCount: 0,
    snowCount: 0,
    starCount: 0,
    cloudOctaves: 0,
    allowGlassTrails: false,
    maxSplashDrops: 0,
  },
};

export type GraphicsDiagnostics = {
  currentProfile: InternalGraphicsProfile;
  targetProfile: InternalGraphicsProfile;
  initialProfile: InternalGraphicsProfile;
  avgFrameMs: number | null;
  avgFps: number | null;
  sampleCount: number;
  activeSceneCount: number;
  tabVisible: boolean;
  degradationReason: string | null;
  capabilities: DeviceCapabilities;
  lastTransitionAtMs: number | null;
  transitions: Array<{
    from: InternalGraphicsProfile;
    to: InternalGraphicsProfile;
    reason: string;
    atMs: number;
  }>;
};

const LADDER = APP_CONFIG.graphicsPolicy.profileLadder;

export function probeDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === "undefined") {
    return {
      webgl2Available: false,
      webgl1Available: false,
      webgpuAvailable: false,
      maxTextureSize: 0,
      floatTexturesSupported: false,
      shaderCompileOk: false,
      devicePixelRatio: 1,
      viewportWidth: 1440,
      viewportHeight: 900,
      hardwareConcurrency: 4,
      deviceMemoryGb: null,
      isMobileViewport: false,
      prefersReducedMotion: false,
      rendererName: "ssr",
    };
  }

  let webgl2Available = false;
  let webgl1Available = false;
  let maxTextureSize = 0;
  let floatTexturesSupported = false;
  let shaderCompileOk = false;
  let rendererName = "unavailable";

  try {
    const canvas = document.createElement("canvas");
    const gl2 = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false });
    const gl = gl2 ?? canvas.getContext("webgl");
    if (gl) {
      webgl2Available = Boolean(gl2);
      webgl1Available = true;
      maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) ?? 0);
      floatTexturesSupported = Boolean(
        gl2
          ? gl2.getExtension("EXT_color_buffer_float") || gl2.getExtension("OES_texture_float_linear")
          : gl.getExtension("OES_texture_float")
      );
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        rendererName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "WebGL");
      } else {
        rendererName = webgl2Available ? "WebGL2" : "WebGL1";
      }

      // Controlled micro shader compile test
      const vs = gl.createShader(gl.VERTEX_SHADER);
      if (vs) {
        gl.shaderSource(vs, "attribute vec3 p;void main(){gl_Position=vec4(p,1.0);}");
        gl.compileShader(vs);
        shaderCompileOk = Boolean(gl.getShaderParameter(vs, gl.COMPILE_STATUS));
        gl.deleteShader(vs);
      }
      const loseExt = gl.getExtension("WEBGL_lose_context");
      loseExt?.loseContext();
    }
  } catch {
    webgl2Available = false;
    webgl1Available = false;
    shaderCompileOk = false;
  }

  const webgpuAvailable =
    typeof navigator !== "undefined" &&
    "gpu" in navigator &&
    Boolean((navigator as Navigator & { gpu?: unknown }).gpu);

  const viewportWidth = window.innerWidth || 1440;
  const viewportHeight = window.innerHeight || 900;
  const dpr = window.devicePixelRatio || 1;
  const cores = navigator.hardwareConcurrency || 4;
  const mem =
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null;
  const prefersReducedMotion =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;

  return {
    webgl2Available,
    webgl1Available,
    webgpuAvailable,
    maxTextureSize,
    floatTexturesSupported,
    shaderCompileOk,
    devicePixelRatio: dpr,
    viewportWidth,
    viewportHeight,
    hardwareConcurrency: cores,
    deviceMemoryGb: mem,
    isMobileViewport: viewportWidth < 768,
    prefersReducedMotion,
    rendererName,
  };
}

/**
 * Selects the highest appropriate initial profile automatically — zero user setup required.
 */
export function selectInitialGraphicsProfile(
  caps: DeviceCapabilities
): InternalGraphicsProfile {
  if ((!caps.webgl2Available && !caps.webgl1Available) || !caps.shaderCompileOk) {
    return "FALLBACK";
  }

  // Known software/low-end rasterizer or severely constrained hardware
  const lowerRenderer = caps.rendererName.toLowerCase();
  const isSoftwareRasterizer =
    lowerRenderer.includes("swiftshader") ||
    lowerRenderer.includes("llvmpipe") ||
    lowerRenderer.includes("software");

  if (caps.maxTextureSize > 0 && caps.maxTextureSize < 2048) {
    return "LOW-POWER";
  }

  if (caps.isMobileViewport) {
    if (
      (caps.deviceMemoryGb !== null && caps.deviceMemoryGb <= 2) ||
      caps.hardwareConcurrency <= 2
    ) {
      return "LOW-POWER";
    }
    return caps.webgl2Available && !isSoftwareRasterizer ? "HIGH" : "BALANCED";
  }

  if (
    (caps.deviceMemoryGb !== null && caps.deviceMemoryGb <= 2) ||
    caps.hardwareConcurrency <= 2
  ) {
    return "BALANCED";
  }

  if (isSoftwareRasterizer) {
    return "HIGH";
  }

  return caps.webgl2Available && caps.maxTextureSize >= 4096 ? "MAXIMUM" : "HIGH";
}

type Listener = () => void;

/**
 * Centralized MAX AUTO graphics controller.
 * Manages rolling frame times, hysteresis, cooldowns, degradation order,
 * shader/context-loss fallback, and active scene lifecycle for the entire app.
 */
export class MaxAutoGraphicsController {
  private caps: DeviceCapabilities;
  private initialProfile: InternalGraphicsProfile;
  private currentProfile: InternalGraphicsProfile;
  private targetProfile: InternalGraphicsProfile;
  private samples: number[] = [];
  private activeScenes = new Set<string>();
  private tabVisible = true;
  private lastTransitionAtMs: number | null = null;
  private consecutiveRecoveryWindows = 0;
  private degradationReason: string | null = null;
  private transitions: GraphicsDiagnostics["transitions"] = [];
  private listeners = new Set<Listener>();
  private totalRecordedFrames = 0;
  private cachedSnapshot: GraphicsDiagnostics | null = null;

  constructor(capabilities?: DeviceCapabilities) {
    this.caps = capabilities ?? probeDeviceCapabilities();
    this.initialProfile = selectInitialGraphicsProfile(this.caps);
    this.currentProfile = this.initialProfile;
    this.targetProfile = this.initialProfile;
    if (this.initialProfile === "FALLBACK") {
      this.degradationReason = !this.caps.webgl1Available
        ? "WebGL unavailable"
        : "Shader compilation check failed";
    }
  }

  private emit(): void {
    this.cachedSnapshot = null;
    for (const fn of this.listeners) fn();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSpec(): GraphicsProfileSpec {
    return GRAPHICS_PROFILE_SPECS[this.currentProfile];
  }

  getProfile(): InternalGraphicsProfile {
    return this.currentProfile;
  }

  registerScene(sceneId: string): () => void {
    this.activeScenes.add(sceneId);
    this.emit();
    return () => {
      this.activeScenes.delete(sceneId);
      this.emit();
    };
  }

  setTabVisible(visible: boolean): void {
    if (this.tabVisible === visible) return;
    this.tabVisible = visible;
    if (!visible) {
      // Clear partial frame samples across hidden tab suspension so resume never causes false downgrade
      this.samples = [];
    }
    this.emit();
  }

  reportFatalRendererFailure(reason: string, nowMs = Date.now()): void {
    if (this.currentProfile === "FALLBACK") return;
    const prev = this.currentProfile;
    this.currentProfile = "FALLBACK";
    this.targetProfile = "FALLBACK";
    this.degradationReason = reason;
    this.lastTransitionAtMs = nowMs;
    this.transitions.push({ from: prev, to: "FALLBACK", reason, atMs: nowMs });
    this.emit();
  }

  /**
   * Feeds measured frame delta (ms) into the rolling window.
   * Requires sustained poor performance across minSamplesForChange frames +
   * cooldown before stepping down one profile rung. Single spikes are ignored.
   */
  recordFrameTime(frameMs: number, nowMs = Date.now()): InternalGraphicsProfile {
    if (!this.tabVisible || this.currentProfile === "FALLBACK") {
      return this.currentProfile;
    }
    if (!Number.isFinite(frameMs) || frameMs <= 0) return this.currentProfile;

    const policy = APP_CONFIG.graphicsPolicy;
    // Ignore isolated pause/GC spikes above maxSingleSampleMs
    if (frameMs > policy.maxSingleSampleMs) return this.currentProfile;

    this.samples.push(frameMs);
    this.totalRecordedFrames += 1;
    if (this.samples.length > policy.rollingWindowFrames) {
      this.samples.shift();
    }
    if (this.totalRecordedFrames === 1 || this.totalRecordedFrames % 30 === 0) {
      this.emit();
    }

    if (this.samples.length < policy.minSamplesForChange) {
      return this.currentProfile;
    }

    if (
      this.lastTransitionAtMs !== null &&
      nowMs - this.lastTransitionAtMs < policy.transitionCooldownMs
    ) {
      return this.currentProfile;
    }

    const avg =
      this.samples.reduce((sum, v) => sum + v, 0) / this.samples.length;
    const curIdx = LADDER.indexOf(this.currentProfile);
    const initialIdx = LADDER.indexOf(this.initialProfile);

    // Sustained overload -> step down ONE rung (never straight to FALLBACK unless already LOW-POWER)
    if (avg > policy.downgradeFrameMs && curIdx < LADDER.length - 1) {
      const nextProfile = LADDER[curIdx + 1]!;
      this.consecutiveRecoveryWindows = 0;
      const reason = `Sustained frame time ${avg.toFixed(1)} ms (> ${policy.downgradeFrameMs} ms)`;
      this.transitions.push({
        from: this.currentProfile,
        to: nextProfile,
        reason,
        atMs: nowMs,
      });
      this.currentProfile = nextProfile;
      this.targetProfile = nextProfile;
      this.degradationReason = reason;
      this.lastTransitionAtMs = nowMs;
      this.samples = [];
      this.emit();
      return this.currentProfile;
    }

    // Sustained smooth recovery -> gradually restore toward initialProfile after N full windows
    if (avg < policy.upgradeFrameMs && curIdx > initialIdx) {
      this.consecutiveRecoveryWindows += 1;
      if (this.consecutiveRecoveryWindows >= policy.upgradeConfirmWindows) {
        const nextProfile = LADDER[curIdx - 1]!;
        const reason = `Sustained recovery ${avg.toFixed(1)} ms (< ${policy.upgradeFrameMs} ms)`;
        this.transitions.push({
          from: this.currentProfile,
          to: nextProfile,
          reason,
          atMs: nowMs,
        });
        this.currentProfile = nextProfile;
        this.targetProfile = nextProfile;
        this.degradationReason = curIdx - 1 === initialIdx ? null : this.degradationReason;
        this.lastTransitionAtMs = nowMs;
        this.consecutiveRecoveryWindows = 0;
        this.samples = [];
        this.emit();
      } else {
        // Consume window before confirming next recovery window
        this.samples = [];
      }
      return this.currentProfile;
    }

    this.consecutiveRecoveryWindows = 0;
    return this.currentProfile;
  }

  getDiagnostics(): GraphicsDiagnostics {
    if (this.cachedSnapshot) return this.cachedSnapshot;
    const avgFrameMs =
      this.samples.length > 0
        ? Number(
            (
              this.samples.reduce((a, b) => a + b, 0) / this.samples.length
            ).toFixed(1)
          )
        : null;
    const avgFps =
      avgFrameMs !== null && avgFrameMs > 0
        ? Math.min(120, Math.round(1000 / avgFrameMs))
        : null;

    this.cachedSnapshot = {
      currentProfile: this.currentProfile,
      targetProfile: this.targetProfile,
      initialProfile: this.initialProfile,
      avgFrameMs,
      avgFps,
      sampleCount: this.samples.length,
      activeSceneCount: this.activeScenes.size,
      tabVisible: this.tabVisible,
      degradationReason: this.degradationReason,
      capabilities: this.caps,
      lastTransitionAtMs: this.lastTransitionAtMs,
      transitions: [...this.transitions],
    };
    return this.cachedSnapshot;
  }
}

const GLOBAL_CTRL_KEY = "__atmosMaxAutoGraphicsController__";

export function getGraphicsController(): MaxAutoGraphicsController {
  const g = globalThis as Record<string, unknown>;
  if (!(g[GLOBAL_CTRL_KEY] instanceof MaxAutoGraphicsController)) {
    g[GLOBAL_CTRL_KEY] = new MaxAutoGraphicsController();
  }
  return g[GLOBAL_CTRL_KEY] as MaxAutoGraphicsController;
}
