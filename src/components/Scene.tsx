"use client";
// Scène 3D : ordinateur rétro beige + boîte de disquettes (les skills).
// Tout est modélisé en primitives : pas de modèle externe, pas de police commerciale.
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DISKS, type Disk, type DiskId } from "@/lib/disks";
import type { Counts } from "./Home";

type Props = {
  counts: Counts;
  hover: DiskId | null;
  inserted: DiskId | null;
  onHover: (id: DiskId | null) => void;
  onInsert: (id: DiskId) => void;
  onLoaded: (id: DiskId) => void;
};

// ---------- Palette ----------
const BEIGE = "#e6dece";
const BEIGE_DARK = "#d3c9b5";
const KEY = "#4b433c";
const ORANGE = "#e2622b";
const PHOS = "#6cf08a";

// ---------- Repères (monde) ----------
const PC_X = -0.7;
const SLOT = new THREE.Vector3(PC_X + 0.85, 0.4, 1.42); // fente du lecteur
const SCREEN_CENTER = new THREE.Vector3(PC_X - 0.33, 2.2, 1.27);
const CAM_REST = new THREE.Vector3(0.9, 3.7, 10.8);
const LOOK_REST = new THREE.Vector3(0.05, 1.5, 0.6);
const INSERT_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, Math.PI, 0, "YXZ"));

// Durées de l'animation d'insertion (secondes)
// (?lent=5 dans l'URL ralentit l'animation, pratique pour la régler)
const SLOW = typeof window !== "undefined" ? Number(new URLSearchParams(window.location.search).get("lent")) || 1 : 1;
const T_FLY = 0.8 * SLOW;
const T_SLIDE = 0.35 * SLOW;
const T_LOAD = 1.0 * SLOW;

function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([document.fonts.load('32px "VT323"'), document.fonts.load('32px "Silkscreen"'), document.fonts.load('bold 32px "Silkscreen"')])
      .catch(() => null)
      .finally(() => setReady(true));
  }, []);
  return ready;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

// =====================================================================

export default function Scene(props: Props) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: CAM_REST.toArray(), fov: 30, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => props.onHover(null)}
    >
      <ambientLight intensity={0.55} />
      <hemisphereLight args={["#fff6e4", "#b5a688", 0.7]} />
      <directionalLight
        position={[5, 9, 7]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-6, 4, 3]} intensity={0.35} color="#ffe2c4" />
      <World {...props} />
      <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={16} blur={2.4} far={4} resolution={1024} color="#5a4a30" />
    </Canvas>
  );
}

function World({ counts, hover, inserted, onHover, onInsert, onLoaded }: Props) {
  const fonts = useFontsReady();
  const clock = useRef({ t0: -1 });
  const [phase, setPhase] = useState<"idle" | "fly" | "load" | "done">("idle");
  const progress = useRef(0);

  useEffect(() => {
    if (inserted) {
      clock.current.t0 = -1;
      setPhase("fly");
    }
  }, [inserted]);

  useFrame(({ clock: c }) => {
    if (!inserted || phase === "done") return;
    if (clock.current.t0 < 0) clock.current.t0 = c.elapsedTime;
    const t = c.elapsedTime - clock.current.t0;
    if (phase === "fly" && t > T_FLY + T_SLIDE) setPhase("load");
    progress.current = clamp01((t - T_FLY - T_SLIDE) / T_LOAD);
    if (phase === "load" && progress.current >= 1) {
      setPhase("done");
      onLoaded(inserted);
    }
  });

  return (
    <>
      <Rig phase={phase} />
      <Computer counts={counts} hover={hover} inserted={inserted} phase={phase} progress={progress} fonts={fonts} />
      <Keyboard />
      <DiskBox />
      {DISKS.map((d, i) => (
        <FloppyDisk
          key={d.id}
          disk={d}
          index={i}
          count={counts[d.id]}
          fonts={fonts}
          hovered={hover === d.id}
          state={inserted === d.id ? "inserting" : inserted ? "idle-locked" : "idle"}
          onHover={onHover}
          onInsert={onInsert}
        />
      ))}
    </>
  );
}

