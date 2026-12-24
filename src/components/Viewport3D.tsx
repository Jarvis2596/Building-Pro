import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Hammer,
  Pause,
  Play,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getFloorMaterial,
  getFrameMaterial,
  getRoofCover,
  getRoofStructure,
  getWallMaterial,
} from '../domain/materials';
import { getSoilRecommendation } from '../domain/soilData';
import { isEnclosedRoom, isFloorActive } from '../domain/sniEngine';
import { getArchStyleInfo } from '../domain/templates';
import { ProjectState, StructuralSummary } from '../domain/types';

export type CameraPreset = 'iso' | 'front' | 'side' | 'top';
export type TimeOfDay = 'pagi' | 'siang' | 'sore';

interface Viewport3DProps {
  project: ProjectState;
  summary: StructuralSummary;
  xray: boolean;
  onToggleXray: () => void;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

const TIME_PRESETS: Record<
  TimeOfDay,
  {
    label: string;
    skyTop: string;
    skyMid: string;
    skyHorizon: string;
    fogColor: string;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    rimColor: string;
    rimIntensity: number;
    exposure: number;
    windowGlow: number;
    lampGlow: number;
  }
> = {
  pagi: {
    label: 'Pagi',
    skyTop: '#5B9BD5',
    skyMid: '#A9CEE8',
    skyHorizon: '#FCEAD2',
    fogColor: '#E9DFD3',
    sunColor: '#FFE8C2',
    sunIntensity: 1.9,
    sunPos: [-18, 12, 16],
    hemiSky: '#CBE3F7',
    hemiGround: '#7C7A68',
    hemiIntensity: 0.9,
    rimColor: '#9DC4E8',
    rimIntensity: 0.45,
    exposure: 1.06,
    windowGlow: 0.15,
    lampGlow: 0.2,
  },
  siang: {
    label: 'Siang',
    skyTop: '#4A89C8',
    skyMid: '#9CC8EB',
    skyHorizon: '#DCEBF4',
    fogColor: '#DCE9F2',
    sunColor: '#FFF6E5',
    sunIntensity: 2.35,
    sunPos: [16, 24, 14],
    hemiSky: '#DCEEFF',
    hemiGround: '#828770',
    hemiIntensity: 0.95,
    rimColor: '#B5D8F5',
    rimIntensity: 0.6,
    exposure: 1.08,
    windowGlow: 0.05,
    lampGlow: 0.0,
  },
  sore: {
    label: 'Sore',
    skyTop: '#334C7D',
    skyMid: '#8E6D86',
    skyHorizon: '#F4B183',
    fogColor: '#D9A78C',
    sunColor: '#FFAF6E',
    sunIntensity: 2.15,
    sunPos: [22, 8.5, 11],
    hemiSky: '#B8A8C9',
    hemiGround: '#5F5447',
    hemiIntensity: 0.62,
    rimColor: '#8CA8D4',
    rimIntensity: 0.5,
    exposure: 1.02,
    windowGlow: 1.4,
    lampGlow: 2.4,
  },
};

function makeSkyTexture(tod: TimeOfDay): THREE.CanvasTexture {
  const cfg = TIME_PRESETS[tod];
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, cfg.skyTop);
  grad.addColorStop(0.42, cfg.skyMid);
  grad.addColorStop(0.55, cfg.skyHorizon);
  grad.addColorStop(1, cfg.fogColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGrassTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7E9968';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    const x = (i * 97) % 256;
    const y = (i * 53) % 256;
    const r = 14 + (i % 20);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(110,140,86,0.22)' : 'rgba(148,172,120,0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92,118,72,0.45)' : 'rgba(164,186,134,0.35)';
    ctx.fillRect(x, y, 2, 5 + (i % 4));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = aniso;
  return tex;
}

function makeStuccoTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F7F5F0';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    const x = (i * 47 + 13) % 256;
    const y = (i * 89 + 7) % 256;
    const shade = 225 + ((i * 17) % 25);
    ctx.fillStyle = `rgba(${shade},${shade - 2},${shade - 5},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = aniso;
  return tex;
}

function makeStonePlinthTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#525860';
  ctx.fillRect(0, 0, 256, 128);
  const rows = 4;
  const rh = 128 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 32;
    for (let x = -32; x < 288; x += 64) {
      const tone = 72 + (((x + r * 31) * 19) % 28);
      ctx.fillStyle = `rgb(${tone},${tone + 2},${tone + 4})`;
      ctx.fillRect(x + offset + 2, r * rh + 2, 60, rh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x + offset + 2, r * rh + 2, 60, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1);
  tex.anisotropy = aniso;
  return tex;
}

function makeWoodTexture(hex: string, aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, 0, 31, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + 31, 0, 1, 256);
  }
  for (let i = 0; i < 420; i++) {
    const x = (i * 19) % 256;
    const y = (i * 71) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(40,20,8,0.12)' : 'rgba(255,235,205,0.06)';
    ctx.fillRect(x, y, 1, 24 + (i % 40));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = aniso;
  return tex;
}

function makeRoofTextures(hex: string, aniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  const rowH = 32;
  const colW = 32;
  for (let y = 0; y < 256; y += rowH) {
    const stagger = (y / rowH) % 2 === 0 ? 0 : colW / 2;
    for (let x = -colW; x < 288; x += colW) {
      const shade = ((x * 7 + y * 13) & 3) * 0.04;
      ctx.fillStyle = `rgba(0,0,0,${0.05 + shade})`;
      ctx.fillRect(x + stagger, y, colW - 2, rowH - 2);

      // Subtle ridge highlight gradient per tile
      const g = ctx.createLinearGradient(x + stagger, y, x + stagger + colW, y);
      g.addColorStop(0, 'rgba(0,0,0,0.18)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.09)');
      g.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(x + stagger, y, colW, rowH - 4);

      // Horizontal lip shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + stagger, y + rowH - 4, colW, 4);

      // Bump channel
      const bg = bctx.createLinearGradient(x + stagger, y, x + stagger + colW, y);
      bg.addColorStop(0, '#383838');
      bg.addColorStop(0.5, '#E8E8E8');
      bg.addColorStop(1, '#383838');
      bctx.fillStyle = bg;
      bctx.fillRect(x + stagger, y, colW, rowH - 3);
      bctx.fillStyle = '#181818';
      bctx.fillRect(x + stagger, y + rowH - 3, colW, 3);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.35, 0.35);
  map.anisotropy = aniso;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(0.35, 0.35);
  bumpMap.anisotropy = aniso;

  return { map, bumpMap };
}

function makePavingTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8F969E';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const offset = (y / 32) % 2 === 0 ? 0 : 24;
    for (let x = -24; x < 280; x += 48) {
      const n = ((x * 3 + y * 5) & 7) * 3;
      ctx.fillStyle = `rgb(${168 + n},${172 + n},${176 + n})`;
      ctx.fillRect(x + offset + 2, y + 2, 44, 28);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + offset + 2, y + 2, 44, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  tex.anisotropy = aniso;
  return tex;
}

function makeAsphaltTexture(aniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4B525A';
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 2200; i++) {
    const x = (i * 41) % 256;
    const y = (i * 83) % 128;
    const v = 64 + (i % 30);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.45)`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Dashed lane divider
  ctx.fillStyle = 'rgba(241,245,249,0.75)';
  ctx.fillRect(24, 61, 76, 6);
  ctx.fillRect(156, 61, 76, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = aniso;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 122);
  grad.addColorStop(0, 'rgba(15,23,42,0.42)');
  grad.addColorStop(0.6, 'rgba(15,23,42,0.16)');
  grad.addColorStop(1, 'rgba(15,23,42,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function createParkedCar(bodyColor: string): THREE.Group {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.24,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#1E293B',
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.92, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.25, metalness: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#FFFBEB',
    emissive: '#FEF3C7',
    emissiveIntensity: 0.6,
    roughness: 0.1,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#DC2626',
    emissive: '#B91C1C',
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.65 });

  // Lower chassis
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.52, 3.65), bodyMat);
  lower.position.y = 0.52;
  lower.castShadow = true;
  lower.receiveShadow = true;
  car.add(lower);

  // Hood slope / upper bumper accent
  const grill = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 0.06), trimMat);
  grill.position.set(0, 0.44, 1.82);
  car.add(grill);

  // Cabin greenhouse (tapered via slightly smaller box + windshield frames)
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 2.05), bodyMat);
  cabin.position.set(0, 0.99, -0.18);
  cabin.castShadow = true;
  car.add(cabin);

  const windowsBand = new THREE.Mesh(new THREE.BoxGeometry(1.51, 0.34, 1.82), glassMat);
  windowsBand.position.set(0, 0.97, -0.18);
  car.add(windowsBand);

  const frontWindshield = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.36, 0.08), glassMat);
  frontWindshield.position.set(0, 0.97, 0.82);
  frontWindshield.rotation.x = -0.32;
  car.add(frontWindshield);

  // Side mirrors
  for (const sx of [-0.9, 0.9]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), bodyMat);
    mirror.position.set(sx, 0.82, 0.62);
    car.add(mirror);
  }

  // Headlights & Taillights
  for (const sx of [-0.58, 0.58]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.05), headMat);
    hl.position.set(sx, 0.58, 1.82);
    car.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.05), tailMat);
    tl.position.set(sx, 0.6, -1.82);
    car.add(tl);
  }

  // Roof rails
  for (const sx of [-0.62, 0.62]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.65), rimMat);
    rail.position.set(sx, 1.25, -0.25);
    car.add(rail);
  }

  // 4 Wheels + alloy rims
  const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 16);
  const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.24, 12);
  for (const [wx, wz] of [
    [-0.78, 1.15],
    [0.78, 1.15],
    [-0.78, -1.15],
    [0.78, -1.15],
  ]) {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.31, wz);
    tire.castShadow = true;
    car.add(tire);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.31, wz);
    car.add(rim);
  }

  return car;
}

