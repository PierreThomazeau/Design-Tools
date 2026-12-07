"use client";
// Scène 3D faux rétro : un ordinateur tout-en-un noir mat et des disquettes en plastique fumé.
// Tout est modélisé en primitives (aucun modèle ni texture externe) et l'éclairage studio
// est généré localement (Lightformer), sans HDR téléchargé.
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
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

const BODY = "#151518";
const SANS = '"Inter Tight", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

// ---------- Repères (monde) ----------
const PC_X = -1.1;
const SLOT = new THREE.Vector3(PC_X + 0.45, 0.62, 1.37);
const SCREEN_CENTER = new THREE.Vector3(PC_X, 2.05, 1.36);
const CAM_REST = new THREE.Vector3(-0.5, 2.9, 16.5);
const LOOK_REST = new THREE.Vector3(-0.2, 1.75, 0.4);
// étiquette vers le haut, volet (haut de la disquette) entré en premier dans la fente
const INSERT_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));

// (?lent=5 dans l'URL ralentit l'animation, pratique pour la régler)
const SLOW = typeof window !== "undefined" ? Number(new URLSearchParams(window.location.search).get("lent")) || 1 : 1;
const T_FLY = 0.8 * SLOW;
const T_SLIDE = 0.4 * SLOW;
const T_LOAD = 1.0 * SLOW;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([
      document.fonts.load(`600 40px ${SANS}`),
      document.fonts.load(`700 40px ${SANS}`),
      document.fonts.load(`500 40px ${SANS}`),
      document.fonts.load(`400 20px ${MONO}`),
    ])
      .catch(() => null)
      .finally(() => setReady(true));
  }, []);
  return ready;
}

// =====================================================================

export default function Scene(props: Props) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: CAM_REST.toArray(), fov: 28, near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onPointerMissed={() => props.onHover(null)}
    >
      <Studio />
      <World {...props} />
      <ContactShadows position={[0, 0, 0]} opacity={0.8} scale={20} blur={2.6} far={5} resolution={1024} color="#000000" />
    </Canvas>
  );
}

function Studio() {
  return (
    <>
      <ambientLight intensity={0.15} />
      <spotLight position={[2, 9, 7]} angle={0.5} penumbra={1} intensity={60} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} />
      <pointLight position={[-5, 3, -3]} intensity={18} color="#7c63ff" distance={14} />
      <pointLight position={[6, 2, -2]} intensity={10} color="#ff8a5c" distance={12} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 6, 4]} scale={[10, 3, 1]} rotation={[Math.PI / 2.6, 0, 0]} />
        <Lightformer form="rect" intensity={1.4} position={[-7, 2, 2]} scale={[2, 6, 1]} rotation={[0, Math.PI / 2, 0]} color="#c9c2ff" />
        <Lightformer form="rect" intensity={1.2} position={[7, 2, 1]} scale={[2, 6, 1]} rotation={[0, -Math.PI / 2, 0]} color="#ffd8c2" />
        <Lightformer form="ring" intensity={0.8} position={[0, 2, -6]} scale={4} />
      </Environment>
    </>
  );
}