// ---------- Caméra : léger parallaxe, puis plongée dans l'écran ----------

function Rig({ phase }: { phase: string }) {
  const { camera, pointer, size } = useThree();
  const look = useRef(LOOK_REST.clone());
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const k = 1 - Math.pow(0.0015, dt);
    if (phase === "load" || phase === "done") {
      tmp.set(SCREEN_CENTER.x, SCREEN_CENTER.y, SCREEN_CENTER.z + 3.1);
      camera.position.lerp(tmp, k * 0.9);
      look.current.lerp(SCREEN_CENTER, k);
    } else {
      // écran étroit (mobile) : on recule pour garder ordinateur + disquettes dans le cadre
      const aspect = size.width / size.height;
      const zoom = Math.min(3, Math.max(1, 1.45 / aspect));
      tmp.subVectors(CAM_REST, LOOK_REST).multiplyScalar(zoom).add(LOOK_REST);
      tmp.x += pointer.x * 0.7;
      tmp.y += pointer.y * 0.35 - (zoom - 1) * 1.2;
      camera.position.lerp(tmp, k * 0.5);
      look.current.lerp(LOOK_REST, k);
    }
    camera.lookAt(look.current);
  });
  return null;
}

// ---------- Ordinateur ----------

function Computer({
  counts,
  hover,
  inserted,
  phase,
  progress,
  fonts,
}: {
  counts: Counts;
  hover: DiskId | null;
  inserted: DiskId | null;
  phase: string;
  progress: React.RefObject<number>;
  fonts: boolean;
}) {
  const led = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (!led.current) return;
    const on = phase === "load" ? Math.sin(clock.elapsedTime * 28) > 0 : phase === "done";
    led.current.emissiveIntensity = on ? 3 : 0.15;
  });

  const vents = (y0: number) =>
    [0, 1, 2, 3, 4].flatMap((r) =>
      [0, 1].map((c) => (
        <mesh key={`${y0}-${r}-${c}`} position={[1.18 + c * 0.27, y0 - r * 0.1, 1.205]}>
          <boxGeometry args={[0.2, 0.035, 0.02]} />
          <meshStandardMaterial color="#2b2723" roughness={0.9} />
        </mesh>
      )),
    );

  return (
    <group position={[PC_X, 0, 0]}>
      {/* Unité centrale */}
      <RoundedBox args={[3.7, 0.72, 2.8]} radius={0.07} smoothness={4} position={[0, 0.36, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={BEIGE} roughness={0.75} />
      </RoundedBox>
      {/* Façade du lecteur de disquettes */}
      <RoundedBox args={[1.5, 0.36, 0.06]} radius={0.02} position={[0.85, 0.4, 1.39]}>
        <meshStandardMaterial color={BEIGE_DARK} roughness={0.8} />
      </RoundedBox>
      <mesh position={[0.85, 0.4, 1.425]}>
        <boxGeometry args={[1.12, 0.08, 0.02]} />
        <meshStandardMaterial color="#141210" roughness={1} />
      </mesh>
      <mesh position={[1.42, 0.3, 1.43]}>
        <boxGeometry args={[0.16, 0.06, 0.03]} />
        <meshStandardMaterial color="#8a8172" roughness={0.6} />
      </mesh>
      {/* LED d'activité */}
      <mesh position={[0.2, 0.3, 1.43]}>
        <boxGeometry args={[0.07, 0.04, 0.02]} />
        <meshStandardMaterial ref={led} color="#2f6b3c" emissive={PHOS} emissiveIntensity={0.15} toneMapped={false} />
      </mesh>
      {/* Grille gauche de l'unité */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-1.35 + i * 0.16, 0.4, 1.405]}>
          <boxGeometry args={[0.06, 0.26, 0.01]} />
          <meshStandardMaterial color="#b7ad98" roughness={0.9} />
        </mesh>
      ))}

      {/* Moniteur */}
      <group position={[0, 0.72, -0.1]}>
        <RoundedBox args={[3.5, 2.95, 2.6]} radius={0.14} smoothness={4} position={[0, 1.5, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={BEIGE} roughness={0.72} />
        </RoundedBox>
        {/* arrière bombé du tube */}
        <RoundedBox args={[2.8, 2.3, 1.2]} radius={0.3} smoothness={4} position={[-0.1, 1.45, -1.5]} castShadow>
          <meshStandardMaterial color={BEIGE_DARK} roughness={0.8} />
        </RoundedBox>
        {/* creux de l'écran */}
        <RoundedBox args={[2.62, 2.2, 0.08]} radius={0.1} smoothness={4} position={[-0.33, 1.48, 1.27]}>
          <meshStandardMaterial color="#cfc5b0" roughness={0.85} />
        </RoundedBox>
        <RoundedBox args={[2.38, 1.96, 0.06]} radius={0.16} smoothness={4} position={[-0.33, 1.48, 1.3]}>
          <meshStandardMaterial color="#121411" roughness={0.6} />
        </RoundedBox>
        <CrtScreen counts={counts} hover={hover} inserted={inserted} phase={phase} progress={progress} fonts={fonts} />
        {/* Colonne de droite : badge, ouïes, molettes, interrupteur */}
        <RoundedBox args={[0.5, 0.17, 0.04]} radius={0.06} position={[1.32, 2.68, 1.3]}>
          <meshStandardMaterial color="#c9c1b0" roughness={0.4} metalness={0.2} />
        </RoundedBox>
        <group position={[0, 0, 0.1]}>
          {vents(2.38)}
          {vents(1.12)}
        </group>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[1.17 + i * 0.16, 1.68, 1.35]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.065, 0.07, 0.1, 20]} />
            <meshStandardMaterial color="#57514a" roughness={0.5} />
          </mesh>
        ))}
        <RoundedBox args={[0.42, 0.2, 0.08]} radius={0.06} position={[1.32, 0.32, 1.33]}>
          <meshStandardMaterial color={ORANGE} roughness={0.35} emissive={ORANGE} emissiveIntensity={0.15} />
        </RoundedBox>
      </group>
      <pointLight position={[-0.33, 2.2, 2.4]} color={PHOS} intensity={phase === "idle" ? 1.2 : 2.4} distance={4} decay={2} />
    </group>
  );
}