function createTropicalTree(h: number, seed: number): { group: THREE.Group; crown: THREE.Group } {
  const tg = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#694A35', roughness: 0.92 });
  const lowerTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, h * 0.52, 8), trunkMat);
  lowerTrunk.position.y = h * 0.26;
  lowerTrunk.castShadow = true;
  tg.add(lowerTrunk);

  const branch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, h * 0.32, 6), trunkMat);
  branch1.position.set(0.22, h * 0.52, 0.05);
  branch1.rotation.z = -0.65;
  tg.add(branch1);

  const branch2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, h * 0.28, 6), trunkMat);
  branch2.position.set(-0.18, h * 0.5, -0.08);
  branch2.rotation.z = 0.6;
  branch2.rotation.x = -0.25;
  tg.add(branch2);

  const crown = new THREE.Group();
  crown.position.set(0, h * 0.58, 0);
  const colors = ['#3D633A', '#4B7545', '#5B884D', '#355633'];
  const clusters: Array<[number, number, number, number]> = [
    [0, h * 0.18, 0, h * 0.27],
    [0.42, h * 0.06, 0.18, h * 0.2],
    [-0.36, h * 0.08, -0.15, h * 0.21],
    [0.12, h * 0.28, -0.22, h * 0.18],
    [-0.14, h * 0.15, 0.28, h * 0.17],
  ];
  clusters.forEach(([ox, oy, oz, rad], idx) => {
    const mat = new THREE.MeshStandardMaterial({
      color: colors[(idx + seed) % colors.length],
      roughness: 0.82,
    });
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), mat);
    puff.scale.set(1.1, 0.78, 1.05);
    puff.position.set(ox, oy, oz);
    puff.castShadow = true;
    crown.add(puff);
  });

  tg.add(crown);
  return { group: tg, crown };
}

function createShrub(scale: number, hasFlowers = false): THREE.Group {
  const sg = new THREE.Group();
  const leafMat1 = new THREE.MeshStandardMaterial({ color: '#3E6B38', roughness: 0.85 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: '#538248', roughness: 0.85 });
  const base = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 * scale, 1), leafMat1);
  base.scale.set(1.2, 0.75, 1.0);
  base.position.y = 0.22 * scale;
  base.castShadow = true;
  sg.add(base);
  const side = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24 * scale, 1), leafMat2);
  side.position.set(0.24 * scale, 0.18 * scale, 0.08 * scale);
  sg.add(side);
  if (hasFlowers) {
    const fMat = new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.65 });
    for (const [fx, fy, fz] of [
      [-0.12, 0.34, 0.16],
      [0.14, 0.38, -0.05],
      [0.26, 0.28, 0.18],
    ]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.055 * scale, 6, 6), fMat);
      f.position.set(fx * scale, fy * scale, fz * scale);
      sg.add(f);
    }
  }
  return sg;
}

function createCloud(scale: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 1.0,
    metalness: 0,
    transparent: true,
    opacity: 0.86,
  });
  const puffs: Array<[number, number, number, number]> = [
    [0, 0, 0, 1.5],
    [-1.4, -0.25, 0.1, 1.1],
    [1.35, -0.2, -0.1, 1.15],
    [0.5, 0.4, 0.25, 1.05],
    [-0.65, 0.28, -0.15, 0.95],
  ];
  puffs.forEach(([x, y, z, r]) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    m.scale.set(1.2, 0.62, 0.85);
    m.position.set(x, y, z);
    g.add(m);
  });
  g.scale.setScalar(scale);
  return g;
}

function disposeGroup(group: THREE.Group) {
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (disposedMats.has(m)) return;
        disposedMats.add(m);
        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
          if (m.map && !disposedTex.has(m.map)) {
            disposedTex.add(m.map);
            m.map.dispose();
          }
          if (m.bumpMap && !disposedTex.has(m.bumpMap)) {
            disposedTex.add(m.bumpMap);
            m.bumpMap.dispose();
          }
        }
        m.dispose();
      });
    }
  });
  group.clear();
}

