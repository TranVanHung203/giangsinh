import React, { useEffect, useRef } from 'react';
import type { EffectBroadcast, SnowMode, TreeLightMode } from '../../shared/types';

export interface SceneEffectRequest {
  seq: number;
  payload: EffectBroadcast;
}

interface ChristmasCanvasProps {
  treeLightMode: TreeLightMode;
  snowMode: SnowMode;
  effectRequest: SceneEffectRequest | null;
  boyX: number;
  girlX: number;
  boyConnected: boolean;
  girlConnected: boolean;
  onTreeClick: () => void;
  onSnowWalkClick: (normalizedX: number) => void;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  driftPhase: number;
  driftAmp: number;
  depth: 0 | 1 | 2;
  alpha: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'spark' | 'heart' | 'smoke' | 'firefly' | 'ember' | 'starburst';
  gravity: number;
  twinklePhase: number;
}

interface FireworkRocket {
  x: number;
  y: number;
  vy: number;
  targetY: number;
  color: string;
  secondaryColor: string;
  trail: Array<{ x: number; y: number }>;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface TreeLight {
  tierRatio: number; // 0 (top) to 1 (bottom)
  u: number; // -1 to 1 across tier width
  phase: number;
  speed: number;
  colorIdx: number;
  radius: number;
}

interface TreeOrnament {
  tierRatio: number;
  u: number;
  radius: number;
  colorIdx: number;
  kind: 'bauble' | 'candy' | 'crystal';
}

const LIGHT_PALETTES: Record<TreeLightMode, string[]> = {
  warm_gold: ['#ffe382', '#ffd166', '#ff8c42', '#ff4d6d', '#fff4cc'],
  rainbow: ['#ff4d6d', '#ffd166', '#38d9a9', '#4dabf7', '#e599f7', '#ff922b'],
  aurora: ['#74f2ce', '#7ce0ff', '#d8f5ff', '#b197fc', '#ffe066'],
  rose_gold: ['#ffc9c9', '#ffa8a8', '#ffd8a8', '#ffec99', '#e64980'],
};

const ORNAMENT_PALETTES: Record<TreeLightMode, string[]> = {
  warm_gold: ['#c92a2a', '#e6b84c', '#b02a37', '#f5e1a4', '#9c1c28'],
  rainbow: ['#e03131', '#f59f00', '#1c7ed6', '#2f9e44', '#ae3ec9'],
  aurora: ['#15aabf', '#66d9e8', '#38d9a9', '#e9ecef', '#748ffc'],
  rose_gold: ['#d6336c', '#f783ac', '#fcc2d7', '#f3c677', '#e6b89c'],
};

const FIREWORK_PAIRS: Array<[string, string]> = [
  ['#ffe066', '#ff6b6b'],
  ['#74f2ce', '#ffd43b'],
  ['#74c0fc', '#ffffff'],
  ['#ffa8a8', '#ffe8a3'],
  ['#d0bfff', '#74f2ce'],
];

const GROUND_Y_RATIO = 0.785;

function createLights(): TreeLight[] {
  const lights: TreeLight[] = [];
  const totalStrings = 8;
  for (let s = 0; s < totalStrings; s += 1) {
    const startRatio = 0.1 + s * 0.105;
    const count = 6 + Math.floor(s * 1.45);
    for (let i = 0; i < count; i += 1) {
      const p = count === 1 ? 0.5 : i / (count - 1);
      const u = -0.88 + p * 1.76;
      const sag = Math.sin(p * Math.PI) * 0.048;
      lights.push({
        tierRatio: Math.min(0.95, startRatio + sag),
        u,
        phase: (s * 1.7 + i * 0.9) % (Math.PI * 2),
        speed: 1.5 + ((i * 37 + s * 13) % 10) * 0.18,
        colorIdx: (s + i) % 5,
        radius: 2.8 + ((i + s) % 3) * 0.7,
      });
    }
  }
  return lights;
}

function createOrnaments(): TreeOrnament[] {
  const list: TreeOrnament[] = [];
  const anchors: Array<[number, number, number, 'bauble' | 'candy' | 'crystal']> = [
    [0.2, -0.35, 6, 'bauble'],
    [0.24, 0.3, 6.5, 'bauble'],
    [0.32, -0.58, 7, 'bauble'],
    [0.36, 0.05, 6, 'crystal'],
    [0.35, 0.55, 7, 'bauble'],
    [0.44, -0.25, 7.5, 'candy'],
    [0.46, 0.32, 7.5, 'bauble'],
    [0.48, -0.7, 7, 'bauble'],
    [0.54, 0.68, 7.5, 'crystal'],
    [0.58, -0.45, 8, 'bauble'],
    [0.59, 0.12, 8.5, 'bauble'],
    [0.64, -0.05, 7.5, 'candy'],
    [0.66, 0.5, 8, 'bauble'],
    [0.69, -0.74, 8.5, 'bauble'],
    [0.74, -0.32, 8.5, 'bauble'],
    [0.76, 0.25, 8.5, 'crystal'],
    [0.77, 0.74, 8.5, 'bauble'],
    [0.84, -0.56, 9, 'bauble'],
    [0.86, 0.0, 9.5, 'bauble'],
    [0.85, 0.48, 9, 'candy'],
    [0.9, -0.82, 8.5, 'bauble'],
    [0.91, -0.22, 9, 'crystal'],
    [0.9, 0.79, 8.5, 'bauble'],
  ];
  anchors.forEach(([tierRatio, u, radius, kind], idx) => {
    list.push({
      tierRatio,
      u,
      radius,
      colorIdx: idx % 5,
      kind,
    });
  });
  return list;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  rotation: number
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const angle = rotation + (i * Math.PI) / points;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(size * 0.75, -size * 0.4, size * 1.1, size * 0.45, 0, size * 1.15);
  ctx.bezierCurveTo(-size * 1.1, size * 0.45, -size * 0.75, -size * 0.4, 0, size * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGiftBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  boxColor: string,
  darkColor: string,
  ribbonColor: string,
  snowTop = true
): void {
  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(7, 15, 34, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5, y + h + 2, w * 0.62, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, boxColor);
  grad.addColorStop(1, darkColor);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();

  // Lid slightly wider
  ctx.fillStyle = boxColor;
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 3, w + 4, Math.min(10, h * 0.28), 2.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(x, y + Math.min(7, h * 0.22), w, 2);

  // Vertical ribbon
  ctx.fillStyle = ribbonColor;
  ctx.fillRect(x + w * 0.5 - 3, y - 3, 6, h + 3);
  // Horizontal ribbon
  ctx.fillRect(x, y + h * 0.5 - 2.5, w, 5);

  // Bow loops
  ctx.strokeStyle = ribbonColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5 - 6, y - 6.5, 6, 3.6, -0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5 + 6, y - 6.5, 6, 3.6, 0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ribbonColor;
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y - 4, 3, 0, Math.PI * 2);
  ctx.fill();

  if (snowTop) {
    ctx.fillStyle = 'rgba(244, 249, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.22, y - 2.5, w * 0.16, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + w * 0.78, y - 2.5, w * 0.14, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLampPost(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  height: number,
  time: number
): void {
  const topY = groundY - height;
  ctx.save();

  // Snow pool glow
  const flicker = 0.94 + Math.sin(time * 2.4 + x * 0.02) * 0.06;
  const snowGlow = ctx.createRadialGradient(x, groundY + 4, 6, x, groundY + 4, height * 0.65);
  snowGlow.addColorStop(0, `rgba(255, 214, 130, ${0.32 * flicker})`);
  snowGlow.addColorStop(0.45, `rgba(255, 198, 102, ${0.12 * flicker})`);
  snowGlow.addColorStop(1, 'rgba(255, 198, 102, 0)');
  ctx.fillStyle = snowGlow;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 4, height * 0.65, height * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();

  // Post shadow
  ctx.fillStyle = 'rgba(8, 16, 36, 0.36)';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Base pedestal
  ctx.fillStyle = '#1b263b';
  ctx.beginPath();
  ctx.moveTo(x - 10, groundY + 2);
  ctx.lineTo(x + 10, groundY + 2);
  ctx.lineTo(x + 6, groundY - 22);
  ctx.lineTo(x - 6, groundY - 22);
  ctx.closePath();
  ctx.fill();

  // Main pole
  ctx.strokeStyle = '#1e2c44';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, groundY - 20);
  ctx.lineTo(x, topY + 24);
  ctx.stroke();

  // Subtle rim highlight
  ctx.strokeStyle = 'rgba(255, 224, 160, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 1.5, groundY - 20);
  ctx.lineTo(x + 1.5, topY + 24);
  ctx.stroke();

  // Decorative crossbar
  ctx.strokeStyle = '#1e2c44';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 11, topY + 28);
  ctx.lineTo(x + 11, topY + 28);
  ctx.stroke();