// ---------- Écran CRT (texture canvas) ----------

function CrtScreen({
  counts,
  hover,
  inserted,
  phase,
  progress,
  fonts,
}: {
  counts: Counts;
  hover: DiskId | null;
  inserted: DiskId | null;
  phase: string;
  progress: React.RefObject<number>;
  fonts: boolean;
}) {
  const W = 1024;
  const H = 768;
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { canvas, texture };
  }, []);

  // Plan légèrement bombé
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(2.18, 1.76, 32, 24);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 1.09;
      const y = p.getY(i) / 0.88;
      p.setZ(i, 0.07 * (1 - x * x * 0.6) * (1 - y * y * 0.6));
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const acc = useRef(0);
  useFrame(({ clock }, dt) => {
    acc.current += dt;
    if (acc.current < 1 / 20) return;
    acc.current = 0;
    drawScreen(canvas.getContext("2d")!, W, H, {
      counts,
      hover,
      inserted,
      phase,
      progress: progress.current ?? 0,
      t: clock.elapsedTime,
      fonts,
    });
    texture.needsUpdate = true;
  });

  return (
    <mesh geometry={geometry} position={[-0.33, 1.48, 1.32]}>
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function drawScreen(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  s: { counts: Counts; hover: DiskId | null; inserted: DiskId | null; phase: string; progress: number; t: number; fonts: boolean },
) {
  const term = s.fonts ? '"VT323", monospace' : "monospace";
  const pix = s.fonts ? '"Silkscreen", monospace' : "monospace";
  // fond phosphore éteint
  const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.75);
  bg.addColorStop(0, "#13261a");
  bg.addColorStop(1, "#040805");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = PHOS;
  ctx.shadowBlur = 14;
  ctx.fillStyle = PHOS;
  ctx.textBaseline = "top";
  const X = 70;

  const blink = Math.floor(s.t * 1.8) % 2 === 0;
  const flick = 0.92 + Math.sin(s.t * 60) * 0.03;
  ctx.globalAlpha = flick;

  if (s.phase === "idle" || !s.inserted) {
    ctx.font = `bold 72px ${pix}`;
    ctx.fillText("DESIGN-TOOLS", X, 52);
    ctx.font = `34px ${term}`;
    ctx.fillStyle = "#3fae5f";
    ctx.fillText("CONTINUOUS DISCOVERY OS · v1.0", X, 138);
    ctx.fillRect(X, 186, W - X * 2, 3);
    ctx.fillStyle = PHOS;
    ctx.font = `42px ${term}`;
    ctx.fillText("A:\\> DIR", X, 204);
    DISKS.forEach((d, i) => {
      const y = 254 + i * 48;
      const n = s.counts[d.id];
      const row = ` ${i + 1}  ${pad(d.skill, 10)} ${pad(d.titre.toUpperCase(), 25)} ${String(n).padStart(3, "0")}`;
      if (s.hover === d.id) {
        ctx.fillRect(X - 6, y - 4, W - X * 2 + 12, 42);
        ctx.fillStyle = "#06100a";
        ctx.shadowBlur = 0;
        ctx.fillText(row, X, y);
        ctx.fillStyle = PHOS;
        ctx.shadowBlur = 14;
      } else ctx.fillText(row, X, y);
    });
    const hovered = DISKS.find((d) => d.id === s.hover);
    const y0 = 254 + DISKS.length * 48 + 22;
    ctx.strokeStyle = PHOS;
    ctx.lineWidth = 3;
    ctx.strokeRect(X, y0, W - X * 2, 92);
    ctx.font = `36px ${term}`;
    if (hovered) {
      wrap(ctx, hovered.desc, X + 22, y0 + 14, W - X * 2 - 44, 34);
    } else {
      ctx.fillText(`INSÉREZ UNE DISQUETTE${blink ? " █" : ""}`, X + 22, y0 + 30);
    }
  } else {
    const d = DISKS.find((x) => x.id === s.inserted)!;
    ctx.font = `36px ${term}`;
    ctx.fillText(`A:\\> RUN ${d.skill}.EXE`, X, 120);
    ctx.fillText(`LECTURE DU DISQUE « ${d.titre.toUpperCase()} »…`, X, 172);
    const p = s.phase === "fly" ? 0 : s.progress;
    const bw = W - X * 2;
    ctx.strokeStyle = PHOS;
    ctx.lineWidth = 3;
    ctx.strokeRect(X, 250, bw, 54);
    const cells = 24;
    for (let i = 0; i < Math.floor(p * cells); i++) ctx.fillRect(X + 8 + (i * (bw - 16)) / cells, 258, (bw - 16) / cells - 6, 38);
    ctx.fillText(`${Math.round(p * 100)}%`, X, 324);
    ctx.font = `bold 52px ${pix}`;
    if (p >= 1 || s.phase === "done") ctx.fillText(`OK${blink ? "█" : ""}`, X, 420);
  }
  ctx.restore();

  // scanlines
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
  // bande de balayage
  const band = ((s.t * 120) % (H + 200)) - 100;
  const g = ctx.createLinearGradient(0, band - 60, 0, band + 60);
  g.addColorStop(0, "rgba(108,240,138,0)");
  g.addColorStop(0.5, "rgba(108,240,138,0.05)");
  g.addColorStop(1, "rgba(108,240,138,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, band - 60, W, 120);
  // vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.7);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.75)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

const pad = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s.padEnd(n, " "));

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number) {
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w && line) {
      ctx.fillText(line, x, y);
      y += lh;
      line = word;
    } else line = test;
  }
  ctx.fillText(line, x, y);
}