export function Viewport3D({ project, summary, xray, onToggleXray }: Viewport3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPreset>('iso');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('siang');
  const [turntable, setTurntable] = useState(false);
  const [buildingAnim, setBuildingAnim] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const houseGroupRef = useRef<THREE.Group | null>(null);
  const stageGroupsRef = useRef<{
    foundation: THREE.Group;
    structure: THREE.Group;
    finishing: THREE.Group;
    roof: THREE.Group;
  } | null>(null);
  const skyMeshRef = useRef<THREE.Mesh | null>(null);
  const cloudsRef = useRef<Array<{ mesh: THREE.Group; speed: number; baseX: number }>>([]);
  const treeCrownsRef = useRef<THREE.Group[]>([]);
  const windowGlowMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const lampGlowMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const lightsRef = useRef<{
    hemi: THREE.HemisphereLight;
    sun: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    renderer: THREE.WebGLRenderer;
  } | null>(null);

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const targetCamRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const turntableRef = useRef(turntable);
  turntableRef.current = turntable;
  const timeOfDayRef = useRef(timeOfDay);
  timeOfDayRef.current = timeOfDay;
  const buildProgressRef = useRef(1);
  const buildActiveRef = useRef(false);
  const projectRef = useRef(project);
  projectRef.current = project;
  const maxAnisoRef = useRef(4);

  // Mount WebGL renderer once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('Peramban tidak mendukung WebGL untuk pratinjau 3D.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = TIME_PRESETS.siang.exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 480);
    maxAnisoRef.current = renderer.capabilities.getMaxAnisotropy();

    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Konteks grafis 3D terputus. Muat ulang halaman untuk memulihkan.');
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(TIME_PRESETS.siang.fogColor);
    scene.fog = new THREE.Fog(TIME_PRESETS.siang.fogColor, 34, 95);
    sceneRef.current = scene;

    // Sky dome gradient sphere
    const skyGeo = new THREE.SphereGeometry(88, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: makeSkyTexture('siang'),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyMesh);
    skyMeshRef.current = skyMesh;

    // Studio environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Soft drifting clouds
    const cloudConfigs: Array<[number, number, number, number, number]> = [
      [-18, 22, -26, 1.35, 0.55],
      [14, 24, -30, 1.5, 0.38],
      [-4, 20, -34, 1.2, 0.45],
      [26, 21, -20, 1.1, 0.5],
      [-28, 23, -16, 1.25, 0.42],
    ];
    cloudsRef.current = cloudConfigs.map(([x, y, z, s, speed]) => {
      const c = createCloud(s);
      c.position.set(x, y, z);
      scene.add(c);
      return { mesh: c, speed, baseX: x };
    });

    const initAspect = (container.clientWidth || 640) / (container.clientHeight || 480);
    const camera = new THREE.PerspectiveCamera(38, initAspect, 0.1, 160);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.075;
    controls.maxPolarAngle = Math.PI / 2 - 0.035;
    controls.minDistance = 4.5;
    controls.maxDistance = 68;

    // Frame initial house height & aspect ratio synchronously on very first render
    {
      const p = projectRef.current;
      const fl = p.floors;
      const totalH = p.params.floorElevation + fl * p.params.wallHeight + (fl - 1) * 0.14 + 2.6;
      const narrowBoost = initAspect < 1.05 ? Math.min(1.55, 1.08 / Math.max(0.55, initAspect)) : 1.0;
      const maxSpan = Math.max(p.lotWidth, p.lotDepth, totalH * 1.15);
      const tY = totalH * (fl === 3 ? 0.43 : fl === 2 ? 0.4 : 0.36);
      const dist = maxSpan * (fl === 3 ? 1.52 : fl === 2 ? 1.38 : 1.28) * narrowBoost;
      camera.position.set(dist * 0.68, tY + maxSpan * (fl === 3 ? 0.42 : 0.36), dist * 0.92);
      controls.target.set(0, tY, 0);
    }
    controls.update();
    controlsRef.current = controls;

    // Balanced 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight(
      TIME_PRESETS.siang.hemiSky,
      TIME_PRESETS.siang.hemiGround,
      TIME_PRESETS.siang.hemiIntensity,
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(
      TIME_PRESETS.siang.sunColor,
      TIME_PRESETS.siang.sunIntensity,
    );
    sun.position.set(...TIME_PRESETS.siang.sunPos);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.left = -24;
    sun.shadow.camera.right = 24;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 85;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(
      TIME_PRESETS.siang.rimColor,
      TIME_PRESETS.siang.rimIntensity,
    );
    rim.position.set(-14, 9, -14);
    scene.add(rim);

    lightsRef.current = { hemi, sun, rim, renderer };

    // Horizon ground plane extending into fog
    const grassTex = makeGrassTexture(maxAnisoRef.current);
    const horizonGeo = new THREE.PlaneGeometry(170, 170);
    const horizonMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassTex,
      roughness: 0.96,
      metalness: 0.0,
    });
    const horizon = new THREE.Mesh(horizonGeo, horizonMat);
    horizon.rotation.x = -Math.PI / 2;
    horizon.position.y = -0.02;
    horizon.receiveShadow = true;
    scene.add(horizon);

    const houseGroup = new THREE.Group();
    scene.add(houseGroup);
    houseGroupRef.current = houseGroup;

    // Coalesced render + optional continuous animation loop
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;
        renderDirty = false;

        // Smooth camera preset transition
        const goal = targetCamRef.current;
        if (goal) {
          if (isSoftwareGl) {
            camera.position.copy(goal.pos);
            controls.target.copy(goal.target);
            targetCamRef.current = null;
          } else {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, 6.5, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, 6.5, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, 6.5, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, 6.5, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, 6.5, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, 6.5, dt);
            if (camera.position.distanceTo(goal.pos) < 0.05) {
              targetCamRef.current = null;
            } else {
              renderDirty = true;
            }
          }
        }

        // Turntable orbit + ambient sky/tree breeze animation
        if (turntableRef.current) {
          const offset = camera.position.clone().sub(controls.target);
          const angle = dt * 0.28;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const nx = offset.x * cos - offset.z * sin;
          const nz = offset.x * sin + offset.z * cos;
          offset.x = nx;
          offset.z = nz;
          camera.position.copy(controls.target).add(offset);

          cloudsRef.current.forEach((c) => {
            c.mesh.position.x = ((c.baseX + elapsed * c.speed + 40) % 80) - 40;
          });
          treeCrownsRef.current.forEach((crown, idx) => {
            crown.rotation.z = Math.sin(elapsed * 1.4 + idx * 1.3) * 0.032;
            crown.rotation.x = Math.cos(elapsed * 1.1 + idx * 0.9) * 0.018;
          });
          renderDirty = true;
        }

        // Construction build-up animation (Pondasi/Basement -> Struktur -> Finishing -> Atap)
        if (buildActiveRef.current && stageGroupsRef.current) {
          buildProgressRef.current = Math.min(1, buildProgressRef.current + dt * 0.28);
          const p = buildProgressRef.current;
          const sg = stageGroupsRef.current;

          const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
          const easeOutBack = (t: number) => {
            const c = Math.max(0, Math.min(1, t));
            return 1 - Math.pow(1 - c, 3) + Math.sin(c * Math.PI) * 0.04;
          };
          const sFound = easeOutCubic(p / 0.22);
          const sStruct = easeOutCubic((p - 0.14) / 0.34);
          const sFinish = easeOutCubic((p - 0.4) / 0.3);
          const sRoof = easeOutBack((p - 0.64) / 0.36);

          sg.foundation.scale.y = Math.max(0.01, sFound);
          sg.foundation.visible = sFound > 0.01;

          sg.structure.scale.y = Math.max(0.01, sStruct);
          sg.structure.visible = sStruct > 0.01;

          sg.finishing.scale.y = Math.max(0.01, sFinish);
          sg.finishing.visible = sFinish > 0.01;

          sg.roof.position.y = (1 - Math.min(1.04, sRoof)) * 3.4;
          sg.roof.visible = sRoof > 0.02;

          if (p >= 1) {
            buildActiveRef.current = false;
            sg.foundation.scale.y = 1;
            sg.structure.scale.y = 1;
            sg.finishing.scale.y = 1;
            sg.roof.position.y = 0;
            setBuildingAnim(false);
          } else {
            renderDirty = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      targetCamRef.current = null;
      if (turntableRef.current) {
        turntableRef.current = false;
        setTurntable(false);
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposeGroup(houseGroup);
      cloudsRef.current.forEach((c) => disposeGroup(c.mesh));
      cloudsRef.current = [];
      skyGeo.dispose();
      skyMat.map?.dispose();
      skyMat.dispose();
      horizonGeo.dispose();
      horizonMat.map?.dispose();
      horizonMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update lighting & sky when timeOfDay changes
  useEffect(() => {
    const cfg = TIME_PRESETS[timeOfDay];
    const scene = sceneRef.current;
    const lights = lightsRef.current;
    const sky = skyMeshRef.current;
    if (!scene || !lights || !sky) return;

    scene.background = new THREE.Color(cfg.fogColor);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.set(cfg.fogColor);
    }

    const skyMat = sky.material as THREE.MeshBasicMaterial;
    skyMat.map?.dispose();
    skyMat.map = makeSkyTexture(timeOfDay);
    skyMat.needsUpdate = true;

    lights.hemi.color.set(cfg.hemiSky);
    lights.hemi.groundColor.set(cfg.hemiGround);
    lights.hemi.intensity = cfg.hemiIntensity;

    lights.sun.color.set(cfg.sunColor);
    lights.sun.intensity = cfg.sunIntensity;
    lights.sun.position.set(...cfg.sunPos);

    lights.rim.color.set(cfg.rimColor);
    lights.rim.intensity = cfg.rimIntensity;
    lights.renderer.toneMappingExposure = cfg.exposure;

    windowGlowMatsRef.current.forEach((m) => {
      m.emissiveIntensity = cfg.windowGlow;
    });
    lampGlowMatsRef.current.forEach((m) => {
      m.emissiveIntensity = cfg.lampGlow;
    });

    requestRenderRef.current();
  }, [timeOfDay]);

  // Rebuild parametric house 3D geometry whenever project, summary, or X-Ray mode changes
  useEffect(() => {
    const group = houseGroupRef.current;
    if (!group) return;
    disposeGroup(group);
    treeCrownsRef.current = [];
    windowGlowMatsRef.current = [];
    lampGlowMatsRef.current = [];

    const foundationStage = new THREE.Group();
    const structureStage = new THREE.Group();
    const finishingStage = new THREE.Group();
    const roofStage = new THREE.Group();
    const envStage = new THREE.Group();
    group.add(envStage, foundationStage, structureStage, finishingStage, roofStage);
    stageGroupsRef.current = {
      foundation: foundationStage,
      structure: structureStage,
      finishing: finishingStage,
      roof: roofStage,
    };

    const aniso = maxAnisoRef.current;
    const todCfg = TIME_PRESETS[timeOfDayRef.current];
    const W = project.lotWidth;
    const D = project.lotDepth;
    const cx = W / 2;
    const cz = D / 2;
    const peil = project.params.floorElevation;
    const wh = project.params.wallHeight;
    const soil = getSoilRecommendation(project.soilType);
    const styleInfo = getArchStyleInfo(project.archStyle);
    const wallSpec = getWallMaterial(project.materials.wall);
    const frameSpec = getFrameMaterial(project.materials.frame);
    const roofStructSpec = getRoofStructure(project.materials.roofStructure);
    const roofCoverSpec = getRoofCover(project.materials.roofCover);
    const floorSpec = getFloorMaterial(project.materials.floor);

    // Rich PBR Materials (tinted subtly by Jabodetabek architectural style)
    const stuccoTex = makeStuccoTexture(aniso);
    const wallMat = new THREE.MeshStandardMaterial({
      color: project.archStyle === 'tropis' ? wallSpec.colorHex : styleInfo.wallColorHex,
      map: stuccoTex,
      roughness: Math.max(0.75, wallSpec.roughness),
      metalness: 0.0,
      transparent: xray,
      opacity: xray ? 0.14 : 1.0,
      depthWrite: !xray,
    });

    const corniceMat = new THREE.MeshStandardMaterial({
      color: project.archStyle === 'klasik' ? '#DFCEAE' : '#CBD5E1',
      roughness: 0.65,
      metalness: 0.05,
      transparent: xray,
      opacity: xray ? 0.18 : 1.0,
    });

    const retainingWallMat = new THREE.MeshStandardMaterial({
      color: xray ? '#0F766E' : '#475569',
      roughness: 0.9,
      metalness: 0.05,
      transparent: xray,
      opacity: xray ? 0.52 : 1.0,
    });

    const plinthTex = makeStonePlinthTexture(aniso);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plinthTex,
      roughness: 0.9,
      metalness: 0.02,
      transparent: xray,
      opacity: xray ? 0.16 : 1.0,
      depthWrite: !xray,
    });

    const woodTex = makeWoodTexture('#8A5E3B', aniso);
    const woodAccentMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex,
      roughness: 0.68,
      metalness: 0.02,
      transparent: xray,
      opacity: xray ? 0.18 : 1.0,
    });

    const floorMat = new THREE.MeshStandardMaterial({
      color: floorSpec.colorHex,
      roughness: floorSpec.roughness,
      metalness: floorSpec.metalness,
      transparent: xray,
      opacity: xray ? 0.25 : 1.0,
      depthWrite: !xray,
    });

    const concreteMat = new THREE.MeshStandardMaterial({
      color: xray ? '#334155' : '#64748B',
      roughness: 0.85,
      metalness: 0.05,
    });

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: '#2B3440',
      roughness: 0.48,
      metalness: 0.25,
      transparent: xray,
      opacity: xray ? 0.25 : 1.0,
    });

    const mainColMat = new THREE.MeshStandardMaterial({
      color: xray ? '#0F766E' : '#CBD5E1',
      roughness: 0.55,
      metalness: 0.1,
    });

    const pracColMat = new THREE.MeshStandardMaterial({
      color: xray ? '#D97706' : '#CBD5E1',
      roughness: 0.6,
      metalness: 0.05,
    });

    const frameMat = new THREE.MeshStandardMaterial({
      color: frameSpec.colorHex,
      roughness: frameSpec.roughness,
      metalness: frameSpec.metalness,
      transparent: xray,
      opacity: xray ? 0.25 : 1.0,
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#A5D8F3',
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: xray ? 0.12 : 0.52,
      depthWrite: false,
    });

    const interiorGlowMat = new THREE.MeshStandardMaterial({
      color: '#3D3B38',
      emissive: '#FFCF87',
      emissiveIntensity: todCfg.windowGlow,
      roughness: 0.9,
      transparent: xray,
      opacity: xray ? 0.05 : 1.0,
    });
    windowGlowMatsRef.current.push(interiorGlowMat);

    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: '#FFF8DC',
      emissive: '#FFBA5A',
      emissiveIntensity: todCfg.lampGlow,
      roughness: 0.2,
    });
    lampGlowMatsRef.current.push(lampBulbMat);

    const trussMat = new THREE.MeshStandardMaterial({
      color: roofStructSpec.colorHex,
      roughness: roofStructSpec.roughness,
      metalness: roofStructSpec.metalness,
    });

    const { map: roofMap, bumpMap: roofBump } = makeRoofTextures(
      project.archStyle === 'amerika' ? styleInfo.roofColorHex : project.archStyle === 'klasik' ? styleInfo.roofColorHex : roofCoverSpec.colorHex,
      aniso,
    );
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofMap,
      bumpMap: roofBump,
      bumpScale: 0.06,
      roughness: Math.max(0.55, roofCoverSpec.roughness),
      metalness: roofCoverSpec.metalness,
      transparent: xray,
      opacity: xray ? 0.12 : 1.0,
      depthWrite: !xray,
      side: THREE.DoubleSide,
    });

    const pavingTex = makePavingTexture(aniso);
    const pavingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pavingTex,
      roughness: 0.88,
      metalness: 0.02,
      transparent: xray,
      opacity: xray ? 0.25 : 1.0,
    });

    // Contact shadow plane directly under lot footprint
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 5, D + 5),
      new THREE.MeshBasicMaterial({
        map: makeContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: xray ? 0.15 : 0.48,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.005;
    envStage.add(contactShadow);

    // Lot manicured lawn slab
    const lotOutline = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.5, 0.08, D + 0.5),
      new THREE.MeshStandardMaterial({
        color: '#80A068',
        roughness: 0.96,
        transparent: xray,
        opacity: xray ? 0.18 : 1.0,
        depthWrite: !xray,
      }),
    );
    lotOutline.position.set(0, 0.03, 0);
    lotOutline.receiveShadow = true;
    envStage.add(lotOutline);

    // Front asphalt road, curb, and sidewalk
    const asphaltTex = makeAsphaltTexture(aniso);
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(W + 24, 0.06, 4.6),
      new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.94 }),
    );
    road.position.set(0, 0.015, D / 2 + 2.9);
    road.receiveShadow = true;
    envStage.add(road);

    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(W + 24, 0.1, 0.7),
      new THREE.MeshStandardMaterial({ color: '#CBD2D9', roughness: 0.9 }),
    );
    sidewalk.position.set(0, 0.04, D / 2 + 0.45);
    sidewalk.receiveShadow = true;
    envStage.add(sidewalk);

    // Perimeter fence, pillars, shrubs, trees (hidden in X-Ray)
    if (!xray) {
      const fenceWallMat = new THREE.MeshStandardMaterial({ color: '#E8E6E1', roughness: 0.85 });
      const backFence = new THREE.Mesh(new THREE.BoxGeometry(W + 0.28, 1.35, 0.14), fenceWallMat);
      backFence.position.set(0, 0.68, -D / 2 - 0.14);
      backFence.castShadow = true;
      backFence.receiveShadow = true;
      envStage.add(backFence);

      const leftFence = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, D + 0.14), fenceWallMat);
      leftFence.position.set(-W / 2 - 0.14, 0.63, 0);
      leftFence.castShadow = true;
      leftFence.receiveShadow = true;
      envStage.add(leftFence);

      const rightFence = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, D + 0.14), fenceWallMat);
      rightFence.position.set(W / 2 + 0.14, 0.63, 0);
      rightFence.castShadow = true;
      rightFence.receiveShadow = true;
      envStage.add(rightFence);

      // Front low minimalist fence pillars + iron slats on non-carport side
      const carportRoom = project.rooms.find((r) => r.kind === 'carport' && r.floor === 1);
      const makePillar = (px: number, pz: number, withLamp = false) => {
        const pg = new THREE.Group();
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.3, 0.32), plinthMat);
        col.position.y = 0.65;
        col.castShadow = true;
        pg.add(col);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.4), darkTrimMat);
        cap.position.y = 1.34;
        pg.add(cap);
        if (withLamp) {
          const globe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), lampBulbMat);
          globe.position.y = 1.49;
          pg.add(globe);
        }
        pg.position.set(px, 0.04, pz);
        return pg;
      };
      envStage.add(makePillar(-W / 2 - 0.1, D / 2 - 0.05, true));
      envStage.add(makePillar(W / 2 + 0.1, D / 2 - 0.05, true));

      // Front slat fence on left/right gap outside carport
      if (carportRoom) {
        const cpMinX = carportRoom.x - cx;
        const cpMaxX = carportRoom.x + carportRoom.width - cx;
        const addFenceSpan = (xStart: number, xEnd: number) => {
          const span = xEnd - xStart;
          if (span < 0.8) return;
          const mid = (xStart + xEnd) / 2;
          const base = new THREE.Mesh(new THREE.BoxGeometry(span, 0.45, 0.14), fenceWallMat);
          base.position.set(mid, 0.26, D / 2 - 0.05);
          base.castShadow = true;
          envStage.add(base);
          const slatCount = Math.floor(span / 0.18);
          for (let i = 0; i < slatCount; i++) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.65, 0.04), darkTrimMat);
            slat.position.set(xStart + 0.12 + i * 0.18, 0.81, D / 2 - 0.05);
            envStage.add(slat);
          }
          const rail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.05, 0.07), darkTrimMat);
          rail.position.set(mid, 1.13, D / 2 - 0.05);
          envStage.add(rail);
        };
        addFenceSpan(-W / 2, cpMinX - 0.15);
        addFenceSpan(cpMaxX + 0.15, W / 2);
      }

      // Composite tropical trees flanking the house
      const treeSpots: Array<[number, number, number, number]> = [
        [-W / 2 - 1.6, D / 2 - 1.8, 3.8, 0],
        [W / 2 + 1.8, -D / 2 + 2.2, 3.4, 1],
        [-W / 2 - 2.1, -D / 2 + 3.0, 4.1, 2],
        [W / 2 + 1.7, D / 2 - 2.4, 3.0, 3],
      ];
      treeSpots.forEach(([tx, tz, th, seed]) => {
        const { group: tree, crown } = createTropicalTree(th, seed);
        tree.position.set(tx, 0.02, tz);
        envStage.add(tree);
        treeCrownsRef.current.push(crown);
      });

      // Garden shrubs along front edge
      const shrubPositions: Array<[number, number, number, boolean]> = [
        [-W / 2 + 0.55, D / 2 - 0.55, 0.9, true],
        [-W / 2 + 1.25, D / 2 - 0.52, 0.72, false],
        [W / 2 - 0.55, D / 2 - 0.58, 0.85, true],
      ];
      shrubPositions.forEach(([sx, sz, sc, fl]) => {
        const sh = createShrub(sc, fl);
        sh.position.set(sx, 0.06, sz);
        envStage.add(sh);
      });
    }

    // Build floors & rooms (supports Basement=0, Lt.1, Lt.2, Lt.3)
    const activeRooms = project.rooms.filter((r) => isFloorActive(r.floor, project));
    const bsmDepth = 2.8;
    const getFloorBaseY = (fl: number) => {
      if (fl === 0) return -bsmDepth;
      return peil + (fl - 1) * (wh + 0.14);
    };

    let roofMinX = Infinity;
    let roofMaxX = -Infinity;
    let roofMinZ = Infinity;
    let roofMaxZ = -Infinity;
    const topEnclosedFloor = activeRooms.reduce(
      (max, room) => (room.floor >= 1 && isEnclosedRoom(room) ? Math.max(max, room.floor) : max),
      1,
    );
    const roofBaseY = peil + topEnclosedFloor * wh + (topEnclosedFloor - 1) * 0.14;

    const wallThickness = 0.15;

    for (const room of activeRooms) {
      const floorY = getFloorBaseY(room.floor);
      const roomH = room.floor === 0 ? bsmDepth - 0.12 : wh;
      const rx = room.x + room.width / 2 - cx;
      const rz = room.y + room.depth / 2 - cz;
      const rw = room.width;
      const rd = room.depth;

      // Basement recessed box & K-300 retaining wall
      if (room.floor === 0) {
        const bsmSlab = new THREE.Mesh(
          new THREE.BoxGeometry(rw, 0.22, rd),
          retainingWallMat,
        );
        bsmSlab.position.set(rx, -bsmDepth, rz);
        foundationStage.add(bsmSlab);

        if (xray) {
          const bsmSides: Array<{ x: number; z: number; len: number; rotY: number }> = [
            { x: rx, z: rz - rd / 2, len: rw, rotY: 0 },
            { x: rx, z: rz + rd / 2, len: rw, rotY: 0 },
            { x: rx - rw / 2, z: rz, len: rd, rotY: Math.PI / 2 },
            { x: rx + rw / 2, z: rz, len: rd, rotY: Math.PI / 2 },
          ];
          for (const bs of bsmSides) {
            const rwMesh = new THREE.Mesh(
              new THREE.BoxGeometry(bs.len, roomH, 0.22),
              retainingWallMat,
            );
            rwMesh.position.set(bs.x, -bsmDepth + roomH / 2, bs.z);
            rwMesh.rotation.y = bs.rotY;
            foundationStage.add(rwMesh);
          }
        }
        continue;
      }

      if (isEnclosedRoom(room)) {
        if (room.floor === topEnclosedFloor || room.floor === 1) {
          roofMinX = Math.min(roofMinX, rx - rw / 2);
          roofMaxX = Math.max(roofMaxX, rx + rw / 2);
          roofMinZ = Math.min(roofMinZ, rz - rd / 2);
          roofMaxZ = Math.max(roofMaxZ, rz + rd / 2);
        }

        // Floor slab
        const slabH = room.floor >= 2 ? 0.14 : peil;
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(rw, slabH, rd),
          room.floor >= 2 && xray ? concreteMat : floorMat,
        );
        slab.position.set(rx, room.floor >= 2 ? floorY - 0.07 : slabH / 2, rz);
        slab.receiveShadow = true;
        slab.castShadow = true;
        foundationStage.add(slab);

        // Walls (north, south, west, east) + stone plinth base band
        const sides: Array<{
          side: 'north' | 'south' | 'west' | 'east';
          x: number;
          z: number;
          len: number;
          rotY: number;
        }> = [
          { side: 'north', x: rx, z: rz - rd / 2, len: rw, rotY: 0 },
          { side: 'south', x: rx, z: rz + rd / 2, len: rw, rotY: 0 },
          { side: 'west', x: rx - rw / 2, z: rz, len: rd, rotY: Math.PI / 2 },
          { side: 'east', x: rx + rw / 2, z: rz, len: rd, rotY: Math.PI / 2 },
        ];

        for (const s of sides) {
          const ops = project.openings.filter((o) => o.roomId === room.id && o.wall === s.side);
          const wall = new THREE.Mesh(new THREE.BoxGeometry(s.len, wh, wallThickness), wallMat);
          wall.position.set(s.x, floorY + wh / 2, s.z);
          wall.rotation.y = s.rotY;
          wall.castShadow = !xray;
          wall.receiveShadow = true;
          structureStage.add(wall);

          // Tropical vertical timber louver screen on front living room face
          if (
            project.archStyle === 'tropis' &&
            !xray &&
            room.kind === 'living' &&
            s.side === 'south'
          ) {
            const louverCount = 5;
            for (let li = 0; li < louverCount; li++) {
              const lx = s.x - s.len / 2 + 0.35 + li * 0.16;
              const slat = new THREE.Mesh(
                new THREE.BoxGeometry(0.055, wh - 0.55, 0.11),
                woodAccentMat,
              );
              slat.position.set(lx, floorY + wh / 2 + 0.08, s.z + wallThickness / 2 + 0.09);
              slat.castShadow = true;
              finishingStage.add(slat);
            }
          }

          // American Farmhouse horizontal siding trim accent lines
          if (project.archStyle === 'amerika' && !xray) {
            for (let hi = 1; hi <= 3; hi++) {
              const band = new THREE.Mesh(
                new THREE.BoxGeometry(s.len + 0.02, 0.03, wallThickness + 0.04),
                darkTrimMat,
              );
              band.position.set(s.x, floorY + (hi * wh) / 4, s.z);
              band.rotation.y = s.rotY;
              finishingStage.add(band);
            }
          }

          // Base stone plinth skirting on Floor 1 outer walls
          if (room.floor === 1 && !xray) {
            const plinthH = 0.42;
            const plinth = new THREE.Mesh(
              new THREE.BoxGeometry(s.len + 0.02, plinthH, wallThickness + 0.03),
              plinthMat,
            );
            plinth.position.set(s.x, floorY + plinthH / 2, s.z);
            plinth.rotation.y = s.rotY;
            plinth.receiveShadow = true;
            finishingStage.add(plinth);
          }

          // Openings attached visually on wall face
          for (const op of ops) {
            const offset = (op.offsetRatio - 0.5) * s.len;
            const opGroup = new THREE.Group();
            const isWindow = op.type === 'window';
            const fDepth = wallThickness + 0.09;

            // Outer frame surround
            const frame = new THREE.Mesh(
              new THREE.BoxGeometry(op.width + 0.08, op.height + 0.08, fDepth),
              frameMat,
            );
            opGroup.add(frame);

            if (isWindow) {
              // Glowing warm interior backing plane (positioned proud of solid wall face)
              const backing = new THREE.Mesh(
                new THREE.BoxGeometry(op.width - 0.1, op.height - 0.1, fDepth + 0.008),
                interiorGlowMat,
              );
              opGroup.add(backing);

              // Reflective glass pane cleanly in front of interior glow
              const pane = new THREE.Mesh(
                new THREE.BoxGeometry(op.width - 0.06, op.height - 0.06, fDepth + 0.022),
                glassMat,
              );
              opGroup.add(pane);

              // Vertical & horizontal mullions + sill + lintel sun-hood
              if (!xray) {
                const mullionV = new THREE.Mesh(
                  new THREE.BoxGeometry(0.05, op.height - 0.04, fDepth + 0.03),
                  frameMat,
                );
                opGroup.add(mullionV);
                const mullionH = new THREE.Mesh(
                  new THREE.BoxGeometry(op.width - 0.04, 0.04, fDepth + 0.03),
                  frameMat,
                );
                mullionH.position.y = op.height * 0.12;
                opGroup.add(mullionH);

                const sill = new THREE.Mesh(
                  new THREE.BoxGeometry(op.width + 0.2, 0.07, fDepth + 0.14),
                  darkTrimMat,
                );
                sill.position.y = -op.height / 2 - 0.03;
                sill.castShadow = true;
                opGroup.add(sill);

                const hood = new THREE.Mesh(
                  new THREE.BoxGeometry(op.width + 0.24, 0.08, fDepth + 0.24),
                  darkTrimMat,
                );
                hood.position.y = op.height / 2 + 0.07;
                hood.castShadow = true;
                opGroup.add(hood);
              }
            } else {
              // Detailed panelled wooden door + brass handle + exterior sconce lamp
              const doorLeaf = new THREE.Mesh(
                new THREE.BoxGeometry(op.width - 0.08, op.height - 0.06, fDepth + 0.01),
                woodAccentMat,
              );
              opGroup.add(doorLeaf);

              if (!xray) {
                // Handle bar
                const handle = new THREE.Mesh(
                  new THREE.BoxGeometry(0.035, 0.28, fDepth + 0.08),
                  new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.22, metalness: 0.88 }),
                );
                handle.position.set(op.width * 0.28, -0.05, 0);
                opGroup.add(handle);

                // Recessed decorative horizontal grooves
                for (const gy of [-0.45, 0, 0.45]) {
                  const groove = new THREE.Mesh(
                    new THREE.BoxGeometry(op.width * 0.68, 0.04, fDepth + 0.02),
                    darkTrimMat,
                  );
                  groove.position.y = gy;
                  opGroup.add(groove);
                }

                // Warm porch wall sconce lamp beside front door
                const lampMount = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.12), darkTrimMat);
                lampMount.position.set(-op.width / 2 - 0.28, 0.55, fDepth / 2 + 0.05);
                opGroup.add(lampMount);
                const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.09), lampBulbMat);
                bulb.position.set(-op.width / 2 - 0.28, 0.55, fDepth / 2 + 0.09);
                opGroup.add(bulb);
              }
            }

            const localY = op.sillHeight + op.height / 2;
            if (s.rotY === 0) {
              opGroup.position.set(s.x + offset, floorY + localY, s.z);
            } else {
              opGroup.position.set(s.x, floorY + localY, s.z + offset);
              opGroup.rotation.y = s.rotY;
            }
            finishingStage.add(opGroup);
          }
        }

        // Staircase with wood treads & handrail rising South -> North (matching 2D arrow)
        if (room.kind === 'stair' && room.floor < project.floors) {
          const stepCount = 12;
          const stepW = Math.max(0.8, rw * 0.84);
          const stepD = rd / stepCount;
          const totalRise = project.floors >= 2 ? wh + 0.14 : wh * 0.9;
          for (let i = 0; i < stepCount; i++) {
            const stepY = floorY + ((i + 0.5) / stepCount) * totalRise;
            const stepZ = rz + rd / 2 - ((i + 0.5) / stepCount) * rd;
            const riser = new THREE.Mesh(
              new THREE.BoxGeometry(stepW, totalRise / stepCount, stepD * 0.95),
              concreteMat,
            );
            riser.position.set(rx, stepY, stepZ);
            structureStage.add(riser);
            const tread = new THREE.Mesh(
              new THREE.BoxGeometry(stepW + 0.04, 0.04, stepD + 0.03),
              woodAccentMat,
            );
            tread.position.set(rx, stepY + totalRise / (stepCount * 2), stepZ);
            finishingStage.add(tread);
          }
          // Handrail slanted cleanly from South bottom to North top
          const railLen = Math.hypot(rd, totalRise);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, railLen), darkTrimMat);
          rail.position.set(rx + stepW / 2 - 0.06, floorY + totalRise / 2 + 0.85, rz);
          rail.rotation.x = Math.atan2(totalRise, rd);
          finishingStage.add(rail);
        }
      } else {
        // Exterior slabs: Terrace / Carport / Balcony
        const slabY =
          room.kind === 'balcony'
            ? getFloorBaseY(room.floor) - 0.07
            : room.kind === 'carport'
              ? 0.09
              : peil * 0.65;
        const extSlab = new THREE.Mesh(
          new THREE.BoxGeometry(rw, room.kind === 'balcony' ? 0.14 : slabY, rd),
          room.kind === 'carport' ? pavingMat : floorMat,
        );
        extSlab.position.set(rx, room.kind === 'balcony' ? slabY : slabY / 2, rz);
        extSlab.receiveShadow = true;
        foundationStage.add(extSlab);

        if (room.kind === 'carport' && !xray) {
          // Sleek concrete border curbs
          const curbL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, rd), concreteMat);
          curbL.position.set(rx - rw / 2 + 0.06, 0.08, rz);
          envStage.add(curbL);
          const curbR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, rd), concreteMat);
          curbR.position.set(rx + rw / 2 - 0.06, 0.08, rz);
          envStage.add(curbR);

          // Parked modern compact SUV inside carport
          const car = createParkedCar('#3F4E5F');
          const fitScale = Math.min(0.95, (rw - 0.35) / 1.95, (rd - 0.55) / 3.85);
          car.scale.setScalar(Math.max(0.65, fitScale));
          car.position.set(rx, 0.09, rz - 0.12);
          envStage.add(car);
        }

        if (room.kind === 'balcony') {
          const bBaseY = getFloorBaseY(room.floor);
          const frontZ = rz + rd / 2 - 0.04;
          const railH = 0.96;

          if (project.archStyle === 'klasik') {
            // Wrought-iron Classical balustrade with slim vertical balusters & side returns
            const botRail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.055, 0.065), darkTrimMat);
            botRail.position.set(rx, bBaseY + 0.06, frontZ);
            finishingStage.add(botRail);

            const midRail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.03, 0.045), darkTrimMat);
            midRail.position.set(rx, bBaseY + railH - 0.16, frontZ);
            finishingStage.add(midRail);

            const topRail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.06, 0.095), darkTrimMat);
            topRail.position.set(rx, bBaseY + railH, frontZ);
            finishingStage.add(topRail);

            const postGeo = new THREE.BoxGeometry(0.08, railH + 0.06, 0.08);
            for (const px of [rx - rw / 2 + 0.04, rx + rw / 2 - 0.04]) {
              const post = new THREE.Mesh(postGeo, darkTrimMat);
              post.position.set(px, bBaseY + railH / 2 + 0.01, frontZ);
              finishingStage.add(post);
            }

            const balCount = Math.max(4, Math.floor((rw - 0.16) / 0.2));
            const balSpacing = (rw - 0.16) / balCount;
            const balGeo = new THREE.BoxGeometry(0.028, railH - 0.08, 0.028);
            for (let bi = 1; bi < balCount; bi++) {
              const bx = rx - rw / 2 + 0.08 + bi * balSpacing;
              const bal = new THREE.Mesh(balGeo, darkTrimMat);
              bal.position.set(bx, bBaseY + railH / 2 + 0.02, frontZ);
              finishingStage.add(bal);
            }

            // Side return rails so balcony feels anchored back to wall
            const sideRailGeo = new THREE.BoxGeometry(0.045, 0.055, rd - 0.08);
            for (const sx of [rx - rw / 2 + 0.04, rx + rw / 2 - 0.04]) {
              const sTop = new THREE.Mesh(sideRailGeo, darkTrimMat);
              sTop.position.set(sx, bBaseY + railH, rz);
              finishingStage.add(sTop);
              const sBot = new THREE.Mesh(sideRailGeo, darkTrimMat);
              sBot.position.set(sx, bBaseY + 0.06, rz);
              finishingStage.add(sBot);
              const sBalCount = Math.max(2, Math.floor((rd - 0.16) / 0.24));
              const sBalStep = (rd - 0.16) / sBalCount;
              for (let si = 1; si < sBalCount; si++) {
                const sBal = new THREE.Mesh(balGeo, darkTrimMat);
                sBal.position.set(sx, bBaseY + railH / 2 + 0.02, rz - rd / 2 + 0.08 + si * sBalStep);
                finishingStage.add(sBal);
              }
            }
          } else {
            // Modern glass balustrade with slim metal posts & wood/aluminum handrail
            const rail = new THREE.Mesh(new THREE.BoxGeometry(rw - 0.06, 0.88, 0.04), glassMat);
            rail.position.set(rx, bBaseY + 0.46, frontZ);
            finishingStage.add(rail);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.055, 0.085), frameMat);
            cap.position.set(rx, bBaseY + railH - 0.02, frontZ);
            finishingStage.add(cap);
            const postCount = Math.max(2, Math.floor(rw / 1.4) + 1);
            const pGeo = new THREE.BoxGeometry(0.05, railH, 0.06);
            for (let pi = 0; pi < postCount; pi++) {
              const px = rx - rw / 2 + 0.04 + (pi / (postCount - 1)) * (rw - 0.08);
              const post = new THREE.Mesh(pGeo, frameMat);
              post.position.set(px, bBaseY + railH / 2, frontZ);
              finishingStage.add(post);
            }
          }
        }

        // Clean flat terrace canopy / Klasik cylindrical portico columns / American gable porch
        if (room.kind === 'terrace') {
          const canopyH = wh * 0.82;
          if (project.archStyle === 'klasik') {
            // Cylindrical Neoclassical columns with plinth base & capital
            const colGeo = new THREE.CylinderGeometry(0.11, 0.125, canopyH, 16);
            const colBaseGeo = new THREE.BoxGeometry(0.32, 0.16, 0.32);
            const colCapGeo = new THREE.BoxGeometry(0.34, 0.14, 0.34);
            for (const px of [rx - rw / 2 + 0.18, rx + rw / 2 - 0.18]) {
              const pz = rz + rd / 2 - 0.16;
              const colShaft = new THREE.Mesh(colGeo, corniceMat);
              colShaft.position.set(px, slabY + canopyH / 2, pz);
              colShaft.castShadow = !xray;
              structureStage.add(colShaft);
              const base = new THREE.Mesh(colBaseGeo, corniceMat);
              base.position.set(px, slabY + 0.08, pz);
              structureStage.add(base);
              const cap = new THREE.Mesh(colCapGeo, corniceMat);
              cap.position.set(px, slabY + canopyH - 0.07, pz);
              structureStage.add(cap);
            }
          } else {
            const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, canopyH, 0.16), plinthMat);
            postL.position.set(rx - rw / 2 + 0.15, slabY + canopyH / 2, rz + rd / 2 - 0.15);
            postL.castShadow = !xray;
            structureStage.add(postL);
            const postR = new THREE.Mesh(new THREE.BoxGeometry(0.16, canopyH, 0.16), plinthMat);
            postR.position.set(rx + rw / 2 - 0.15, slabY + canopyH / 2, rz + rd / 2 - 0.15);
            postR.castShadow = !xray;
            structureStage.add(postR);
          }

          const canopySlab = new THREE.Mesh(
            new THREE.BoxGeometry(rw + 0.24, 0.18, rd + 0.24),
            project.archStyle === 'klasik' ? corniceMat : darkTrimMat,
          );
          canopySlab.position.set(rx, slabY + canopyH + 0.09, rz);
          canopySlab.castShadow = !xray;
          finishingStage.add(canopySlab);

          if (project.archStyle === 'klasik' && !xray) {
            const crown = new THREE.Mesh(
              new THREE.BoxGeometry(rw + 0.36, 0.07, rd + 0.32),
              darkTrimMat,
            );
            crown.position.set(rx, slabY + canopyH + 0.2, rz);
            finishingStage.add(crown);
          }

          if (!xray) {
            const soffit = new THREE.Mesh(
              new THREE.BoxGeometry(rw + 0.08, 0.04, rd + 0.08),
              woodAccentMat,
            );
            soffit.position.set(rx, slabY + canopyH, rz);
            finishingStage.add(soffit);

            // Stepping stones from terrace toward front sidewalk
            const stepMat = new THREE.MeshStandardMaterial({ color: '#D1D5DB', roughness: 0.88 });
            const frontStep = new THREE.Mesh(new THREE.BoxGeometry(rw * 0.72, 0.12, 0.36), stepMat);
            frontStep.position.set(rx, 0.06, rz + rd / 2 + 0.18);
            envStage.add(frontStep);

            for (let i = 1; i <= 3; i++) {
              const pz = rz + rd / 2 + 0.36 + i * 0.62;
              if (pz < D / 2 - 0.15) {
                const stone = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.42), stepMat);
                stone.position.set(rx, 0.075, pz);
                stone.receiveShadow = true;
                envStage.add(stone);
              }
            }

            // Potted plant on terrace corner
            const pot = new THREE.Mesh(
              new THREE.CylinderGeometry(0.16, 0.12, 0.32, 10),
              new THREE.MeshStandardMaterial({ color: '#6B7280', roughness: 0.82 }),
            );
            pot.position.set(rx - rw / 2 + 0.42, slabY + 0.16, rz + rd / 2 - 0.42);
            finishingStage.add(pot);
            const foliage = createShrub(0.65, false);
            foliage.position.set(rx - rw / 2 + 0.42, slabY + 0.28, rz + rd / 2 - 0.42);
            finishingStage.add(foliage);
          }
        }
      }
    }

    // Structural elements: Columns, Sloof, Ring Balk, & Foundation (highlighted in X-Ray)
    const f1MinY = project.hasBasement ? -bsmDepth - 0.55 : -0.7;
    for (const c of summary.columns) {
      const colX = c.x - cx;
      const colZ = c.y - cz;
      const cw = c.widthCm / 100;
      const cd = c.depthCm / 100;
      const baseFloorY = getFloorBaseY(c.floor);
      const colH = c.floor === 0 ? bsmDepth : wh;
      const colMesh = new THREE.Mesh(
        new THREE.BoxGeometry(cw, colH, cd),
        c.kind === 'utama' ? mainColMat : pracColMat,
      );
      colMesh.position.set(colX, baseFloorY + colH / 2, colZ);
      colMesh.castShadow = !xray;
      structureStage.add(colMesh);

      if (c.floor === 1 && c.kind === 'utama' && xray) {
        if (soil.foundationType3D === 'batu_kali') {
          const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.65, 4), concreteMat);
          pad.rotation.y = Math.PI / 4;
          pad.position.set(colX, project.hasBasement ? -bsmDepth - 0.35 : -0.32, colZ);
          foundationStage.add(pad);
        } else if (soil.foundationType3D === 'footplat') {
          const plate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.28, 0.85), concreteMat);
          plate.position.set(colX, f1MinY, colZ);
          foundationStage.add(plate);
          const ped = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.72, 0.25), mainColMat);
          ped.position.set(colX, f1MinY + 0.5, colZ);
          foundationStage.add(ped);
        } else if (soil.foundationType3D === 'cerucuk') {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 0.75), concreteMat);
          cap.position.set(colX, -0.25, colZ);
          foundationStage.add(cap);
          const bambooMat = new THREE.MeshStandardMaterial({ color: '#8C7A5B', roughness: 0.9 });
          for (const [ox, oz] of [
            [-0.2, -0.2],
            [0.2, -0.2],
            [-0.2, 0.2],
            [0.2, 0.2],
          ]) {
            const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.8, 8), bambooMat);
            pile.position.set(colX + ox, -1.2, colZ + oz);
            foundationStage.add(pile);
          }
        } else {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.8), concreteMat);
          cap.position.set(colX, -0.3, colZ);
          foundationStage.add(cap);
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.75, 12), concreteMat);
          shaft.position.set(colX, -1.25, colZ);
          foundationStage.add(shaft);
        }
      }
    }

    // Ring balk, sloof & Roof Assembly
    if (Number.isFinite(roofMinX)) {
      const spanX = roofMaxX - roofMinX;
      const spanZ = roofMaxZ - roofMinZ;
      const midX = (roofMinX + roofMaxX) / 2;
      const midZ = (roofMinZ + roofMaxZ) / 2;

      const makeBeamFrame = (
        target: THREE.Group,
        y: number,
        h: number,
        w: number,
        mat: THREE.Material,
      ) => {
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(spanX, h, w), mat);
        b1.position.set(midX, y, roofMinZ);
        target.add(b1);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(spanX, h, w), mat);
        b2.position.set(midX, y, roofMaxZ);
        target.add(b2);
        const b3 = new THREE.Mesh(new THREE.BoxGeometry(w, h, spanZ), mat);
        b3.position.set(roofMinX, y, midZ);
        target.add(b3);
        const b4 = new THREE.Mesh(new THREE.BoxGeometry(w, h, spanZ), mat);
        b4.position.set(roofMaxX, y, midZ);
        target.add(b4);
      };

      if (xray) {
        makeBeamFrame(foundationStage, peil - 0.1, 0.2, 0.18, concreteMat);
        if (topEnclosedFloor >= 2) {
          makeBeamFrame(structureStage, peil + wh + 0.05, 0.28, 0.2, mainColMat);
        }
        if (topEnclosedFloor === 3) {
          makeBeamFrame(structureStage, peil + wh * 2 + 0.19, 0.28, 0.22, mainColMat);
        }
      }
      // Classical Neoclassical perimeter cornice molding bands between floors
      if (project.archStyle === 'klasik' && !xray) {
        for (let fl = 2; fl <= topEnclosedFloor; fl++) {
          makeBeamFrame(finishingStage, getFloorBaseY(fl) - 0.05, 0.22, 0.26, corniceMat);
        }
        makeBeamFrame(finishingStage, roofBaseY + 0.06, 0.24, 0.28, corniceMat);
      }
      makeBeamFrame(structureStage, roofBaseY + 0.08, 0.18, 0.16, xray ? mainColMat : concreteMat);

      // Pitched Roof + Gable Infill Walls + Louver Vent + Gutters + Internal Trusses
      const ov = project.params.overhang;
      const rSpanX = spanX + ov * 2;
      const rSpanZ = spanZ + ov * 2;
      const pitchRad = (project.params.roofPitchDeg * Math.PI) / 180;
      const ridgeH = Math.min(3.5, Math.max(1.25, (Math.min(rSpanX, rSpanZ) / 2) * Math.tan(pitchRad)));

      // Interior ceiling plane strictly inside building footprint (never protruding past gable wall)
      const ceiling = new THREE.Mesh(
        new THREE.BoxGeometry(spanX, 0.08, spanZ),
        new THREE.MeshStandardMaterial({
          color: '#F1F5F9',
          roughness: 0.9,
          transparent: xray,
          opacity: xray ? 0.12 : 1.0,
          depthWrite: !xray,
        }),
      );
      ceiling.position.set(midX, roofBaseY + 0.03, midZ);
      roofStage.add(ceiling);

      // Subtle wood eave soffit strips tucked flush under left & right roof overhangs only
      if (!xray && ov > 0.15) {
        const soffitMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: woodTex,
          roughness: 0.72,
        });
        const soffitL = new THREE.Mesh(new THREE.BoxGeometry(ov - 0.04, 0.05, rSpanZ - 0.08), soffitMat);
        soffitL.position.set(roofMinX - ov / 2, roofBaseY + 0.04, midZ);
        roofStage.add(soffitL);
        const soffitR = new THREE.Mesh(new THREE.BoxGeometry(ov - 0.04, 0.05, rSpanZ - 0.08), soffitMat);
        soffitR.position.set(roofMaxX + ov / 2, roofBaseY + 0.04, midZ);
        roofStage.add(soffitR);
      }

      // Triangular gable infill walls (gunungan) closing front & back ends cleanly
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-spanX / 2, 0);
      gableShape.lineTo(0, ridgeH * (spanX / rSpanX));
      gableShape.lineTo(spanX / 2, 0);
      gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
        depth: wallThickness,
        bevelEnabled: false,
      });
      const frontGable = new THREE.Mesh(gableGeo, wallMat);
      frontGable.position.set(midX, roofBaseY + 0.12, roofMaxZ - wallThickness / 2);
      frontGable.castShadow = !xray;
      roofStage.add(frontGable);

      const backGable = new THREE.Mesh(gableGeo, wallMat);
      backGable.position.set(midX, roofBaseY + 0.12, roofMinZ - wallThickness / 2);
      backGable.castShadow = !xray;
      roofStage.add(backGable);

      // Decorative front gable louver vent
      if (!xray && ridgeH > 1.35) {
        const vent = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.42, 0.08),
          darkTrimMat,
        );
        vent.position.set(midX, roofBaseY + ridgeH * 0.46, roofMaxZ + wallThickness / 2 + 0.03);
        roofStage.add(vent);
        for (const ly of [-0.1, 0, 0.1]) {
          const louver = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.04, 0.1), woodAccentMat);
          louver.position.set(midX, roofBaseY + ridgeH * 0.46 + ly, roofMaxZ + wallThickness / 2 + 0.05);
          roofStage.add(louver);
        }
      }

      // Roof shell (clean gable prism with scalloped tile bump map)
      const shape = new THREE.Shape();
      shape.moveTo(-rSpanX / 2, -0.05);
      shape.lineTo(0, ridgeH);
      shape.lineTo(rSpanX / 2, -0.05);
      shape.lineTo(rSpanX / 2, -0.17);
      shape.lineTo(0, ridgeH - 0.14);
      shape.lineTo(-rSpanX / 2, -0.17);
      shape.closePath();

      const roofGeo = new THREE.ExtrudeGeometry(shape, {
        depth: rSpanZ,
        bevelEnabled: false,
      });
      roofGeo.translate(0, 0, -rSpanZ / 2);
      const roofMesh = new THREE.Mesh(roofGeo, roofMat);
      roofMesh.position.set(midX, roofBaseY + 0.16, midZ);
      roofMesh.castShadow = !xray;
      roofMesh.receiveShadow = true;
      roofStage.add(roofMesh);

      // Fascia boards (lisplang) & horizontal rain gutters + corner downpipe
      const fasciaL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, rSpanZ), darkTrimMat);
      fasciaL.position.set(midX - rSpanX / 2, roofBaseY + 0.04, midZ);
      roofStage.add(fasciaL);
      const fasciaR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, rSpanZ), darkTrimMat);
      fasciaR.position.set(midX + rSpanX / 2, roofBaseY + 0.04, midZ);
      roofStage.add(fasciaR);

      if (!xray) {
        const downPipeH = roofBaseY - peil + 0.15;
        for (const px of [roofMinX - 0.08, roofMaxX + 0.08]) {
          const pipe = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.04, downPipeH, 8),
            darkTrimMat,
          );
          pipe.position.set(px, peil + downPipeH / 2 - 0.08, roofMaxZ + 0.06);
          finishingStage.add(pipe);
        }
      }

      // Ridge cap
      const ridgeCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.16, rSpanZ + 0.1),
        new THREE.MeshStandardMaterial({
          color: roofCoverSpec.colorHex,
          roughness: 0.65,
          transparent: xray,
          opacity: xray ? 0.28 : 1.0,
        }),
      );
      ridgeCap.position.set(midX, roofBaseY + 0.18 + ridgeH, midZ);
      roofStage.add(ridgeCap);

      // Internal roof trusses (visible clearly in X-Ray mode!)
      if (xray) {
        const trussCount = Math.max(3, Math.floor(rSpanZ / 1.4));
        const halfW = spanX / 2;
        const slopeLen = Math.hypot(halfW, ridgeH - 0.15);
        const slopeAngle = Math.atan2(ridgeH - 0.15, halfW);
        for (let i = 0; i <= trussCount; i++) {
          const tz = roofMinZ + (i / trussCount) * spanZ;
          const chord = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.08, 0.06), trussMat);
          chord.position.set(midX, roofBaseY + 0.2, tz);
          roofStage.add(chord);
          const rafterL = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.08, 0.06), trussMat);
          rafterL.position.set(midX - halfW / 2, roofBaseY + 0.2 + (ridgeH - 0.15) / 2, tz);
          rafterL.rotation.z = slopeAngle;
          roofStage.add(rafterL);
          const rafterR = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.08, 0.06), trussMat);
          rafterR.position.set(midX + halfW / 2, roofBaseY + 0.2 + (ridgeH - 0.15) / 2, tz);
          rafterR.rotation.z = -slopeAngle;
          roofStage.add(rafterR);
          const king = new THREE.Mesh(new THREE.BoxGeometry(0.06, ridgeH - 0.2, 0.06), trussMat);
          king.position.set(midX, roofBaseY + 0.2 + (ridgeH - 0.2) / 2, tz);
          roofStage.add(king);
        }
      }
    }

    requestRenderRef.current();
  }, [project, summary, xray]);

  const computeCameraPose = (preset: CameraPreset) => {
    const p = projectRef.current;
    const W = p.lotWidth;
    const D = p.lotDepth;
    const fl = p.floors;
    const wh = p.params.wallHeight;
    const peil = p.params.floorElevation;
    const totalHeight = peil + fl * wh + (fl - 1) * 0.14 + 2.6;
    const aspect = cameraRef.current?.aspect || 1;
    const narrowBoost = aspect < 1.05 ? Math.min(1.55, 1.08 / Math.max(0.55, aspect)) : 1.0;

    const maxSpan = Math.max(W, D, totalHeight * 1.15);
    const targetY = totalHeight * (fl === 3 ? 0.43 : fl === 2 ? 0.4 : 0.36);
    const baseDist = maxSpan * (fl === 3 ? 1.52 : fl === 2 ? 1.38 : 1.28) * narrowBoost;

    let pos = new THREE.Vector3(baseDist * 0.68, targetY + maxSpan * (fl === 3 ? 0.42 : 0.36), baseDist * 0.92);
    const target = new THREE.Vector3(0, targetY, 0);

    if (preset === 'front') {
      pos = new THREE.Vector3(0, targetY + 0.6, baseDist * 1.18);
    } else if (preset === 'side') {
      pos = new THREE.Vector3(baseDist * 1.15, targetY + 0.8, 0.3);
    } else if (preset === 'top') {
      pos = new THREE.Vector3(0, Math.max(W, D) * 1.85 * narrowBoost, 0.2);
    }

    return { pos, target };
  };

  const applyCameraPreset = (preset: CameraPreset, immediate = false) => {
    setActivePreset(preset);
    turntableRef.current = false;
    setTurntable(false);
    const { pos, target } = computeCameraPose(preset);
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (immediate && cam && ctrl) {
      cam.position.copy(pos);
      ctrl.target.copy(target);
      ctrl.update();
      targetCamRef.current = null;
    } else {
      targetCamRef.current = { pos, target };
    }
    requestRenderRef.current();
  };

  // Auto-frame camera whenever template, floors, or lot size changes so tall 3F roofs never crop
  const didInitialFitRef = useRef(false);
  useEffect(() => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    if (!didInitialFitRef.current) {
      didInitialFitRef.current = true;
      applyCameraPreset('iso', true);
      return;
    }
    applyCameraPreset(activePreset, isSoftwareGl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.templateId, project.floors, project.lotWidth, project.lotDepth]);

  const triggerBuildAnimation = () => {
    buildProgressRef.current = 0;
    buildActiveRef.current = true;
    setBuildingAnim(true);
    requestRenderRef.current();
  };

  const toggleTurntable = () => {
    const next = !turntableRef.current;
    turntableRef.current = next;
    setTurntable(next);
    if (next) {
      targetCamRef.current = null;
      requestRenderRef.current();
    }
  };

  if (webglError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 p-6 text-center">
        <p className="text-sm font-semibold text-slate-900">Visualisasi 3D Tidak Tersedia</p>
        <p className="mt-1 max-w-xs text-xs text-slate-600">{webglError}</p>
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#DCE9F2]"
      data-testid="viewport-3d"
      data-xray={xray ? 'true' : 'false'}
      data-tod={timeOfDay}
    >
      {/* Dedicated empty mount div for Three.js WebGL canvas */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Minimal top-left overlay info (solid surface, no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute left-3 top-3 rounded border border-slate-300/80 bg-white/95 px-2.5 py-1 text-[11px] font-medium text-slate-700">
        {xray ? 'Mode X-Ray Struktur' : getArchStyleInfo(project.archStyle).name} ·{' '}
        {(() => {
          const builtTop = project.rooms.reduce(
            (max, r) =>
              r.floor >= 1 && r.floor <= project.floors && isEnclosedRoom(r)
                ? Math.max(max, r.floor)
                : max,
            1,
          );
          return builtTop < project.floors
            ? `${builtTop}/${project.floors} Lt (Lt.${builtTop + 1} kosong)`
            : `${project.floors} Lt`;
        })()}
        {project.hasBasement ? ' + Bsm' : ''}
      </div>

      {/* Collapsible unified bottom control dock */}
      <div className="absolute bottom-2.5 left-1/2 flex max-w-[96%] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          aria-expanded={dockOpen}
          className="mb-1 inline-flex items-center gap-1 rounded-t-md border border-b-0 border-slate-300 bg-white/95 px-2.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-50"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
              Sembunyikan Kontrol
            </>
          ) : (
            <>
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
              Kontrol 3D
            </>
          )}
        </button>

        {dockOpen && (
          <div className="flex max-w-full flex-col items-center gap-1 rounded-lg border border-slate-300 bg-white/95 p-1 shadow-sm sm:flex-row sm:flex-wrap sm:justify-center">
            <div className="flex items-center gap-0.5">
              {(
                [
                  { id: 'iso', label: 'Iso' },
                  { id: 'front', label: 'Depan' },
                  { id: 'side', label: 'Samping' },
                  { id: 'top', label: 'Atas' },
                ] as Array<{ id: CameraPreset; label: string }>
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => applyCameraPreset(cam.id)}
                  className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    activePreset === cam.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            <div className="hidden h-4 w-px shrink-0 bg-slate-200 xl:block" aria-hidden="true" />

            <div className="flex items-center gap-0.5">
              {(
                [
                  { id: 'pagi', label: 'Pagi', Icon: Sunrise },
                  { id: 'siang', label: 'Siang', Icon: Sun },
                  { id: 'sore', label: 'Sore', Icon: Sunset },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTimeOfDay(id)}
                  title={`Pencahayaan ${label}`}
                  aria-pressed={timeOfDay === id}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    timeOfDay === id
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  {label}
                </button>
              ))}

              <div className="mx-0.5 h-4 w-px shrink-0 bg-slate-200" aria-hidden="true" />

              <button
                type="button"
                onClick={toggleTurntable}
                aria-pressed={turntable}
                title="Putar kamera otomatis & animasi angin"
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  turntable
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {turntable ? (
                  <Pause className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Play className="h-3 w-3" aria-hidden="true" />
                )}
                Putar
              </button>

              <button
                type="button"
                onClick={triggerBuildAnimation}
                title="Putar animasi konstruksi bertahap"
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  buildingAnim
                    ? 'bg-teal-700 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Hammer className="h-3 w-3" aria-hidden="true" />
                Bangun
              </button>

              <button
                type="button"
                onClick={onToggleXray}
                aria-pressed={xray}
                className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  xray
                    ? 'bg-teal-700 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                {xray ? 'Tutup X-Ray' : 'X-Ray'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