function World({ counts, hover, inserted, onHover, onInsert, onLoaded }: Props) {
  const fonts = useFontsReady();
  const t0 = useRef(-1);
  const [phase, setPhase] = useState<"idle" | "fly" | "load" | "done">("idle");
  const progress = useRef(0);

  useEffect(() => {
    if (inserted) {
      t0.current = -1;
      setPhase("fly");
    }
  }, [inserted]);

  useFrame(({ clock }) => {
    if (!inserted || phase === "done") return;
    if (t0.current < 0) t0.current = clock.elapsedTime;
    const t = clock.elapsedTime - t0.current;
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
      {DISKS.map((d, i) => (
        <FloppyDisk
          key={d.id}
          disk={d}
          index={i}
          count={counts[d.id]}
          fonts={fonts}
          hovered={hover === d.id}
          state={inserted === d.id ? "inserting" : inserted ? "locked" : "idle"}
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
      tmp.set(SCREEN_CENTER.x, SCREEN_CENTER.y, SCREEN_CENTER.z + 3.4);
      camera.position.lerp(tmp, k * 0.9);
      look.current.lerp(SCREEN_CENTER, k);
    } else {
      // écran étroit (mobile) : on recule pour garder ordinateur + disquettes dans le cadre
      const aspect = size.width / size.height;
      const zoom = Math.min(2.2, Math.max(1, 1.45 / aspect));
      tmp.subVectors(CAM_REST, LOOK_REST).multiplyScalar(zoom).add(LOOK_REST);
      tmp.x += pointer.x * 0.9;
      tmp.y += pointer.y * 0.45;
      camera.position.lerp(tmp, k * 0.5);
      look.current.lerp(LOOK_REST, k);
    }
    camera.lookAt(look.current);
  });
  return null;
}

// ---------- Ordinateur ----------

function Computer({ counts, hover, inserted, phase, progress, fonts }: { counts: Counts; hover: DiskId | null; inserted: DiskId | null; phase: string; progress: React.RefObject<number>; fonts: boolean }) {
  const slotGlow = useRef<THREE.MeshStandardMaterial>(null);
  const accent = useRef<THREE.MeshStandardMaterial>(null);
  const active = DISKS.find((d) => d.id === (inserted ?? hover));
  const color = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }) => {
    color.set(active ? active.color : "#7c63ff");
    if (slotGlow.current) {
      slotGlow.current.emissive.lerp(color, 0.15);
      slotGlow.current.emissiveIntensity = phase === "load" ? 2 + Math.sin(clock.elapsedTime * 24) * 1.5 : active ? 2.4 : 0.9 + Math.sin(clock.elapsedTime * 1.6) * 0.3;
    }
    if (accent.current) accent.current.emissive.lerp(color, 0.1);
  });

  const body = <meshPhysicalMaterial color={BODY} roughness={0.42} metalness={0.1} clearcoat={0.5} clearcoatRoughness={0.35} />;

  return (
    <group position={[PC_X, 0, 0]}>
      {/* socle */}
      <RoundedBox args={[2.5, 0.14, 2.2]} radius={0.05} position={[0, 0.07, -0.1]} receiveShadow castShadow>
        <meshStandardMaterial color="#0c0c0e" roughness={0.6} />
      </RoundedBox>
      {/* liseré néon au pied */}
      <mesh position={[0, 0.145, 1.0]}>
        <boxGeometry args={[2.2, 0.012, 0.01]} />
        <meshStandardMaterial ref={accent} color="#000" emissive="#7c63ff" emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
      {/* corps tout-en-un */}
      <RoundedBox args={[3.0, 3.35, 2.7]} radius={0.24} smoothness={6} position={[0, 1.83, 0]} castShadow receiveShadow>
        {body}
      </RoundedBox>
      {/* dos bombé du tube */}
      <RoundedBox args={[2.4, 2.4, 1.4]} radius={0.45} smoothness={6} position={[0, 2.1, -1.5]} castShadow>
        {body}
      </RoundedBox>
      {/* creux de l'écran */}
      <RoundedBox args={[2.52, 1.98, 0.08]} radius={0.16} smoothness={6} position={[0, 2.05, 1.32]}>
        <meshStandardMaterial color="#09090a" roughness={0.5} />
      </RoundedBox>
      <CrtScreen counts={counts} hover={hover} inserted={inserted} phase={phase} progress={progress} fonts={fonts} />
      {/* fente du lecteur + lumière */}
      <RoundedBox args={[1.25, 0.11, 0.04]} radius={0.03} position={[0.45, 0.62, 1.35]}>
        <meshStandardMaterial color="#050505" roughness={1} />
      </RoundedBox>
      <mesh position={[0.45, 0.56, 1.372]}>
        <boxGeometry args={[1.1, 0.012, 0.01]} />
        <meshStandardMaterial ref={slotGlow} color="#000" emissive="#7c63ff" emissiveIntensity={1} toneMapped={false} />
      </mesh>
      {/* ouïes gauche */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <RoundedBox key={i} args={[0.06, 0.34, 0.03]} radius={0.02} position={[-1.15 + i * 0.12, 0.64, 1.35]}>
          <meshStandardMaterial color="#0a0a0b" roughness={0.8} />
        </RoundedBox>
      ))}
      {/* bouton d'alimentation */}
      <mesh position={[1.22, 0.62, 1.36]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.04, 24]} />
        <meshStandardMaterial color="#d9dadf" metalness={1} roughness={0.25} />
      </mesh>
      <pointLight position={[0, 2.05, 2.6]} color={active ? active.color : "#7c63ff"} intensity={phase === "idle" ? 3 : 7} distance={5} decay={2} />
    </group>
  );
}

// ---------- Écran (texture canvas) ----------