  // Lantern housing
  const lanternY = topY + 12;
  const halo = ctx.createRadialGradient(x, lanternY, 4, x, lanternY, 68);
  halo.addColorStop(0, `rgba(255, 232, 163, ${0.58 * flicker})`);
  halo.addColorStop(0.35, `rgba(255, 198, 92, ${0.22 * flicker})`);
  halo.addColorStop(1, 'rgba(255, 180, 70, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, lanternY, 68, 0, Math.PI * 2);
  ctx.fill();

  // Glass lantern trapezoid
  ctx.fillStyle = '#fff3bf';
  ctx.beginPath();
  ctx.moveTo(x - 9, lanternY - 9);
  ctx.lineTo(x + 9, lanternY - 9);
  ctx.lineTo(x + 6.5, lanternY + 11);
  ctx.lineTo(x - 6.5, lanternY + 11);
  ctx.closePath();
  ctx.fill();

  // Lantern frame bars
  ctx.strokeStyle = '#1b263b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 3, lanternY - 9);
  ctx.lineTo(x - 2, lanternY + 11);
  ctx.moveTo(x + 3, lanternY - 9);
  ctx.lineTo(x + 2, lanternY + 11);
  ctx.stroke();

  // Lantern cap & snow puff
  ctx.fillStyle = '#162033';
  ctx.beginPath();
  ctx.moveTo(x - 13, lanternY - 9);
  ctx.lineTo(x, lanternY - 20);
  ctx.lineTo(x + 13, lanternY - 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(241, 248, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(x, lanternY - 12, 9.5, 2.5, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Small red bow / garland on pole
  ctx.fillStyle = '#c92a2a';
  ctx.beginPath();
  ctx.ellipse(x - 4.5, topY + 33, 4.5, 2.8, -0.3, 0, Math.PI * 2);
  ctx.ellipse(x + 4.5, topY + 33, 4.5, 2.8, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.arc(x, topY + 33, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export const ChristmasCanvas: React.FC<ChristmasCanvasProps> = ({
  treeLightMode,
  snowMode,
  effectRequest,
  boyX,
  girlX,
  boyConnected,
  girlConnected,
  onTreeClick,
  onSnowWalkClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    treeLightMode,
    snowMode,
    boyX,
    girlX,
    boyConnected,
    girlConnected,
    treePulse: 0,
    skyFlash: 0,
    skyFlashColor: '#ffe066',
  });
  const callbacksRef = useRef({ onTreeClick, onSnowWalkClick });
  const particlesRef = useRef<SparkParticle[]>([]);
  const fireworksRef = useRef<FireworkRocket[]>([]);
  const shootingStarsRef = useRef<ShootingStar[]>([]);
  const lastEffectSeqRef = useRef<number>(0);

  useEffect(() => {
    stateRef.current.treeLightMode = treeLightMode;
    stateRef.current.snowMode = snowMode;
    stateRef.current.boyX = boyX;
    stateRef.current.girlX = girlX;
    stateRef.current.boyConnected = boyConnected;
    stateRef.current.girlConnected = girlConnected;
  }, [treeLightMode, snowMode, boyX, girlX, boyConnected, girlConnected]);

  useEffect(() => {
    callbacksRef.current = { onTreeClick, onSnowWalkClick };
  }, [onTreeClick, onSnowWalkClick]);

  // Spawn real-time synced effects when a new EffectBroadcast arrives
  useEffect(() => {
    if (!effectRequest || effectRequest.seq === lastEffectSeqRef.current) return;
    lastEffectSeqRef.current = effectRequest.seq;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const effect = effectRequest.payload.effect;

    if (effect === 'fireworks') {
      const count = 4;
      for (let i = 0; i < count; i += 1) {
        const pair = FIREWORK_PAIRS[(i + Math.floor(Math.random() * 5)) % FIREWORK_PAIRS.length];
        const side = i % 2 === 0 ? 0.16 + Math.random() * 0.22 : 0.62 + Math.random() * 0.22;
        fireworksRef.current.push({
          x: w * side,
          y: h * (0.58 + Math.random() * 0.1),
          vy: -(h * (0.72 + Math.random() * 0.18)),
          targetY: h * (0.14 + Math.random() * 0.18),
          color: pair[0],
          secondaryColor: pair[1],
          trail: [],
        });
      }
    } else if (effect === 'hearts') {
      const midX = ((stateRef.current.boyX + stateRef.current.girlX) / 2) * w;
      const baseY = h * (GROUND_Y_RATIO - 0.14);
      const heartColors = ['#ff6b8b', '#ff8fab', '#ffb3c6', '#ffd166', '#e64980'];
      for (let i = 0; i < 28; i += 1) {
        particlesRef.current.push({
          x: midX + (Math.random() - 0.5) * Math.min(340, w * 0.42),
          y: baseY + (Math.random() - 0.5) * 44,
          vx: (Math.random() - 0.5) * 46,
          vy: -(58 + Math.random() * 76),
          size: 8.5 + Math.random() * 10,
          life: 0,
          maxLife: 2.8 + Math.random() * 1.4,
          color: heartColors[i % heartColors.length],
          kind: i % 5 === 0 ? 'spark' : 'heart',
          gravity: -12,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
    } else if (effect === 'tree_sparkle') {
      stateRef.current.treePulse = 1;
      const treeCX = w * 0.5;
      const treeH = Math.min(h * 0.52, w * 0.62, 500);
      const treeTopY = h * GROUND_Y_RATIO - treeH;
      const colors = LIGHT_PALETTES[stateRef.current.treeLightMode];
      for (let i = 0; i < 42; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 30 + Math.random() * 135;
        const ratio = Math.random();
        const spreadX = ratio * treeH * 0.32;
        particlesRef.current.push({
          x: treeCX + (Math.random() - 0.5) * spreadX * 2,
          y: treeTopY + ratio * treeH * 0.85,
          vx: Math.cos(angle) * speed * 0.7,
          vy: Math.sin(angle) * speed * 0.6 - 50,
          size: 2.4 + Math.random() * 4.2,
          life: 0,
          maxLife: 1.2 + Math.random() * 1.1,
          color: colors[i % colors.length],
          kind: 'starburst',
          gravity: 55,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
    } else if (effect === 'star_wish') {
      shootingStarsRef.current.push({
        x: w * (0.1 + Math.random() * 0.3),
        y: h * (0.06 + Math.random() * 0.14),
        vx: w * 0.55,
        vy: h * 0.16,
        life: 0,
        maxLife: 1.35,
      });
    }
  }, [effectRequest]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lights = createLights();
    const ornaments = createOrnaments();
    const snowflakes: Snowflake[] = [];
    const skyStars: Array<{ x: number; y: number; r: number; phase: number; speed: number }> = [];

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    for (let i = 0; i < 42; i += 1) {
      skyStars.push({
        x: Math.random(),
        y: Math.random() * 0.42,
        r: 0.9 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.1,
      });
    }

    const ensureSnowflakes = (targetCount: number) => {
      while (snowflakes.length < targetCount) {
        const depthRoll = Math.random();
        const depth: 0 | 1 | 2 = depthRoll < 0.5 ? 0 : depthRoll < 0.85 ? 1 : 2;
        snowflakes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: depth === 0 ? 1.1 + Math.random() * 1.2 : depth === 1 ? 2 + Math.random() * 1.8 : 3.2 + Math.random() * 2.4,
          vy: depth === 0 ? 16 + Math.random() * 14 : depth === 1 ? 30 + Math.random() * 22 : 52 + Math.random() * 32,
          vx: (Math.random() - 0.5) * 14,
          driftPhase: Math.random() * Math.PI * 2,
          driftAmp: depth === 0 ? 10 : depth === 1 ? 20 : 32,
          depth,
          alpha: depth === 0 ? 0.35 + Math.random() * 0.25 : depth === 1 ? 0.55 + Math.random() * 0.25 : 0.78 + Math.random() * 0.2,
        });
      }
      if (snowflakes.length > targetCount) {
        snowflakes.length = targetCount;
      }
    };
    ensureSnowflakes(140);

    // Seed gentle floating fireflies near the clearing
    for (let i = 0; i < 24; i += 1) {
      particlesRef.current.push({
        x: width * (0.22 + Math.random() * 0.56),
        y: height * (0.35 + Math.random() * 0.44),
        vx: (Math.random() - 0.5) * 12,
        vy: -(6 + Math.random() * 10),
        size: 1.5 + Math.random() * 2,
        life: Math.random() * 4,
        maxLife: 4 + Math.random() * 3,
        color: i % 2 === 0 ? '#ffe599' : '#b7f4e1',
        kind: 'firefly',
        gravity: 0,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let smokeAccum = 0;
    let shootingStarAccum = 0;

    const getTreeMetrics = () => {
      const groundY = height * GROUND_Y_RATIO;
      const treeH = Math.min(height * 0.54, width * 0.64, 510);
      const treeHalfW = treeH * 0.36;
      const treeCX = width * 0.5;
      const treeTopY = groundY - treeH;
      return { groundY, treeH, treeHalfW, treeCX, treeTopY };
    };

    const drawTree = (time: number) => {
      const { groundY, treeH, treeHalfW, treeCX, treeTopY } = getTreeMetrics();
      const mode = stateRef.current.treeLightMode;
      const palette = LIGHT_PALETTES[mode];
      const ornamentColors = ORNAMENT_PALETTES[mode];
      const pulse = stateRef.current.treePulse;
      const sway = Math.sin(time * 0.85) * 2.2;

      ctx.save();

      // Radiant warm ambient light cast onto the snow beneath the tree
      const floorGlow = ctx.createRadialGradient(
        treeCX,
        groundY + 6,
        12,
        treeCX,
        groundY + 6,
        treeHalfW * 1.9
      );
      const primaryGlow =
        mode === 'aurora'
          ? '116, 242, 206'
          : mode === 'rose_gold'
            ? '255, 178, 196'
            : '255, 208, 112';
      floorGlow.addColorStop(0, `rgba(${primaryGlow}, ${0.38 + pulse * 0.2})`);
      floorGlow.addColorStop(0.45, `rgba(${primaryGlow}, ${0.15 + pulse * 0.08})`);
      floorGlow.addColorStop(1, `rgba(${primaryGlow}, 0)`);
      ctx.fillStyle = floorGlow;
      ctx.beginPath();
      ctx.ellipse(treeCX, groundY + 6, treeHalfW * 1.9, treeH * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft radial blended shadow beneath gifts & tree (no harsh flat edge)
      ctx.save();
      ctx.translate(treeCX, groundY + 4);
      ctx.scale(1, 0.18);
      const shadowGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, treeHalfW * 0.98);
      shadowGrad.addColorStop(0, 'rgba(6, 13, 30, 0.5)');
      shadowGrad.addColorStop(0.65, 'rgba(8, 17, 38, 0.22)');
      shadowGrad.addColorStop(1, 'rgba(8, 17, 38, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, treeHalfW * 0.98, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Trunk
      const trunkW = Math.max(22, treeH * 0.072);
      const trunkH = treeH * 0.11;
      const trunkGrad = ctx.createLinearGradient(
        treeCX - trunkW / 2,
        groundY - trunkH,
        treeCX + trunkW / 2,
        groundY
      );
      trunkGrad.addColorStop(0, '#3a2216');
      trunkGrad.addColorStop(0.5, '#5c3723');
      trunkGrad.addColorStop(1, '#2b180e');
      ctx.fillStyle = trunkGrad;
      ctx.fillRect(treeCX - trunkW / 2, groundY - trunkH, trunkW, trunkH + 4);

      // Soft radiant atmospheric aura behind the entire tree
      const treeAura = ctx.createRadialGradient(
        treeCX,
        treeTopY + treeH * 0.44,
        18,
        treeCX,
        treeTopY + treeH * 0.44,
        treeHalfW * 1.75
      );
      treeAura.addColorStop(0, `rgba(${primaryGlow}, ${0.2 + pulse * 0.2})`);
      treeAura.addColorStop(0.55, `rgba(${primaryGlow}, ${0.06 + pulse * 0.08})`);
      treeAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = treeAura;
      ctx.beginPath();
      ctx.arc(treeCX, treeTopY + treeH * 0.44, treeHalfW * 1.75, 0, Math.PI * 2);
      ctx.fill();

      // 7 lush layered evergreen bough tiers with organic frosted needle tips
      const tiers = 7;
      for (let t = tiers - 1; t >= 0; t -= 1) {
        const ratio = t / (tiers - 1);
        const tierTop = treeTopY + treeH * (0.03 + ratio * 0.62);
        const tierBottom = treeTopY + treeH * (0.26 + ratio * 0.68);
        const halfW = treeHalfW * (0.22 + ratio * 0.82);
        const tierSway = sway * (1 - ratio * 0.78);
        const centerX = treeCX + tierSway;
        const scallops = 6 + t;

        // Build scalloped bough points once so pine layer & frost rim share exact geometry
        const tipPoints: Array<{ x: number; y: number }> = [];
        const notchPoints: Array<{ x: number; y: number }> = [];
        for (let s = 0; s <= scallops; s += 1) {
          const p = s / scallops;
          const bx = centerX - halfW + p * halfW * 2;
          const arch = Math.sin(p * Math.PI) * (13 + ratio * 5);
          const wave = ((s * 17 + t * 7) % 5) - 2;
          tipPoints.push({ x: bx, y: tierBottom + arch + 6 + wave });
          if (s < scallops) {
            const np = (s + 0.5) / scallops;
            const nx = centerX - halfW + np * halfW * 2;
            const nArch = Math.sin(np * Math.PI) * (11 + ratio * 4);
            notchPoints.push({ x: nx, y: tierBottom + nArch - 8 });
          }
        }

        // Deep shadowed underside pine silhouette
        const boughGrad = ctx.createLinearGradient(centerX, tierTop, centerX, tierBottom + 20);
        boughGrad.addColorStop(0, t <= 1 ? '#297e5b' : '#1b6649');
        boughGrad.addColorStop(0.5, '#0f4934');
        boughGrad.addColorStop(1, '#072a1e');

        ctx.fillStyle = boughGrad;
        ctx.beginPath();
        ctx.moveTo(centerX, tierTop);
        ctx.lineTo(tipPoints[scallops].x, tipPoints[scallops].y);
        for (let s = scallops - 1; s >= 0; s -= 1) {
          ctx.quadraticCurveTo(
            notchPoints[s].x,
            notchPoints[s].y,
            tipPoints[s].x,
            tipPoints[s].y
          );
        }
        ctx.closePath();
        ctx.fill();

        // Warm subtle foliage center sheen for 3D cylindrical volume
        const coneSheen = ctx.createLinearGradient(centerX - halfW, 0, centerX + halfW, 0);
        coneSheen.addColorStop(0, 'rgba(6, 20, 18, 0.35)');
        coneSheen.addColorStop(0.45, 'rgba(72, 168, 126, 0.14)');
        coneSheen.addColorStop(0.65, `rgba(${primaryGlow}, 0.08)`);
        coneSheen.addColorStop(1, 'rgba(6, 20, 18, 0.35)');
        ctx.fillStyle = coneSheen;
        ctx.fill();

        // Organic delicate snow frosting following the actual scalloped bough tips
        ctx.save();
        ctx.beginPath();
        for (let s = 0; s <= scallops; s += 1) {
          const tp = tipPoints[s];
          if (s === 0) ctx.moveTo(tp.x, tp.y);
          else {
            ctx.quadraticCurveTo(
              notchPoints[s - 1].x,
              notchPoints[s - 1].y + 2,
              tp.x,
              tp.y
            );
          }
        }
        ctx.strokeStyle = 'rgba(226, 242, 255, 0.52)';
        ctx.lineWidth = 3.2 + ratio * 1.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Crisp airy snow glint along outer tips only
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      // Shimmering draped golden tinsel garlands
      ctx.save();
      for (let g = 0; g < 6; g += 1) {
        const yRatio = 0.21 + g * 0.125;
        const gy = treeTopY + treeH * yRatio;
        const halfW = treeHalfW * (0.2 + yRatio * 0.82);
        const tierSway = sway * (1 - yRatio * 0.7);
        const cx = treeCX + tierSway;
        const sag = 17 + g * 3.8;

        ctx.strokeStyle =
          mode === 'aurora'
            ? 'rgba(186, 245, 255, 0.55)'
            : 'rgba(255, 224, 140, 0.65)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - halfW * 0.88, gy - 4);
        ctx.quadraticCurveTo(cx, gy + sag, cx + halfW * 0.88, gy + 5);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 252, 228, 0.9)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([2, 6]);
        ctx.lineDashOffset = -time * 16 + g * 5;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // Glossy glass ornaments, candy canes & crystal snowflakes
      for (const orn of ornaments) {
        const oy = treeTopY + treeH * orn.tierRatio;
        const maxW = treeHalfW * (0.14 + orn.tierRatio * 0.88);
        const ox = treeCX + sway * (1 - orn.tierRatio * 0.7) + orn.u * maxW;
        const color = ornamentColors[orn.colorIdx];

        if (orn.kind === 'bauble') {
          ctx.save();
          // Gold cap
          ctx.fillStyle = '#e6c26e';
          ctx.fillRect(ox - 2.2, oy - orn.radius - 2.5, 4.4, 3);
          // Sphere gradient
          const grad = ctx.createRadialGradient(
            ox - orn.radius * 0.35,
            oy - orn.radius * 0.35,
            1,
            ox,
            oy,
            orn.radius
          );
          grad.addColorStop(0, '#fff7df');
          grad.addColorStop(0.28, color);
          grad.addColorStop(1, 'rgba(10, 12, 22, 0.82)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ox, oy, orn.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (orn.kind === 'candy') {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(-0.35);
          ctx.strokeStyle = '#fff5f5';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 7);
          ctx.lineTo(0, -4);
          ctx.arc(3.5, -4, 3.5, Math.PI, 0, false);
          ctx.stroke();
          ctx.strokeStyle = '#e03131';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([3, 3.5]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        } else {
          ctx.save();
          const sparkle = 0.65 + Math.sin(time * 2.5 + orn.tierRatio * 12) * 0.35;
          ctx.strokeStyle = `rgba(224, 247, 255, ${sparkle})`;
          ctx.lineWidth = 1.6;
          ctx.translate(ox, oy);
          ctx.rotate(time * 0.35 + orn.u);
          for (let a = 0; a < 3; a += 1) {
            ctx.rotate(Math.PI / 3);
            ctx.beginPath();
            ctx.moveTo(-orn.radius, 0);
            ctx.lineTo(orn.radius, 0);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Twinkling fairy lights with additive glow pools
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const light of lights) {
        const ly = treeTopY + treeH * light.tierRatio;
        const maxW = treeHalfW * (0.12 + light.tierRatio * 0.89);
        const lx = treeCX + sway * (1 - light.tierRatio * 0.72) + light.u * maxW;
        const wave = 0.55 + 0.45 * Math.sin(time * light.speed + light.phase);
        const pulseBoost = pulse > 0 ? pulse * 0.45 * Math.max(0, Math.sin((1 - light.tierRatio) * 5 - pulse * 6)) : 0;
        const intensity = Math.min(1, wave + pulseBoost);
        const color = palette[(light.colorIdx + (mode === 'rainbow' ? Math.floor(time * 0.6) : 0)) % palette.length];

        const halo = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, light.radius * (4.2 + pulse * 1.5));
        halo.addColorStop(0, color);
        halo.addColorStop(0.35, color + '77');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = intensity * 0.92;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(lx, ly, light.radius * (4.2 + pulse * 1.5), 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.8 + intensity * 0.2;
        ctx.fillStyle = '#fffef5';
        ctx.beginPath();
        ctx.arc(lx, ly, light.radius * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Radiant Star Topper with rotating volumetric rays
      const starX = treeCX + sway;
      const starY = treeTopY + treeH * 0.015;
      const starPulse = 1 + Math.sin(time * 2.8) * 0.08 + pulse * 0.25;
      const starR = Math.max(20, treeH * 0.056) * starPulse;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // Rotating soft light rays
      for (let i = 0; i < 8; i += 1) {
        const angle = time * 0.14 + (i * Math.PI) / 4;
        const rayLen = starR * (i % 2 === 0 ? 3.8 : 2.5);
        const grad = ctx.createLinearGradient(
          starX,
          starY,
          starX + Math.cos(angle) * rayLen,
          starY + Math.sin(angle) * rayLen
        );
        grad.addColorStop(0, `rgba(255, 240, 170, ${0.42 + pulse * 0.2})`);
        grad.addColorStop(1, 'rgba(255, 224, 120, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = i % 2 === 0 ? 3.5 : 2;
        ctx.beginPath();
        ctx.moveTo(starX, starY);
        ctx.lineTo(starX + Math.cos(angle) * rayLen, starY + Math.sin(angle) * rayLen);
        ctx.stroke();
      }

      const starHalo = ctx.createRadialGradient(starX, starY, 2, starX, starY, starR * 2.6);
      starHalo.addColorStop(0, 'rgba(255, 248, 200, 0.95)');
      starHalo.addColorStop(0.3, 'rgba(255, 214, 102, 0.45)');
      starHalo.addColorStop(1, 'rgba(255, 200, 60, 0)');
      ctx.fillStyle = starHalo;
      ctx.beginPath();
      ctx.arc(starX, starY, starR * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const starFill = ctx.createRadialGradient(starX, starY, 2, starX, starY, starR);
      starFill.addColorStop(0, '#ffffff');
      starFill.addColorStop(0.45, '#ffe066');
      starFill.addColorStop(1, '#f08c00');
      ctx.fillStyle = starFill;
      drawStar(ctx, starX, starY, starR, starR * 0.36, 8, -Math.PI / 2 + Math.sin(time * 0.9) * 0.05);
      ctx.fill();

      // Gift boxes nestled around the trunk
      const scale = Math.max(0.75, Math.min(1.15, treeH / 420));
      drawGiftBox(ctx, treeCX - 88 * scale, groundY - 26 * scale, 42 * scale, 34 * scale, '#c92a2a', '#7f1d1d', '#ffd43b');
      drawGiftBox(ctx, treeCX + 46 * scale, groundY - 30 * scale, 46 * scale, 38 * scale, '#1c7ed6', '#183a6d', '#ffe8a3');
      drawGiftBox(ctx, treeCX - 48 * scale, groundY - 18 * scale, 36 * scale, 28 * scale, '#2b8a3e', '#144d22', '#ff8787');
      drawGiftBox(ctx, treeCX + 14 * scale, groundY - 20 * scale, 38 * scale, 30 * scale, '#f0b429', '#a66b08', '#c92a2a');
      drawGiftBox(ctx, treeCX - 14 * scale, groundY - 12 * scale, 30 * scale, 24 * scale, '#ae3ec9', '#5c1f6e', '#ffe066');

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      if (stateRef.current.treePulse > 0) {
        stateRef.current.treePulse = Math.max(0, stateRef.current.treePulse - dt * 0.85);
      }
      if (stateRef.current.skyFlash > 0) {
        stateRef.current.skyFlash = Math.max(0, stateRef.current.skyFlash - dt * 1.4);
      }

      ctx.clearRect(0, 0, width, height);

      // Gentle firework reflection flash across sky
      if (stateRef.current.skyFlash > 0) {
        ctx.save();
        ctx.globalAlpha = stateRef.current.skyFlash * 0.2;
        const flashGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.22,
          20,
          width * 0.5,
          height * 0.22,
          width * 0.65
        );
        flashGrad.addColorStop(0, stateRef.current.skyFlashColor);
        flashGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Soft twinkling star glints over the upper night sky
      ctx.save();
      for (const s of skyStars) {
        const a = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * s.speed + s.phase), 2);
        const sx = s.x * width;
        const sy = s.y * height;
        ctx.fillStyle = `rgba(255, 250, 232, ${a * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.r > 1.9 && a > 0.75) {
          ctx.strokeStyle = `rgba(255, 250, 232, ${a * 0.45})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sx - 6, sy);
          ctx.lineTo(sx + 6, sy);
          ctx.moveTo(sx, sy - 6);
          ctx.lineTo(sx, sy + 6);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Occasional automatic shooting star
      shootingStarAccum += dt;
      if (shootingStarAccum > 9.5) {
        shootingStarAccum = 0;
        if (shootingStarsRef.current.length < 2) {
          shootingStarsRef.current.push({
            x: width * (0.08 + Math.random() * 0.35),
            y: height * (0.05 + Math.random() * 0.14),
            vx: width * 0.5,
            vy: height * 0.15,
            life: 0,
            maxLife: 1.15,
          });
        }
      }

      for (let i = shootingStarsRef.current.length - 1; i >= 0; i -= 1) {
        const st = shootingStarsRef.current[i];
        st.life += dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        const progress = st.life / st.maxLife;
        if (progress >= 1) {
          shootingStarsRef.current.splice(i, 1);
          continue;
        }
        const alpha = Math.sin(progress * Math.PI);
        const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 0.22, st.y - st.vy * 0.22);
        grad.addColorStop(0, `rgba(255, 248, 214, ${alpha})`);
        grad.addColorStop(1, 'rgba(255, 248, 214, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - st.vx * 0.22, st.y - st.vy * 0.22);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cozy left cabin chimney smoke
      smokeAccum += dt;
      if (smokeAccum > 0.35) {
        smokeAccum = 0;
        particlesRef.current.push({
          x: width * 0.193,
          y: height * 0.445,
          vx: 8 + Math.random() * 8,
          vy: -(18 + Math.random() * 10),
          size: 7 + Math.random() * 6,
          life: 0,
          maxLife: 4.5,
          color: '#dce7f5',
          kind: 'smoke',
          gravity: -2,
          twinklePhase: 0,
        });
      }

      // Fireworks rockets behind tree
      for (let i = fireworksRef.current.length - 1; i >= 0; i -= 1) {
        const fw = fireworksRef.current[i];
        fw.trail.push({ x: fw.x, y: fw.y });
        if (fw.trail.length > 10) fw.trail.shift();
        fw.y += fw.vy * dt;
        fw.vy += 120 * dt;

        // Draw trail
        ctx.save();
        for (let t = 0; t < fw.trail.length; t += 1) {
          const p = fw.trail[t];
          ctx.fillStyle = fw.color;
          ctx.globalAlpha = (t / fw.trail.length) * 0.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (fw.y <= fw.targetY || fw.vy >= 0) {
          stateRef.current.skyFlash = 0.85;
          stateRef.current.skyFlashColor = fw.color;
          const burstCount = 34;
          for (let k = 0; k < burstCount; k += 1) {
            const angle = (k / burstCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
            const speed = 75 + Math.random() * 115;
            particlesRef.current.push({
              x: fw.x,
              y: fw.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              size: 2.2 + Math.random() * 2.2,
              life: 0,
              maxLife: 1.3 + Math.random() * 0.7,
              color: k % 3 === 0 ? fw.secondaryColor : fw.color,
              kind: 'ember',
              gravity: 95,
              twinklePhase: Math.random() * Math.PI * 2,
            });
          }
          fireworksRef.current.splice(i, 1);
        }
      }

      // Draw far snow layer behind tree
      const snowTarget =
        stateRef.current.snowMode === 'gentle'
          ? 125
          : stateRef.current.snowMode === 'blizzard'
            ? 260
            : 155;
      const snowSpeedMult =
        stateRef.current.snowMode === 'gentle'
          ? 1
          : stateRef.current.snowMode === 'blizzard'
            ? 2.1
            : 0.78;
      const windX = stateRef.current.snowMode === 'blizzard' ? 44 : 10;
      ensureSnowflakes(snowTarget);

      for (const f of snowflakes) {
        f.y += f.vy * snowSpeedMult * dt;
        f.x += (f.vx + windX + Math.sin(elapsed * 0.9 + f.driftPhase) * f.driftAmp * 0.45) * dt;
        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 20) f.x = -20;
        if (f.x < -20) f.x = width + 20;

        if (f.depth === 0) {
          ctx.fillStyle = `rgba(240, 247, 255, ${f.alpha})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Victorian street lamps flanking the clearing + delicate twinkling snow glints
      const { groundY } = getTreeMetrics();
      const lampH = Math.min(height * 0.25, 195);
      if (width > 640) {
        const leftLampX = width * 0.225;
        const rightLampX = width * 0.775;

        // Delicate overhead glowing festoon string curving from cabins to lamps
        const drawFestoon = (
          x1: number,
          y1: number,
          x2: number,
          y2: number,
          bulbs: number,
          sag: number
        ) => {
          ctx.save();
          ctx.strokeStyle = 'rgba(25, 34, 52, 0.5)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2);
          ctx.stroke();
          ctx.globalCompositeOperation = 'lighter';
          for (let b = 1; b < bulbs; b += 1) {
            const t = b / bulbs;
            const bx =
              (1 - t) * (1 - t) * x1 +
              2 * (1 - t) * t * ((x1 + x2) / 2) +
              t * t * x2;
            const by =
              (1 - t) * (1 - t) * y1 +
              2 * (1 - t) * t * (Math.max(y1, y2) + sag) +
              t * t * y2;
            const glow = 0.65 + 0.35 * Math.sin(elapsed * 2.2 + b * 0.9);
            const g = ctx.createRadialGradient(bx, by, 0.5, bx, by, 14);
            g.addColorStop(0, `rgba(255, 236, 179, ${0.9 * glow})`);
            g.addColorStop(0.4, `rgba(255, 198, 102, ${0.3 * glow})`);
            g.addColorStop(1, 'rgba(255, 198, 102, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(bx, by, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff9db';
            ctx.beginPath();
            ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        };

        drawFestoon(width * 0.08, height * 0.44, leftLampX, groundY - lampH + 10, 7, 36);
        drawFestoon(rightLampX, groundY - lampH + 10, width * 0.92, height * 0.43, 7, 36);

        drawLampPost(ctx, leftLampX, groundY - 4, lampH, elapsed);
        drawLampPost(ctx, rightLampX, groundY - 4, lampH, elapsed);
      }

      // Soft twinkling diamond sparkles resting on the moonlit snow ground
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let sp = 0; sp < 26; sp += 1) {
        const sx = width * (0.12 + ((sp * 73) % 76) / 100);
        const sy = groundY + 12 + ((sp * 41) % 68);
        if (sy > height - 20) continue;
        const tw = Math.pow(Math.max(0, Math.sin(elapsed * (1.8 + (sp % 4) * 0.4) + sp * 1.9)), 4);
        if (tw < 0.08) continue;
        ctx.globalAlpha = tw * 0.85;
        ctx.fillStyle = sp % 3 === 0 ? '#ffe8a3' : '#e7f5ff';
        drawStar(ctx, sx, sy, 4.2 * tw + 1, 1.2 * tw + 0.4, 4, 0);
        ctx.fill();
      }
      ctx.restore();

      // Grand centerpiece Christmas tree
      drawTree(elapsed);

      // Update & draw particles (smoke, fireflies, embers, hearts, starbursts)
      for (let i = particlesRef.current.length - 1; i >= 0; i -= 1) {
        const p = particlesRef.current[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          if (p.kind === 'firefly') {
            p.x = width * (0.2 + Math.random() * 0.6);
            p.y = height * (0.42 + Math.random() * 0.36);
            p.life = 0;
            continue;
          }
          particlesRef.current.splice(i, 1);
          continue;
        }

        const progress = p.life / p.maxLife;
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        ctx.save();
        if (p.kind === 'smoke') {
          const r = p.size + progress * 22;
          ctx.fillStyle = `rgba(215, 228, 246, ${(1 - progress) * 0.16})`;
          ctx.beginPath();
          ctx.arc(p.x + Math.sin(elapsed + progress * 3) * 8, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'firefly') {
          const fade = Math.sin(progress * Math.PI);
          const twinkle = 0.5 + 0.5 * Math.sin(elapsed * 3.5 + p.twinklePhase);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = fade * twinkle * 0.85;
          const halo = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.size * 4.5);
          halo.addColorStop(0, p.color);
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'heart') {
          const alpha = progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85;
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.fillStyle = p.color;
          drawHeart(ctx, p.x + Math.sin(elapsed * 3 + p.twinklePhase) * 8, p.y, p.size * (0.85 + Math.sin(progress * Math.PI) * 0.25));
        } else if (p.kind === 'ember') {
          p.vx *= 0.985;
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.max(0, 1 - progress);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - progress * 0.4), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.max(0, 1 - progress);
          ctx.fillStyle = p.color;
          drawStar(ctx, p.x, p.y, p.size * 1.4, p.size * 0.45, 4, elapsed * 2 + p.twinklePhase);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw mid & foreground snow
      for (const f of snowflakes) {
        if (f.depth === 0) continue;
        if (stateRef.current.snowMode === 'crystal' && f.depth === 2) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(elapsed * 0.6 + f.driftPhase);
          ctx.strokeStyle = `rgba(225, 245, 255, ${f.alpha * 0.9})`;
          ctx.lineWidth = 1.1;
          for (let a = 0; a < 3; a += 1) {
            ctx.rotate(Math.PI / 3);
            ctx.beginPath();
            ctx.moveTo(-f.r * 1.4, 0);
            ctx.lineTo(f.r * 1.4, 0);
            ctx.stroke();
          }
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(245, 250, 255, ${f.alpha})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const groundY = rect.height * GROUND_Y_RATIO;
    const treeH = Math.min(rect.height * 0.54, rect.width * 0.64, 510);
    const treeTopY = groundY - treeH;
    const treeHalfW = treeH * 0.34;
    const treeCX = rect.width * 0.5;

    // Detect click inside the Christmas tree triangle
    if (y >= treeTopY && y <= groundY) {
      const ratio = (y - treeTopY) / treeH;
      const maxX = Math.max(36, treeHalfW * (0.2 + ratio * 0.9));
      if (Math.abs(x - treeCX) <= maxX) {
        callbacksRef.current.onTreeClick();
        return;
      }
    }

    // Detect click on the snowy ground courtyard to walk
    if (y >= rect.height * 0.58 && y <= rect.height * 0.92) {
      callbacksRef.current.onSnowWalkClick(x / rect.width);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      data-testid="christmas-canvas"
      onPointerDown={handlePointerDown}
      className="absolute inset-0 w-full h-full cursor-pointer"
      aria-label="Khung cảnh cây thông Giáng Sinh tương tác"
    />
  );
};