// ---------- Clavier ----------

function Keyboard() {
  const keys = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; c: string }[] = [];
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const n = 13 - (r === 3 ? 1 : 0);
      for (let c = 0; c < n; c++) {
        out.push({ p: [-1.5 + c * 0.22 + r * 0.06, 0, -0.32 + r * 0.2], s: [0.18, 0.08, 0.16], c: KEY });
      }
    }
    out.push({ p: [-0.15, 0, 0.48], s: [1.3, 0.08, 0.16], c: KEY }); // espace
    out.push({ p: [1.42, 0, -0.32], s: [0.22, 0.09, 0.16], c: ORANGE }); // touche orange
    return out;
  }, []);
  return (
    <group position={[PC_X, 0, 2.45]} rotation={[0.05, 0, 0]}>
      <RoundedBox args={[3.6, 0.18, 1.3]} radius={0.05} position={[0, 0.09, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#ece6da" roughness={0.7} />
      </RoundedBox>
      <mesh position={[0, 0.185, 0.02]}>
        <boxGeometry args={[3.36, 0.01, 1.16]} />
        <meshStandardMaterial color="#cfc6b3" roughness={0.9} />
      </mesh>
      {keys.map((k, i) => (
        <RoundedBox key={i} args={k.s} radius={0.025} smoothness={2} position={[k.p[0], 0.23, k.p[2]]} castShadow>
          <meshStandardMaterial color={k.c} roughness={0.55} />
        </RoundedBox>
      ))}
    </group>
  );
}

// ---------- Boîte à disquettes ----------

const BOX = new THREE.Vector3(2.75, 0, 0.9);

function DiskBox() {
  const mat = <meshStandardMaterial color="#3b3631" roughness={0.45} transparent opacity={0.92} />;
  return (
    <group position={BOX.toArray()}>
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.25, 0.08, 2.2]} />
        {mat}
      </mesh>
      <mesh position={[0, 0.2, 1.08]} castShadow>
        <boxGeometry args={[1.25, 0.4, 0.05]} />
        {mat}
      </mesh>
      <mesh position={[0, 0.45, -1.08]} castShadow>
        <boxGeometry args={[1.25, 0.9, 0.05]} />
        {mat}
      </mesh>
      {[-0.6, 0.6].map((x) => (
        <mesh key={x} position={[x, 0.3, 0]} castShadow>
          <boxGeometry args={[0.05, 0.6, 2.2]} />
          {mat}
        </mesh>
      ))}
    </group>
  );
}

