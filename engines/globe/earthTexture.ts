import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import countriesAtlas from "world-atlas/countries-110m.json";
import * as THREE from "three";

type CountryFeatureCollection = GeoJSON.FeatureCollection;

/**
 * Generates an equirectangular world surface texture directly from bundled
 * Natural Earth public-domain coastlines (`world-atlas/countries-110m.json`).
 * Zero external image dependencies, crisp borders, and accurate lat/lon mapping.
 */
export function createEarthSurfaceTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Deep oceanic gradient with bathymetry feel
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
    oceanGrad.addColorStop(0, "#10233d");
    oceanGrad.addColorStop(0.2, "#0c1d36");
    oceanGrad.addColorStop(0.5, "#09182e");
    oceanGrad.addColorStop(0.8, "#0c1d36");
    oceanGrad.addColorStop(1, "#132946");
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, width, height);

    // Graticule lines every 30°
    ctx.strokeStyle = "rgba(120, 175, 225, 0.11)";
    ctx.lineWidth = 1;
    for (let lon = -180; lon <= 180; lon += 30) {
      const x = ((lon + 180) / 360) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = ((90 - lat) / 180) * height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Draw Natural Earth land polygons
    const topo = countriesAtlas as unknown as Topology<{
      countries: GeometryCollection;
    }>;
    const fc = feature(
      topo,
      topo.objects.countries
    ) as unknown as CountryFeatureCollection;

    const project = (lon: number, lat: number): [number, number] => [
      ((lon + 180) / 360) * width,
      ((90 - lat) / 180) * height,
    ];

    const drawRing = (ring: GeoJSON.Position[]) => {
      if (ring.length === 0) return;
      const first = ring[0];
      if (!first) return;
      const [sx, sy] = project(first[0] ?? 0, first[1] ?? 0);
      ctx.moveTo(sx, sy);
      for (let i = 1; i < ring.length; i++) {
        const pt = ring[i];
        if (!pt) continue;
        const prev = ring[i - 1];
        const lon = pt[0] ?? 0;
        const prevLon = prev?.[0] ?? lon;
        const [px, py] = project(lon, pt[1] ?? 0);
        // Avoid horizontal wrap spikes across the antimeridian
        if (Math.abs(lon - prevLon) > 180) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.closePath();
    };

    ctx.fillStyle = "#1d354f";
    ctx.strokeStyle = "rgba(130, 185, 232, 0.35)";
    ctx.lineWidth = 1.05;

    for (const f of fc.features) {
      if (!f.geometry) continue;
      ctx.beginPath();
      if (f.geometry.type === "Polygon") {
        for (const ring of f.geometry.coordinates) {
          drawRing(ring);
        }
      } else if (f.geometry.type === "MultiPolygon") {
        for (const poly of f.geometry.coordinates) {
          for (const ring of poly) {
            drawRing(ring);
          }
        }
      }
      ctx.fill();
      ctx.stroke();
    }

    // Equator highlight
    ctx.strokeStyle = "rgba(56, 189, 248, 0.24)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a subtle procedural semi-transparent cloud band texture.
 */
export function createCloudLayerTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 220; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const rx = 14 + rand() * 52;
      const ry = 4 + rand() * 16;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, rx);
      grad.addColorStop(0, `rgba(220,238,255,${(0.06 + rand() * 0.14).toFixed(3)})`);
      grad.addColorStop(1, "rgba(220,238,255,0)");
      ctx.fillStyle = grad;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function latLonToVector3(lat: number, lon: number, radius = 2.02): THREE.Vector3 {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

export function vector3ToLatLon(vec: THREE.Vector3): { lat: number; lon: number } {
  const n = vec.clone().normalize();
  const lat = 90 - (Math.acos(Math.max(-1, Math.min(1, n.y))) * 180) / Math.PI;
  const theta = Math.atan2(n.z, -n.x);
  let lon = (theta * 180) / Math.PI - 180;
  if (lon < -180) lon += 360;
  if (lon > 180) lon -= 360;
  return { lat, lon };
}

/**
 * Computes approximate subsolar direction vector for real UTC day/night terminator.
 */
export function getSunDirectionVector(date: Date): THREE.Vector3 {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = (date.getTime() - start) / 86_400_000;
  const declDeg = -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10));
  const utcHours =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const subsolarLon = (12 - utcHours) * 15;
  return latLonToVector3(declDeg, subsolarLon, 10);
}
