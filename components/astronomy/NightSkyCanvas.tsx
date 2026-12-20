"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

function MoonAndStars({
  moonPhase,
  starVisibility,
  paused,
}: {
  moonPhase: number;
  starVisibility: number;
  paused: boolean;
}) {
  const starRef = useRef<THREE.Points>(null);

  const starGeo = useMemo(() => {
    const count = 420;
    const pos = new Float32Array(count * 3);
    let seed = 777;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < count; i++) {
      const r = 18 + rand() * 8;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => {
    return () => {
      starGeo.dispose();
    };
  }, [starGeo]);

  useFrame((_, rawDelta) => {
    if (starRef.current && !paused) {
      starRef.current.rotation.y += Math.min(rawDelta, 0.05) * 0.012;
    }
  });

  // Sun angle relative to moon camera view matches exact lunar phase (0 = new, 0.5 = full)
  const phaseAngle = moonPhase * Math.PI * 2;
  const sunX = Math.sin(phaseAngle) * 8;
  const sunZ = -Math.cos(phaseAngle) * 8;

  return (
    <>
      <ambientLight intensity={0.07} color="#6b8ab8" />
      <directionalLight position={[sunX, 1.2, sunZ]} intensity={2.4} color="#f5f8ff" />

      <mesh>
        <sphereGeometry args={[1.35, 48, 36]} />
        <meshStandardMaterial color="#cfd7e3" roughness={0.94} metalness={0.02} />
      </mesh>

      <points ref={starRef} geometry={starGeo}>
        <pointsMaterial
          color="#dce9ff"
          size={0.08}
          transparent
          opacity={Math.max(0.18, starVisibility)}
          sizeAttenuation
        />
      </points>

      <OrbitControls enablePan={false} enableZoom={false} enableDamping />
    </>
  );
}

export function NightSkyCanvas({
  moonPhase,
  starVisibility,
  paused,
}: {
  moonPhase: number;
  starVisibility: number;
  paused: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.2, 4.6], fov: 45 }}
      gl={{ antialias: true }}
      className="h-full w-full"
    >
      <color attach="background" args={["#040812"]} />
      <MoonAndStars moonPhase={moonPhase} starVisibility={starVisibility} paused={paused} />
    </Canvas>
  );
}
