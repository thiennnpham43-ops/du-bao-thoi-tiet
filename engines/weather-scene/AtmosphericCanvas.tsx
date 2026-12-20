"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  getGraphicsController,
  type GraphicsProfileSpec,
} from "@/engines/graphics/controller";
import type { AtmosphericSceneParams } from "@/engines/weather-scene/params";

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSunIntensity;
  uniform float uHorizonGlow;
  uniform float uFlash;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    float elev = clamp(dir.y, -0.2, 1.0);

    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, max(elev, 0.0)));
    col = mix(col, uZenith, smoothstep(0.24, 0.92, max(elev, 0.0)));

    if (elev < 0.0) {
      col = mix(uHorizon, uZenith * 0.45, smoothstep(0.0, -0.25, elev));
    }

    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 10.0) * 0.36 * uSunIntensity;
    float disc = smoothstep(0.9965, 0.9988, sunDot) * 1.15 * uSunIntensity;
    float horizonBand = pow(1.0 - abs(elev), 5.0) * uHorizonGlow * 0.28;

    col += uSunColor * (halo + disc + horizonBand);
    col += vec3(0.75, 0.84, 1.0) * uFlash * 0.42 * (0.4 + 0.6 * smoothstep(-0.1, 0.6, h));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CLOUD_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CLOUD_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDensity;
  uniform float uDarkening;
  uniform vec2 uWindDir;
  uniform vec3 uColorLight;
  uniform vec3 uColorShadow;
  uniform float uFlash;
  uniform float uSeed;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 centered = vUv - 0.5;
    float edgeFade = smoothstep(0.5, 0.14, length(centered * vec2(1.0, 1.35)));
    vec2 p = vUv * vec2(4.2, 2.6) + uSeed + uWindDir * uTime;
    float n1 = fbm(p);
    float n2 = fbm(p * 1.8 - uWindDir * uTime * 0.45 + 3.1);
    float n = n1 * 0.68 + n2 * 0.32;

    float threshold = mix(0.68, 0.22, clamp(uDensity, 0.0, 1.0));
    float alpha = smoothstep(threshold, threshold + 0.30, n) * edgeFade * mix(0.0, 0.9, clamp(uDensity, 0.0, 1.0));
    if (alpha < 0.01) discard;

    float lightSample = fbm(p + vec2(0.18, 0.16));
    float shade = clamp((n - lightSample) * 2.4 + 0.55 - uDarkening * 0.22, 0.0, 1.0);
    vec3 col = mix(uColorShadow, uColorLight, shade);
    col *= mix(1.0, 0.72, clamp(uDarkening, 0.0, 1.0));
    col += vec3(0.72, 0.82, 1.0) * uFlash * 0.55;

    gl_FragColor = vec4(col, alpha);
  }
`;

const SNOW_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aSpeed;
  attribute float aOffset;
  uniform float uTime;
  uniform float uPointScale;
  uniform float uWindDrift;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float span = 22.0;
    pos.y = mod(pos.y - uTime * aSpeed * 1.45, span) - 6.0;
    pos.x = mod(pos.x + uTime * uWindDrift + sin(uTime * 0.85 + aOffset) * 0.65 + 13.0, 26.0) - 13.0;
    pos.z += cos(uTime * 0.62 + aOffset * 1.3) * 0.4;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp(aSize * uPointScale / max(-mvPos.z, 1.0), 1.5, 11.0);
    vAlpha = smoothstep(26.0, 6.0, -mvPos.z) * 0.85;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SNOW_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.08, d) * vAlpha * uOpacity;
    gl_FragColor = vec4(0.93, 0.96, 1.0, alpha);
  }
`;

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  varying float vTwinkle;
  void main() {
    vTwinkle = 0.72 + 0.28 * sin(uTime * 1.3 + aPhase);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  varying float vTwinkle;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.05, d) * uOpacity * vTwinkle;
    gl_FragColor = vec4(0.92, 0.95, 1.0, a);
  }