// ---------- Disquette ----------

const DISK_W = 0.9;
const DISK_H = 0.94;
const DISK_T = 0.05;

function restPose(i: number) {
  // rangées de l'avant vers l'arrière, chacune plus haute pour laisser voir l'étiquette
  const pos = new THREE.Vector3(BOX.x, 0.55 + i * 0.16, BOX.z + 0.85 - i * 0.33);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.32, 0, 0));
  return { pos, q };
}

function FloppyDisk({
  disk,
  index,
  count,
  fonts,
  hovered,
  state,
  onHover,
  onInsert,
}: {
  disk: Disk;
  index: number;
  count: number;
  fonts: boolean;
  hovered: boolean;
  state: "idle" | "idle-locked" | "inserting";
  onHover: (id: DiskId | null) => void;
  onInsert: (id: DiskId) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const rest = useMemo(() => restPose(index), [index]);
  const t0 = useRef(-1);
  const flyFrom = useRef<{ pos: THREE.Vector3; q: THREE.Quaternion } | null>(null);
  const tmpQ = useMemo(() => new THREE.Quaternion(), []);
  const tmpV = useMemo(() => new THREE.Vector3(), []);

  const label = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 360;
    drawLabel(c.getContext("2d")!, disk, count, fonts);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [disk, count, fonts]);

  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    if (state === "inserting") {
      if (t0.current < 0) {
        t0.current = clock.elapsedTime;
        flyFrom.current = { pos: g.position.clone(), q: g.quaternion.clone() };
      }
      const t = clock.elapsedTime - t0.current;
      const from = flyFrom.current!;
      const front = tmpV.set(SLOT.x, SLOT.y, SLOT.z + 0.95);
      if (t <= T_FLY) {
        const k = ease(clamp01(t / T_FLY));
        g.position.lerpVectors(from.pos, front, k);
        g.position.y += Math.sin(k * Math.PI) * 0.9;
        g.quaternion.slerpQuaternions(from.q, INSERT_Q, k);
      } else {
        const k = ease(clamp01((t - T_FLY) / T_SLIDE));
        g.quaternion.copy(INSERT_Q);
        g.position.set(SLOT.x, SLOT.y, SLOT.z + 0.95 - k * 1.3);
      }
      return;
    }
    t0.current = -1;
    const lift = hovered ? 0.5 : 0;
    const k = 1 - Math.pow(0.0005, dt);
    tmpV.copy(rest.pos);
    tmpV.y += lift;
    tmpV.z += hovered ? 0.12 : 0;
    g.position.lerp(tmpV, k);
    tmpQ.copy(rest.q);
    g.quaternion.slerp(tmpQ, k);
  });

  const interactive = state === "idle";
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!interactive) return;
    onHover(disk.id);
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    onHover(null);
    document.body.style.cursor = "";
  };

  return (
    <group
      ref={ref}
      position={rest.pos.toArray()}
      quaternion={rest.q}
      onPointerOver={over}
      onPointerOut={out}
      onClick={(e) => {
        e.stopPropagation();
        if (!interactive) return;
        document.body.style.cursor = "";
        onInsert(disk.id);
      }}
    >
      {/* coque */}
      <RoundedBox args={[DISK_W, DISK_H, DISK_T]} radius={0.018} smoothness={2} castShadow>
        <meshStandardMaterial color={disk.color} roughness={0.5} />
      </RoundedBox>
      {/* étiquette (haut) */}
      <mesh position={[0, 0.17, DISK_T / 2 + 0.002]}>
        <planeGeometry args={[0.74, 0.52]} />
        <meshStandardMaterial map={label} roughness={0.9} />
      </mesh>
      {/* volet métallique (bas) */}
      <mesh position={[0.04, -0.33, 0]}>
        <boxGeometry args={[0.46, 0.28, DISK_T + 0.008]} />
        <meshStandardMaterial color="#babdc1" metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh position={[0.12, -0.31, DISK_T / 2 + 0.006]}>
        <boxGeometry args={[0.1, 0.17, 0.004]} />
        <meshStandardMaterial color="#1b1a19" roughness={0.8} />
      </mesh>
      {/* encoche de protection */}
      <mesh position={[-0.37, -0.4, DISK_T / 2 + 0.002]}>
        <boxGeometry args={[0.07, 0.07, 0.004]} />
        <meshStandardMaterial color="#111" />
      </mesh>
    </group>
  );
}

