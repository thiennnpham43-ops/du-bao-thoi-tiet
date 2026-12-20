"use client";

import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  createCloudLayerTexture,
  createEarthSurfaceTexture,
  getSunDirectionVector,
  latLonToVector3,
  vector3ToLatLon,
} from "@/engines/globe/earthTexture";
import type { LocationRef } from "@/types/weather";

export type GlobeMarkerDatum = {
  location: LocationRef;
  label: string;
  color: string;
  valueText: string;
  selected: boolean;
};

const ATMOSPHERE_VERT = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ATMOSPHERE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vNormal;
  void main() {
    float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
    gl_FragColor = vec4(uColor, clamp(intensity, 0.0, 0.85));
  }
`;

/**
 * Renders a crisp HTML label for a city marker and uses dot-product hemisphere
 * culling so back-side cities smoothly fade/hide without Drei's blending occluder
 * slicing front-side labels into slivers.
 */
function CityMarker({
  datum,
  onSelect,
}: {
  datum: GlobeMarkerDatum;
  onSelect: (loc: LocationRef) => void;
}) {
  const pos = useMemo(
    () => latLonToVector3(datum.location.latitude, datum.location.longitude, 2.045),
    [datum.location.latitude, datum.location.longitude]
  );
  const normal = useMemo(() => pos.clone().normalize(), [pos]);
  const btnRef = useRef<HTMLButtonElement>(null);
  const dirRef = useRef(new THREE.Vector3());

  useFrame(({ camera }) => {
    const el = btnRef.current;
    if (!el) return;
    dirRef.current.copy(camera.position).normalize();
    const dot = normal.dot(dirRef.current);
    const visible = dot > 0.22;
    el.style.opacity = visible ? String(Math.min(1, (dot - 0.22) * 3.5)) : "0";
    el.style.pointerEvents = visible ? "auto" : "none";
  });

  const labelShift: [number, number] =
    datum.location.id === "seoul-kr"
      ? [-26, -14]
      : datum.location.id === "tokyo-jp"
      ? [22, 10]
      : [0, 0];

  return (
    <group position={[pos.x, pos.y, pos.z]}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onSelect(datum.location);
        }}
      >
        <sphereGeometry args={[datum.selected ? 0.058 : 0.038, 16, 16]} />
        <meshBasicMaterial color={datum.color} />
      </mesh>
      {datum.selected || datum.valueText ? (
        <Html position={[0, 0.09, 0]} center zIndexRange={[10, 0]}>
          <button
            ref={btnRef}
            type="button"
            onClick={() => onSelect(datum.location)}
            className="whitespace-nowrap rounded-md border border-white/25 bg-[#070d17]/92 px-2 py-0.5 font-mono text-[11px] font-medium leading-tight text-white shadow-lg transition-colors hover:border-sky-400 hover:bg-[#0d192e]"
            style={{
              opacity: 0,
              transform: `translate(${labelShift[0]}px, ${labelShift[1]}px)`,
            }}
          >
            {datum.label}{" "}
            {datum.valueText ? (
              <span className="text-sky-300">{datum.valueText}</span>
            ) : null}
          </button>
        </Html>
      ) : null}
    </group>
  );
}

function GlobeScene({
  markers,
  showClouds,
  showAtmosphere,
  focusTarget,
  resetSignal,
  paused,
  onSelectMarker,
  onPickCoordinate,
}: {
  markers: GlobeMarkerDatum[];
  showClouds: boolean;
  showAtmosphere: boolean;
  focusTarget: LocationRef | null;
  resetSignal: number;
  paused: boolean;
  onSelectMarker: (loc: LocationRef) => void;
  onPickCoordinate: (lat: number, lon: number) => void;
}) {
  const { camera } = useThree();
  const cloudsRef = useRef<THREE.Mesh>(null);
  const desiredCamRef = useRef<THREE.Vector3 | null>(null);
  const sunPos = useMemo(() => getSunDirectionVector(new Date()), []);

  const earthTex = useMemo(() => createEarthSurfaceTexture(), []);
  const cloudTex = useMemo(() => createCloudLayerTexture(), []);
  const atmosMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_VERT,
        fragmentShader: ATMOSPHERE_FRAG,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uColor: { value: new THREE.Color("#38bdf8") },
        },
      }),
    []
  );

  useEffect(() => {
    return () => {
      earthTex.dispose();
      cloudTex.dispose();
      atmosMat.dispose();
    };
  }, [earthTex, cloudTex, atmosMat]);

  useEffect(() => {
    if (!focusTarget) return;
    desiredCamRef.current = latLonToVector3(
      focusTarget.latitude,
      focusTarget.longitude,
      5.4
    );
  }, [focusTarget]);

  useEffect(() => {
    if (resetSignal === 0) return;
    desiredCamRef.current = latLonToVector3(16.0, 106.0, 6.2);
  }, [resetSignal]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (cloudsRef.current && showClouds && !paused) {
      cloudsRef.current.rotation.y += dt * 0.015;
    }
    if (desiredCamRef.current) {
      camera.position.lerp(desiredCamRef.current, Math.min(1, dt * 3.2));
      camera.lookAt(0, 0, 0);
      if (camera.position.distanceTo(desiredCamRef.current) < 0.04) {
        desiredCamRef.current = null;
      }
    }
  });

  const handleGlobeClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const { lat, lon } = vector3ToLatLon(e.point);
    onPickCoordinate(lat, lon);
  };

  return (
    <>
      <ambientLight intensity={0.42} color="#9ec2ea" />
      <directionalLight position={[sunPos.x, sunPos.y, sunPos.z]} intensity={1.7} color="#fff7eb" />
      <directionalLight position={[-sunPos.x, -sunPos.y, -sunPos.z]} intensity={0.18} color="#4f74a3" />

      <mesh onClick={handleGlobeClick}>
        <sphereGeometry args={[2, 64, 48]} />
        <meshStandardMaterial map={earthTex} roughness={0.82} metalness={0.08} />
      </mesh>

      {showClouds ? (
        <mesh ref={cloudsRef}>
          <sphereGeometry args={[2.03, 48, 32]} />
          <meshStandardMaterial map={cloudTex} transparent opacity={0.7} depthWrite={false} />
        </mesh>
      ) : null}

      {showAtmosphere ? (
        <mesh scale={1.11} material={atmosMat}>
          <sphereGeometry args={[2, 48, 32]} />
        </mesh>
      ) : null}

      {markers.map((m) => (
        <CityMarker key={m.location.id} datum={m} onSelect={onSelectMarker} />
      ))}

      <OrbitControls
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
        minDistance={3.0}
        maxDistance={9.0}
        onStart={() => {
          desiredCamRef.current = null;
        }}
      />
    </>
  );
}

export function EarthCanvas(props: {
  markers: GlobeMarkerDatum[];
  showClouds: boolean;
  showAtmosphere: boolean;
  focusTarget: LocationRef | null;
  resetSignal: number;
  paused: boolean;
  onSelectMarker: (loc: LocationRef) => void;
  onPickCoordinate: (lat: number, lon: number) => void;
  onContextLost: () => void;
}) {
  const initialPos = latLonToVector3(16.0, 106.0, 5.8);
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [initialPos.x, initialPos.y, initialPos.z], fov: 44, near: 0.1, far: 100 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          props.onContextLost();
        });
      }}
      className="h-full w-full"
    >
      <color attach="background" args={["#050a14"]} />
      <GlobeScene
        markers={props.markers}
        showClouds={props.showClouds}
        showAtmosphere={props.showAtmosphere}
        focusTarget={props.focusTarget}
        resetSignal={props.resetSignal}
        paused={props.paused}
        onSelectMarker={props.onSelectMarker}
        onPickCoordinate={props.onPickCoordinate}
      />
    </Canvas>
  );
}