`;

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type RainParticle = {
  x: number;
  y: number;
  z: number;
  speedMul: number;
  lenMul: number;
  thicknessMul: number;
  phase: number;
};

function createRainLayerParticles(
  count: number,
  seed: number,
  bounds: { xSpan: number; yMin: number; yMax: number; zMin: number; zMax: number }
): RainParticle[] {
  const rng = seededRand(seed);
  return new Array(count).fill(null).map(() => ({
    x: (rng() - 0.5) * bounds.xSpan,
    y: bounds.yMin + rng() * (bounds.yMax - bounds.yMin),
    z: bounds.zMin + rng() * (bounds.zMax - bounds.zMin),
    speedMul: 0.76 + rng() * 0.52,
    lenMul: 0.68 + rng() * 0.72,
    thicknessMul: 0.75 + rng() * 0.55,
    phase: rng() * Math.PI * 2,
  }));
}

function SkyAndAtmosphere({
  params,
  spec,
  paused,
  allowLightning,
}: {
  params: AtmosphericSceneParams;
  spec: GraphicsProfileSpec;
  paused: boolean;
  allowLightning: boolean;
}) {
  const { camera } = useThree();
  const flashRef = useRef(0);
  const nextLightningAtRef = useRef(4.5);
  const simTimeRef = useRef(0);

  const skyMeshRef = useRef<THREE.Mesh>(null);
  const cloudMesh0Ref = useRef<THREE.Mesh>(null);
  const cloudMesh1Ref = useRef<THREE.Mesh>(null);
  const cloudMesh2Ref = useRef<THREE.Mesh>(null);
  const starPointsRef = useRef<THREE.Points>(null);
  const nearRainRef = useRef<THREE.InstancedMesh>(null);
  const midRainRef = useRef<THREE.InstancedMesh>(null);
  const farRainRef = useRef<THREE.InstancedMesh>(null);
  const snowPointsRef = useRef<THREE.Points>(null);
  const fogRef = useRef<THREE.FogExp2>(null);
  const moonMeshRef = useRef<THREE.Mesh>(null);

  // Smoothly lerped rain controller parameters (decoupled from API refresh!)
  const smoothRainRef = useRef({
    density: params.rainVisual.density,
    fallVelocity: params.rainVisual.fallVelocity,
    windInfluence: params.rainVisual.windInfluence,
    streakLength: params.rainVisual.streakLength,
    nearOpacity: params.rainVisual.nearLayerOpacity,
    farOpacity: params.rainVisual.farLayerOpacity,
    cloudDarkening: params.rainVisual.cloudDarkening,
  });

  const paramsRef = useRef(params);
  const pausedRef = useRef(paused);
  const lightningRef = useRef(allowLightning);

  useEffect(() => {
    paramsRef.current = params;
    pausedRef.current = paused;
    lightningRef.current = allowLightning;
  }, [params, paused, allowLightning]);

  const scratch = useMemo(
    () => ({
      zenith: new THREE.Color(),
      mid: new THREE.Color(),
      horizon: new THREE.Color(),
      sunColor: new THREE.Color(),
      cloudLight: new THREE.Color(),
      cloudShadow: new THREE.Color(),
      fogColor: new THREE.Color(),
      sunDir: new THREE.Vector3(),
      windVec: new THREE.Vector2(),
      dummy: new THREE.Object3D(),
    }),
    []
  );

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        uniforms: {
          uZenith: { value: new THREE.Color("#0c3f7c") },
          uMid: { value: new THREE.Color("#1e6ab0") },
          uHorizon: { value: new THREE.Color("#7cb4df") },
          uSunColor: { value: new THREE.Color("#fff1d6") },
          uSunDir: { value: new THREE.Vector3(0.45, 0.35, -0.82).normalize() },
          uSunIntensity: { value: 0.8 },
          uHorizonGlow: { value: 0.4 },
          uFlash: { value: 0 },
        },
      }),
    []
  );

  const cloudMats = useMemo(
    () =>
      [1.3, 4.7, 9.2].map(
        (seed) =>
          new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            vertexShader: CLOUD_VERTEX_SHADER,
            fragmentShader: CLOUD_FRAGMENT_SHADER,
            uniforms: {
              uTime: { value: 0 },
              uDensity: { value: 0.45 },
              uDarkening: { value: 0 },
              uWindDir: { value: new THREE.Vector2(0.18, 0.04) },
              uColorLight: { value: new THREE.Color("#eef5fb") },
              uColorShadow: { value: new THREE.Color("#5c7a9b") },
              uFlash: { value: 0 },
              uSeed: { value: seed },
            },
          })
      ),
    []
  );

  const starData = useMemo(() => {
    const count = spec.starCount;
    const rng = seededRand(42);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = rng() * Math.PI * 0.45 + 0.06;
      const r = 46;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 4;
      positions[i * 3 + 2] = -Math.abs(r * Math.sin(phi) * Math.sin(theta)) - 2;
      sizes[i] = 1.4 + rng() * 2.1;
      phases[i] = rng() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
      },
    });
    return { geo, mat };
  }, [spec.starCount]);

  // Shared rain streak geometry + 3 depth-calibrated materials (only 3 draw calls total)
  const rainGeo = useMemo(() => new THREE.CylinderGeometry(0.017, 0.0085, 1, 4), []);
  const nearRainMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#e8f4ff",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    []
  );
  const midRainMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#c8e1fc",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    []
  );
  const farRainMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#9ec0e8",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    []
  );

  // Stable persistent particle pools across weather updates (only resize if profile changes)
  const nearItemsRef = useRef<RainParticle[]>([]);
  const midItemsRef = useRef<RainParticle[]>([]);
  const farItemsRef = useRef<RainParticle[]>([]);

  useEffect(() => {
    nearItemsRef.current = createRainLayerParticles(spec.nearRainCount, 101, {
      xSpan: 22,
      yMin: -5,
      yMax: 13,
      zMin: 1.0,
      zMax: 5.5,
    });
    midItemsRef.current = createRainLayerParticles(spec.midRainCount, 203, {
      xSpan: 32,
      yMin: -6,
      yMax: 16,
      zMin: -6.5,
      zMax: 0.8,
    });
    farItemsRef.current = createRainLayerParticles(spec.farRainCount, 307, {
      xSpan: 44,
      yMin: -6,
      yMax: 19,
      zMin: -17.0,
      zMax: -6.8,
    });
  }, [spec.nearRainCount, spec.midRainCount, spec.farRainCount]);

  const snowData = useMemo(() => {
    const count = spec.snowCount;
    const rng = seededRand(202);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const speeds = new Float32Array(count);
    const offsets = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * 26;
      positions[i * 3 + 1] = rng() * 22 - 4;
      positions[i * 3 + 2] = (rng() - 0.5) * 16 - 4;
      sizes[i] = 10 + rng() * 14;
      speeds[i] = 0.7 + rng() * 0.9;
      offsets[i] = rng() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute("aOffset", new THREE.BufferAttribute(offsets, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: SNOW_VERTEX_SHADER,
      fragmentShader: SNOW_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPointScale: { value: 18 },
        uWindDrift: { value: 0.4 },
        uOpacity: { value: 0 },
      },
    });
    return { geo, mat };
  }, [spec.snowCount]);

  useEffect(() => {
    return () => {
      skyMat.dispose();
      cloudMats.forEach((m) => m.dispose());
      starData.geo.dispose();
      starData.mat.dispose();
      rainGeo.dispose();
      nearRainMat.dispose();
      midRainMat.dispose();
      farRainMat.dispose();
      snowData.geo.dispose();
      snowData.mat.dispose();
    };
  }, [
    skyMat,
    cloudMats,
    starData,
    rainGeo,
    nearRainMat,
    midRainMat,
    farRainMat,
    snowData,
  ]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const p = paramsRef.current;
    const isPaused = pausedRef.current;

    if (!isPaused) {
      getGraphicsController().recordFrameTime(rawDelta * 1000);
      simTimeRef.current += dt;
    }

    const t = simTimeRef.current;
    const lerpAlpha = Math.min(1, dt * 2.2);

    // Smoothly interpolate visual rain parameters (600-1000ms target, crisp clearout)
    const sr = smoothRainRef.current;
    const rv = p.rainVisual;
    const rainAlpha = rv.density < sr.density ? Math.min(1, dt * 6.5) : lerpAlpha;
    sr.density = THREE.MathUtils.lerp(sr.density, rv.density, rainAlpha);
    if (rv.density === 0 && sr.density < 0.04) sr.density = 0;
    sr.fallVelocity = THREE.MathUtils.lerp(sr.fallVelocity, rv.fallVelocity, rainAlpha);
    sr.windInfluence = THREE.MathUtils.lerp(sr.windInfluence, rv.windInfluence, rainAlpha);
    sr.streakLength = THREE.MathUtils.lerp(sr.streakLength, rv.streakLength, rainAlpha);
    sr.nearOpacity = THREE.MathUtils.lerp(sr.nearOpacity, rv.nearLayerOpacity, rainAlpha);
    if (rv.nearLayerOpacity === 0 && sr.nearOpacity < 0.03) sr.nearOpacity = 0;
    sr.farOpacity = THREE.MathUtils.lerp(sr.farOpacity, rv.farLayerOpacity, rainAlpha);
    if (rv.farLayerOpacity === 0 && sr.farOpacity < 0.03) sr.farOpacity = 0;
    sr.cloudDarkening = THREE.MathUtils.lerp(sr.cloudDarkening, rv.cloudDarkening, lerpAlpha);

    // Controlled lightning
    if (!isPaused && lightningRef.current && p.hasLightning) {
      if (t >= nextLightningAtRef.current) {
        flashRef.current = 0.85;
        nextLightningAtRef.current = t + 5.2 + (Math.sin(t * 1.7) * 0.5 + 0.5) * 6.5;
      }
    }
    flashRef.current = Math.max(0, flashRef.current - dt * 3.4);

    scratch.zenith.set(p.skyZenith);
    scratch.mid.set(p.skyMid);
    scratch.horizon.set(p.skyHorizon);
    scratch.sunColor.set(p.sunColor);
    scratch.cloudLight.set(p.cloudColor);
    scratch.cloudShadow.set(p.cloudShadowColor);
    scratch.fogColor.set(p.fogColor);

    const elevRad = Math.max(-0.22, p.sunElevation * 1.15);
    const az = p.sunAzimuthRad;
    scratch.sunDir
      .set(
        Math.cos(elevRad) * Math.sin(az) * 0.65 + 0.25,
        Math.sin(elevRad) * 0.9 + 0.08,
        -Math.cos(elevRad) * Math.cos(az) * 0.85 - 0.35
      )
      .normalize();
    scratch.windVec.set(
      Math.cos(p.windAngleRad) * p.cloudSpeed * 22,
      Math.sin(p.windAngleRad) * p.cloudSpeed * 12
    );

    if (skyMeshRef.current) {
      const mat = skyMeshRef.current.material as THREE.ShaderMaterial;
      const su = mat.uniforms;
      (su.uZenith!.value as THREE.Color).lerp(scratch.zenith, lerpAlpha);
      (su.uMid!.value as THREE.Color).lerp(scratch.mid, lerpAlpha);
      (su.uHorizon!.value as THREE.Color).lerp(scratch.horizon, lerpAlpha);
      (su.uSunColor!.value as THREE.Color).lerp(scratch.sunColor, lerpAlpha);
      (su.uSunDir!.value as THREE.Vector3).lerp(scratch.sunDir, lerpAlpha).normalize();
      su.uSunIntensity!.value = THREE.MathUtils.lerp(
        su.uSunIntensity!.value as number,
        p.sunIntensity,
        lerpAlpha
      );
      su.uHorizonGlow!.value = THREE.MathUtils.lerp(
        su.uHorizonGlow!.value as number,
        p.horizonGlow,
        lerpAlpha
      );
      su.uFlash!.value = flashRef.current;
    }

    const cRefs = [cloudMesh0Ref.current, cloudMesh1Ref.current, cloudMesh2Ref.current];
    const layerDensities = [p.cloudHigh, p.cloudMid, p.cloudLow];
    const layerSpeedMul = [0.5, 0.85, 1.25];
    for (let i = 0; i < cRefs.length; i++) {
      const mesh = cRefs[i];
      if (!mesh) continue;
      const m = mesh.material as THREE.ShaderMaterial;
      m.uniforms.uTime!.value = t * (layerSpeedMul[i] ?? 1);
      m.uniforms.uDensity!.value = THREE.MathUtils.lerp(
        m.uniforms.uDensity!.value as number,
        layerDensities[i] ?? 0.3,
        lerpAlpha
      );
      m.uniforms.uDarkening!.value = sr.cloudDarkening;
      (m.uniforms.uWindDir!.value as THREE.Vector2).lerp(scratch.windVec, lerpAlpha);
      (m.uniforms.uColorLight!.value as THREE.Color).lerp(scratch.cloudLight, lerpAlpha);
      (m.uniforms.uColorShadow!.value as THREE.Color).lerp(scratch.cloudShadow, lerpAlpha);
      m.uniforms.uFlash!.value = flashRef.current;
    }

    if (starPointsRef.current) {
      const m = starPointsRef.current.material as THREE.ShaderMaterial;
      m.uniforms.uTime!.value = t;
      m.uniforms.uOpacity!.value = THREE.MathUtils.lerp(
        m.uniforms.uOpacity!.value as number,
        p.starOpacity,
        lerpAlpha
      );
    }

    if (moonMeshRef.current) {
      const mat = moonMeshRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, p.moonIntensity, lerpAlpha);
      moonMeshRef.current.visible = mat.opacity > 0.03;
    }

    if (fogRef.current) {
      fogRef.current.color.lerp(scratch.fogColor, lerpAlpha);
      fogRef.current.density = THREE.MathUtils.lerp(
        fogRef.current.density,
        p.fogDensity,
        lerpAlpha
      );
    }

    // Wind vector projected onto 3D scene lateral axis
    const windSign = Math.cos(p.windAngleRad) >= 0 ? 1 : -1;
    const windXVel = windSign * sr.windInfluence * 10.5;
    const slantAngle = Math.atan2(-windXVel, Math.max(8, sr.fallVelocity));

    const updateRainLayer = (
      mesh: THREE.InstancedMesh | null,
      items: RainParticle[],
      layerCfg: {
        opacity: number;
        speedFactor: number;
        lenFactor: number;
        thicknessFactor: number;
        xHalf: number;
        yMin: number;
        yMax: number;
      }
    ) => {
      if (!mesh || items.length === 0) return;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = layerCfg.opacity;
      mesh.visible = layerCfg.opacity > 0.015 && sr.density > 0.015;
      if (!mesh.visible) return;

      const baseVel = Math.max(6, sr.fallVelocity) * layerCfg.speedFactor;
      const baseLen = Math.max(0.28, sr.streakLength) * layerCfg.lenFactor;
      const activeCount = Math.floor(items.length * Math.min(1, sr.density));
      const spanX = layerCfg.xHalf * 2;
      const spanY = layerCfg.yMax - layerCfg.yMin;

      for (let i = 0; i < items.length; i++) {
        const item = items[i]!;
        if (!isPaused) {
          const dropVy = baseVel * item.speedMul;
          const dropVx = windXVel * (0.75 + 0.35 * Math.sin(t * 0.9 + item.phase));
          item.y -= dropVy * dt;
          item.x += dropVx * dt;
          if (item.y < layerCfg.yMin) {
            item.y += spanY;
          }
          if (item.x < -layerCfg.xHalf) item.x += spanX;
          else if (item.x > layerCfg.xHalf) item.x -= spanX;
        }
        const active = i < activeCount ? 1 : 0;
        scratch.dummy.position.set(item.x, item.y, item.z);
        scratch.dummy.rotation.set(0, 0, slantAngle);
        scratch.dummy.scale.set(
          active * item.thicknessMul * layerCfg.thicknessFactor,
          active * baseLen * item.lenMul,
          active * item.thicknessMul * layerCfg.thicknessFactor
        );
        scratch.dummy.updateMatrix();
        mesh.setMatrixAt(i, scratch.dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    // 3-depth-layer 3D rainfall: Near, Mid, Far
    updateRainLayer(nearRainRef.current, nearItemsRef.current, {
      opacity: Math.min(0.88, sr.nearOpacity * 1.15),
      speedFactor: 1.25,
      lenFactor: 1.28,
      thicknessFactor: 1.45,
      xHalf: 12,
      yMin: -5,
      yMax: 13,
    });
    updateRainLayer(midRainRef.current, midItemsRef.current, {
      opacity: Math.min(0.68, (sr.nearOpacity + sr.farOpacity) * 0.56),
      speedFactor: 1.0,
      lenFactor: 1.08,
      thicknessFactor: 1.1,
      xHalf: 17,
      yMin: -6,
      yMax: 16,
    });
    updateRainLayer(farRainRef.current, farItemsRef.current, {
      opacity: Math.min(0.5, sr.farOpacity * 1.12),
      speedFactor: 0.78,
      lenFactor: 0.88,
      thicknessFactor: 0.82,
      xHalf: 23,
      yMin: -6,
      yMax: 19,
    });

    if (snowPointsRef.current) {
      const m = snowPointsRef.current.material as THREE.ShaderMaterial;
      m.uniforms.uTime!.value = t;
      m.uniforms.uWindDrift!.value = windSign * Math.min(2.2, p.windSpeedKmh / 22);
      m.uniforms.uOpacity!.value = THREE.MathUtils.lerp(
        m.uniforms.uOpacity!.value as number,
        p.snowIntensity * 0.88,
        lerpAlpha
      );
    }

    if (!isPaused) {
      camera.lookAt(
        Math.sin(t * 0.11) * 0.22,
        2.6 + Math.cos(t * 0.09) * 0.1,
        -12
      );
    }
  });

  return (
    <>
      <fogExp2 ref={fogRef} attach="fog" args={[params.fogColor, params.fogDensity]} />
      <ambientLight intensity={0.45} color="#cbd9ec" />
      <directionalLight position={[10, 12, -8]} intensity={0.9} color={params.sunColor} />

      <mesh ref={skyMeshRef} material={skyMat} renderOrder={-10}>
        <sphereGeometry args={[58, 32, 24]} />
      </mesh>

      <points ref={starPointsRef} geometry={starData.geo} material={starData.mat} renderOrder={-5} />

      <mesh ref={moonMeshRef} position={[11, 9.2, -28]} visible={params.moonIntensity > 0.05}>
        <sphereGeometry args={[1.55, 24, 24]} />
        <meshStandardMaterial
          color="#dce9f9"
          emissive="#8fb3de"
          emissiveIntensity={0.42}
          roughness={0.85}
          transparent
          opacity={params.moonIntensity}
        />
      </mesh>

      <mesh ref={cloudMesh0Ref} position={[0, 11.5, -24]} rotation={[Math.PI * 0.42, 0, 0]} material={cloudMats[0]}>
        <planeGeometry args={[54, 28]} />
      </mesh>
      <mesh ref={cloudMesh1Ref} position={[-2, 7.6, -18]} rotation={[Math.PI * 0.44, 0, 0]} material={cloudMats[1]}>
        <planeGeometry args={[46, 24]} />
      </mesh>
      <mesh ref={cloudMesh2Ref} position={[2.5, 4.4, -12.5]} rotation={[Math.PI * 0.46, 0, 0]} material={cloudMats[2]}>
        <planeGeometry args={[38, 20]} />
      </mesh>

      {/* Near, Mid, and Far 3D rain layers */}
      {spec.nearRainCount > 0 ? (
        <instancedMesh
          ref={nearRainRef}
          args={[rainGeo, nearRainMat, spec.nearRainCount]}
          frustumCulled={false}
        />
      ) : null}
      {spec.midRainCount > 0 ? (
        <instancedMesh
          ref={midRainRef}
          args={[rainGeo, midRainMat, spec.midRainCount]}
          frustumCulled={false}
        />
      ) : null}
      {spec.farRainCount > 0 ? (
        <instancedMesh
          ref={farRainRef}
          args={[rainGeo, farRainMat, spec.farRainCount]}
          frustumCulled={false}
        />
      ) : null}

      {spec.snowCount > 0 ? (
        <points ref={snowPointsRef} geometry={snowData.geo} material={snowData.mat} frustumCulled={false} />
      ) : null}
    </>
  );
}

export function AtmosphericCanvas({
  params,
  spec,
  exploreMode,
  paused,
  hidden,
  allowLightning,
  onContextLost,
  onReady,
}: {
  params: AtmosphericSceneParams;
  spec: GraphicsProfileSpec;
  exploreMode: boolean;
  paused: boolean;
  hidden: boolean;
  allowLightning: boolean;
  onContextLost: (reason: string) => void;
  onReady?: () => void;
}) {
  const roRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    return () => {
      roRef.current?.disconnect();
      roRef.current = null;
    };
  }, []);

  return (
    <Canvas
      dpr={spec.dpr}
      camera={{ position: [0, 1.4, 8.2], fov: 50, near: 0.1, far: 100 }}
      gl={{
        antialias: spec.antialias,
        powerPreference: "high-performance",
        alpha: false,
      }}
      resize={{ scroll: false, debounce: { scroll: 50, resize: 0 } }}
      frameloop={hidden ? "never" : paused ? "demand" : "always"}
      onCreated={({ gl, setSize }) => {
        const handleLost = (e: Event) => {
          e.preventDefault();
          onContextLost("WebGL context lost");
        };
        gl.domElement.addEventListener("webglcontextlost", handleLost, false);
        const parent = gl.domElement.parentElement;
        if (parent) {
          const sync = () => {
            const w = Math.max(1, parent.clientWidth);
            const h = Math.max(1, parent.clientHeight);
            setSize(w, h);
          };
          sync();
          roRef.current?.disconnect();
          const ro = new ResizeObserver(sync);
          ro.observe(parent);
          roRef.current = ro;
        }
        onReady?.();
      }}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
    >
      <SkyAndAtmosphere
        params={params}
        spec={spec}
        paused={paused || hidden}
        allowLightning={allowLightning}
      />
      {exploreMode ? (
        <OrbitControls
          enablePan={false}
          enableDamping
          dampingFactor={0.06}
          minDistance={5}
          maxDistance={15}
          minPolarAngle={Math.PI * 0.28}
          maxPolarAngle={Math.PI * 0.62}
          minAzimuthAngle={-Math.PI * 0.35}
          maxAzimuthAngle={Math.PI * 0.35}
        />
      ) : null}
    </Canvas>
  );
}