function CrtScreen({ counts, hover, inserted, phase, progress, fonts }: { counts: Counts; hover: DiskId | null; inserted: DiskId | null; phase: string; progress: React.RefObject<number>; fonts: boolean }) {
  const W = 1024;
  const H = 768;
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { canvas, texture };
  }, []);

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(2.3, 1.76, 32, 24);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 1.15;
      const y = p.getY(i) / 0.88;
      p.setZ(i, 0.06 * (1 - x * x * 0.6) * (1 - y * y * 0.6));
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const acc = useRef(0);
  const blob = useRef({ c1: new THREE.Color("#7c63ff"), c2: new THREE.Color("#1b1640"), t1: new THREE.Color(), t2: new THREE.Color() });
  useFrame(({ clock }, dt) => {
    acc.current += dt;
    if (acc.current < 1 / 30) return;
    acc.current = 0;
    const d = DISKS.find((x) => x.id === (inserted ?? hover)) ?? null;
    const b = blob.current;
    b.c1.lerp(b.t1.set(d ? d.color : "#7c63ff"), 0.18);
    b.c2.lerp(b.t2.set(d ? d.ink : "#1b1640"), 0.18);
    drawScreen(canvas.getContext("2d")!, W, H, { counts, disk: d, phase, inserted: !!inserted, progress: progress.current ?? 0, t: clock.elapsedTime, fonts, c1: b.c1, c2: b.c2 });
    texture.needsUpdate = true;
  });

  return (
    <mesh geometry={geometry} position={[0, 2.05, 1.34]}>
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function drawScreen(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  s: { counts: Counts; disk: Disk | null; phase: string; inserted: boolean; progress: number; t: number; fonts: boolean; c1: THREE.Color; c2: THREE.Color },
) {
  const sans = s.fonts ? SANS : "sans-serif";
  const mono = s.fonts ? MONO : "monospace";
  ctx.fillStyle = "#08080a";
  ctx.fillRect(0, 0, W, H);
  // halo flou (dégradé de la disquette survolée)
  const bx = W * 0.62 + Math.sin(s.t * 0.4) * 30;
  const by = H * 0.52 + Math.cos(s.t * 0.3) * 20;
  const g = ctx.createRadialGradient(bx, by, 10, bx, by, 440);
  g.addColorStop(0, `#${s.c1.getHexString()}`);
  g.addColorStop(0.55, `#${s.c2.getHexString()}aa`);
  g.addColorStop(1, "rgba(8,8,10,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // trame de points
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  for (let y = 12; y < H; y += 24) for (let x = 12; x < W; x += 24) ctx.fillRect(x, y, 2, 2);

  const X = 80;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 30px ${sans}`;
  ctx.fillText("Design-Tools", X, 90);
  ctx.font = `400 22px ${mono}`;
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  const idx = s.disk ? DISKS.indexOf(s.disk) + 1 : 0;
  const right = `{${String(idx).padStart(2, "0")}}`;
  ctx.fillText(right, W - X - ctx.measureText(right).width, 90);

  let title = "Insérez";
  let soft = "une disquette";
  let big = String(DISKS.length).padStart(2, "0");
  let unit = "disques";
  let ratio = (Math.sin(s.t * 0.8) + 1) / 2;
  let foot = "Recherche · Synthèse · UX · Stratégie · UI";
  if (s.inserted && s.disk) {
    title = "Lecture";
    soft = s.disk.titre;
    const p = s.phase === "fly" ? 0 : s.progress;
    big = String(Math.round(p * 100));
    unit = "%";
    ratio = p;
    foot = p >= 1 ? "Prêt" : "Chargement du disque…";
  } else if (s.disk) {
    const n = s.counts[s.disk.id];
    title = s.disk.court;
    soft = s.disk.titre === s.disk.court ? s.disk.skill.toLowerCase() : s.disk.titre;
    big = String(n).padStart(2, "0");
    unit = n > 1 ? s.disk.unit[1] : s.disk.unit[0];
    ratio = Math.min(1, n / 12);
    foot = s.disk.desc;
  }
  ctx.fillStyle = "#fff";
  ctx.font = `700 64px ${sans}`;
  ctx.fillText(title, X, 200);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = `600 40px ${sans}`;
  ctx.fillText(soft.length > 30 ? soft.slice(0, 29) + "…" : soft, X, 250);

  ctx.fillStyle = "#fff";
  ctx.font = `500 210px ${sans}`;
  const bw = ctx.measureText(big).width;
  const bxPos = (W - bw) / 2 - 40;
  ctx.fillText(big, bxPos, 500);
  ctx.font = `500 34px ${sans}`;
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText(unit, bxPos + bw + 14, 400);

  // graduations
  const x0 = X;
  const x1 = W - X;
  const yT = 590;
  for (let i = 0; i <= 60; i++) {
    const x = x0 + ((x1 - x0) * i) / 60;
    const major = i % 10 === 0;
    ctx.fillStyle = major ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.4)";
    ctx.fillRect(x, yT - (major ? 26 : 14), 2, major ? 26 : 14);
  }
  const mx = x0 + (x1 - x0) * ratio;
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "#fff";
  ctx.shadowBlur = 16;
  ctx.fillRect(mx - 2, yT - 44, 4, 52);
  ctx.beginPath();
  ctx.moveTo(mx - 12, yT + 22);
  ctx.lineTo(mx + 12, yT + 22);
  ctx.lineTo(mx, yT + 6);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.font = `500 26px ${sans}`;
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText(foot.length > 58 ? foot.slice(0, 57) + "…" : foot, X, 690);

  // clin d'œil rétro : lignes de balayage légères + vignette
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.72);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.7)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

// ---------- Clavier ----------

function Keyboard() {
  const keys = useMemo(() => {
    const out: { p: [number, number]; w: number; accent?: boolean }[] = [];
    for (let r = 0; r < 4; r++) {
      const n = 13 - (r === 3 ? 1 : 0);
      for (let c = 0; c < n; c++) out.push({ p: [-1.38 + c * 0.215 + r * 0.05, -0.34 + r * 0.2], w: 0.17 });
    }
    out.push({ p: [-0.1, 0.46], w: 1.3 });
    out.push({ p: [1.36, -0.34], w: 0.2, accent: true });
    return out;
  }, []);
  return (
    <group position={[PC_X, 0, 2.55]} rotation={[0.05, 0, 0]}>
      <RoundedBox args={[3.4, 0.14, 1.25]} radius={0.06} position={[0, 0.07, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color={BODY} roughness={0.45} clearcoat={0.4} />
      </RoundedBox>
      {keys.map((k, i) => (
        <RoundedBox key={i} args={[k.w, 0.07, 0.16]} radius={0.025} smoothness={2} position={[k.p[0], 0.17, k.p[1]]} castShadow>
          {k.accent ? <meshStandardMaterial color="#d4e04a" emissive="#d4e04a" emissiveIntensity={0.6} roughness={0.4} /> : <meshStandardMaterial color="#202024" roughness={0.6} />}
        </RoundedBox>
      ))}
    </group>
  );
}

// ---------- Disquette ----------

const DISK_W = 0.9;
const DISK_H = 0.94;
const DISK_T = 0.045;

function restPose(i: number) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const pos = new THREE.Vector3(1.6 + col * 1.15, 3.05 - row * 1.18, 1.5 + col * 0.15);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, -0.32, col ? 0.05 : -0.04));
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
  state: "idle" | "locked" | "inserting";
  onHover: (id: DiskId | null) => void;
  onInsert: (id: DiskId) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const rest = useMemo(() => restPose(index), [index]);
  const t0 = useRef(-1);
  const from = useRef<{ pos: THREE.Vector3; q: THREE.Quaternion } | null>(null);
  const tmpQ = useMemo(() => new THREE.Quaternion(), []);
  const tmpV = useMemo(() => new THREE.Vector3(), []);
  const tmpS = useMemo(() => new THREE.Vector3(), []);
  const hoverQ = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.12, 0)), []);

  const label = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 440;
    drawLabel(c.getContext("2d")!, disk, index, count, fonts);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [disk, index, count, fonts]);

  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    if (state === "inserting") {
      if (t0.current < 0) {
        t0.current = clock.elapsedTime;
        from.current = { pos: g.position.clone(), q: g.quaternion.clone() };
      }
      const t = clock.elapsedTime - t0.current;
      const f = from.current!;
      g.scale.setScalar(1);
      if (t <= T_FLY) {
        const k = ease(clamp01(t / T_FLY));
        tmpV.set(SLOT.x, SLOT.y, SLOT.z + 1.0);
        g.position.lerpVectors(f.pos, tmpV, k);
        g.position.y += Math.sin(k * Math.PI) * 0.8;
        g.quaternion.slerpQuaternions(f.q, INSERT_Q, k);
      } else {
        const k = ease(clamp01((t - T_FLY) / T_SLIDE));
        g.quaternion.copy(INSERT_Q);
        g.position.set(SLOT.x, SLOT.y, SLOT.z + 1.0 - k * 1.38);
      }
      return;
    }
    t0.current = -1;
    const k = 1 - Math.pow(0.0008, dt);
    tmpV.copy(rest.pos);
    tmpV.y += Math.sin(clock.elapsedTime * 0.9 + index * 1.3) * 0.05;
    if (hovered) {
      tmpV.z += 0.6;
      tmpV.y += 0.08;
    }
    g.position.lerp(tmpV, k);
    tmpQ.copy(hovered ? hoverQ : rest.q);
    g.quaternion.slerp(tmpQ, k);
    const sc = hovered ? 1.08 : 1;
    g.scale.lerp(tmpS.set(sc, sc, sc), k);
  });

  const interactive = state === "idle";
  return (
    <group
      ref={ref}
      position={rest.pos.toArray()}
      quaternion={rest.q}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        if (!interactive) return;
        onHover(disk.id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "";
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!interactive) return;
        document.body.style.cursor = "";
        onInsert(disk.id);
      }}
    >
      {/* coque en plastique fumé translucide */}
      <RoundedBox args={[DISK_W, DISK_H, DISK_T]} radius={0.02} smoothness={3} castShadow>
        <meshPhysicalMaterial color="#2a2a32" roughness={0.28} metalness={0} transmission={0.55} thickness={0.25} ior={1.45} clearcoat={1} clearcoatRoughness={0.15} />
      </RoundedBox>
      {/* disque magnétique à l'intérieur */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.006, 48]} />
        <meshStandardMaterial color="#0c0c0f" roughness={0.3} metalness={0.6} />
      </mesh>
      {/* volet métal brossé (en haut) */}
      <mesh position={[0.06, 0.31, 0]}>
        <boxGeometry args={[0.44, 0.3, DISK_T + 0.01]} />
        <meshStandardMaterial color="#8d9097" metalness={1} roughness={0.38} />
      </mesh>
      <mesh position={[0.14, 0.33, DISK_T / 2 + 0.007]}>
        <boxGeometry args={[0.11, 0.2, 0.004]} />
        <meshStandardMaterial color="#060607" roughness={0.6} />
      </mesh>
      {/* étiquette noire (en bas) */}
      <mesh position={[0, -0.16, DISK_T / 2 + 0.003]}>
        <planeGeometry args={[0.76, 0.52]} />
        <meshStandardMaterial map={label} roughness={0.55} />
      </mesh>
      {/* accent néon : onglet de protection */}
      <mesh position={[-0.38, 0.38, DISK_T / 2 + 0.004]}>
        <boxGeometry args={[0.05, 0.08, 0.006]} />
        <meshStandardMaterial color="#000" emissive={disk.color} emissiveIntensity={hovered ? 4 : 2} toneMapped={false} />
      </mesh>
      {/* tranche lumineuse */}
      <mesh position={[DISK_W / 2 + 0.001, -0.1, 0]}>
        <boxGeometry args={[0.004, 0.5, 0.02]} />
        <meshStandardMaterial color="#000" emissive={disk.color} emissiveIntensity={hovered ? 3 : 1.2} toneMapped={false} />
      </mesh>
    </group>
  );
}

function drawLabel(ctx: CanvasRenderingContext2D, d: Disk, i: number, n: number, fonts: boolean) {
  const W = 640;
  const H = 440;
  const sans = fonts ? SANS : "sans-serif";
  const mono = fonts ? MONO : "monospace";
  ctx.fillStyle = "#0e0e11";
  ctx.fillRect(0, 0, W, H);
  // motif propre au projet : cadran gradué lumineux, aux couleurs du skill
  const cx = W - 150;
  const cy = H - 120;
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 210);
  glow.addColorStop(0, d.color);
  glow.addColorStop(0.5, `${d.ink}aa`);
  glow.addColorStop(1, "rgba(14,14,17,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(cx, cy);
  for (let k = 0; k < 60; k++) {
    ctx.rotate((Math.PI * 2) / 60);
    ctx.fillStyle = k % 5 === 0 ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.45)";
    ctx.fillRect(0, -98, 3, k % 5 === 0 ? 18 : 10);
  }
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.font = `500 64px ${sans}`;
  const ns = String(n).padStart(2, "0");
  ctx.fillText(ns, cx - ctx.measureText(ns).width / 2, cy + 22);

  ctx.font = `700 70px ${sans}`;
  ctx.fillText(d.court, 34, 96);
  ctx.font = `400 26px ${mono}`;
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillText(`${d.skill.toLowerCase()} · {0${i + 1}}`, 36, 140);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(34, 168, W - 68, 2);
  for (let k = 0; k <= 24; k++) {
    ctx.fillStyle = k % 6 === 0 ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.3)";
    ctx.fillRect(36 + k * 12, H - 60 - (k % 6 === 0 ? 22 : 12), 2, k % 6 === 0 ? 22 : 12);
  }
  ctx.font = `400 22px ${mono}`;
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillText(n > 1 ? d.unit[1] : d.unit[0], 36, H - 26);
}