function drawLabel(ctx: CanvasRenderingContext2D, d: Disk, n: number, fonts: boolean) {
  const W = 512;
  const H = 360;
  const term = fonts ? '"VT323", monospace' : "monospace";
  const pix = fonts ? '"Silkscreen", monospace' : "monospace";
  ctx.fillStyle = "#f3eee3";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = d.ink;
  ctx.fillRect(0, 0, W, 92);
  ctx.fillStyle = "#fbf7ee";
  ctx.font = `bold 62px ${pix}`;
  ctx.textBaseline = "middle";
  ctx.fillText(d.skill, 24, 50);
  // lignes
  ctx.strokeStyle = "rgba(60,80,140,0.25)";
  ctx.lineWidth = 2;
  for (let y = 150; y < H; y += 46) {
    ctx.beginPath();
    ctx.moveTo(18, y + 22);
    ctx.lineTo(W - 18, y + 22);
    ctx.stroke();
  }
  ctx.fillStyle = "#2b2622";
  ctx.font = `52px ${term}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(d.titre, 24, 162);
  ctx.font = `44px ${term}`;
  ctx.fillStyle = "#5d554a";
  const unit = n > 1 ? d.unit[1] : d.unit[0];
  ctx.fillText(`${String(n).padStart(2, "0")} ${unit}`, 24, 214);
  ctx.font = `30px ${pix}`;
  ctx.fillStyle = d.ink;
  ctx.fillText("1.44 MB", W - 170, H - 26);
}
