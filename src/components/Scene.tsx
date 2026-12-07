"use client";
// Scène 3D faux rétro : un ordinateur tout-en-un noir mat et des disquettes en plastique fumé.
// Tout est modélisé en primitives (aucun modèle ni texture externe) et l'éclairage studio
// est généré localement (Lightformer), sans HDR téléchargé.
//
// Mouvement : tout passe par des ressorts (src/lib/spring.ts), jamais par des durées fixes.
// Une disquette se saisit et se lance ; lâchée avec de l'élan vers l'ordinateur, elle
// rejoint la fente en gardant sa vitesse. Chaque animation part de la pose affichée, donc
// on peut la rattraper en plein vol.
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox, Sparkles } from "@react-three/drei";
import { Bloom, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DISKS, type Disk, type DiskId } from "@/lib/disks";
import { BOUNCY, CALM, Spring, Spring3, clamp, project, type SpringCfg } from "@/lib/spring";
import type { Counts } from "./Home";

type Props = {
  counts: Counts;
  hover: DiskId | null;
  inserted: DiskId | null;
  ejected: DiskId | null;
  pressed: { n: number; at: number } | null;
  reduce: boolean;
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
const SLOT_FRONT = new THREE.Vector3(SLOT.x, SLOT.y, SLOT.z + 1.0);
const SCREEN_CENTER = new THREE.Vector3(PC_X, 2.05, 1.36);
const CAM_REST = new THREE.Vector3(-0.5, 2.9, 16.5);
const LOOK_REST = new THREE.Vector3(-0.2, 1.75, 0.4);
const CAM_SCREEN = new THREE.Vector3(SCREEN_CENTER.x, SCREEN_CENTER.y, SCREEN_CENTER.z + 3.2);
// étiquette vers le haut, volet (haut de la disquette) entré en premier dans la fente
const INSERT_ROT: [number, number, number] = [-Math.PI / 2, 0, 0];

// (?lent=5 dans l'URL ralentit tout, pratique pour régler les ressorts image par image)
const SLOW = typeof window !== "undefined" ? Number(new URLSearchParams(window.location.search).get("lent")) || 1 : 1;
const T_LOAD = 1.05;

const clamp01 = (t: number) => clamp(t, 0, 1);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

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
      gl={{ antialias: false, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onPointerMissed={() => props.onHover(null)}
    >
      <Studio />
      <World {...props} />
      <ContactShadows position={[0, 0, 0]} opacity={0.8} scale={20} blur={2.6} far={5} resolution={1024} color="#000000" />
      <Sparkles count={46} scale={[12, 6, 5]} position={[0, 2.6, 0]} size={2.2} speed={props.reduce ? 0 : 0.25} opacity={0.35} color="#c9c2ff" noise={0.6} />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.04} intensity={0.9} radius={0.72} />
        <Noise opacity={0.035} />
        <Vignette eskil={false} offset={0.22} darkness={0.55} />
      </EffectComposer>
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

type Phase = "idle" | "fly" | "load" | "done";

function World({ counts, hover, inserted, ejected, pressed, reduce, onHover, onInsert, onLoaded }: Props) {
  const fonts = useFontsReady();
  const [phase, setPhase] = useState<Phase>("idle");
  const loadAt = useRef(-1);
  const progress = useRef(0);
  const thunk = useRef(0); // nombre de « clacs » à jouer par l'ordinateur
  const [dragging, setDragging] = useState<DiskId | null>(null);

  useEffect(() => {
    if (inserted) setPhase("fly");
  }, [inserted]);

  useFrame(({ clock }) => {
    if (phase !== "load" || !inserted) return;
    if (loadAt.current < 0) loadAt.current = clock.elapsedTime;
    progress.current = clamp01((clock.elapsedTime - loadAt.current) / (T_LOAD * SLOW));
    if (progress.current >= 1) {
      setPhase("done");
      onLoaded(inserted);
    }
  });

  const seated = () => {
    thunk.current += 1;
    loadAt.current = -1;
    setPhase("load");
  };

  return (
    <>
      <Rig phase={phase} ejected={!!ejected} reduce={reduce} />
      <Computer counts={counts} hover={dragging ?? hover} inserted={inserted} phase={phase} progress={progress} thunk={thunk} fonts={fonts} reduce={reduce} />
      <Keyboard pressed={pressed} />
      {DISKS.map((d, i) => (
        <FloppyDisk
          key={d.id}
          disk={d}
          index={i}
          count={counts[d.id]}
          fonts={fonts}
          hovered={hover === d.id || dragging === d.id}
          state={inserted === d.id ? "inserting" : inserted || (dragging && dragging !== d.id) ? "locked" : "idle"}
          ejecting={ejected === d.id}
          reduce={reduce}
          onHover={onHover}
          onInsert={onInsert}
          onDrag={setDragging}
          onSeated={seated}
        />
      ))}
    </>
  );
}

// ---------- Caméra : arrivée, parallaxe au pointeur, puis plongée dans l'écran ----------

function Rig({ phase, ejected, reduce }: { phase: Phase; ejected: boolean; reduce: boolean }) {
  const { camera, pointer, size } = useThree();
  const pos = useMemo(() => {
    // Au retour d'une page, on ressort de l'écran (même chemin qu'à l'aller).
    const start = reduce ? CAM_REST : ejected ? CAM_SCREEN : new THREE.Vector3(CAM_REST.x + 3.5, CAM_REST.y + 4.5, CAM_REST.z + 7);
    return new Spring3(start.x, start.y, start.z);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const look = useMemo(() => {
    const s = ejected && !reduce ? SCREEN_CENTER : LOOK_REST;
    return new Spring3(s.x, s.y, s.z);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDt) => {
    const dt = rawDt / SLOW;
    let cfg: SpringCfg = { response: 1.5, damping: 1 };
    if (phase === "load" || phase === "done") {
      pos.to(CAM_SCREEN.x, CAM_SCREEN.y, CAM_SCREEN.z);
      look.to(SCREEN_CENTER.x, SCREEN_CENTER.y, SCREEN_CENTER.z);
      cfg = { response: 0.9, damping: 1 };
    } else {
      // écran étroit (mobile) : on recule pour garder ordinateur + disquettes dans le cadre
      const aspect = size.width / size.height;
      const zoom = Math.min(3, Math.max(1, 1.45 / aspect));
      // en portrait, on recentre sur l'ensemble ordinateur + disquettes
      const shift = clamp((1.2 - aspect) / 0.75, 0, 1) * 0.75;
      tmp.subVectors(CAM_REST, LOOK_REST).multiplyScalar(zoom).add(LOOK_REST);
      tmp.x += shift;
      if (!reduce) {
        tmp.x += pointer.x * 0.6;
        tmp.y += pointer.y * 0.4;
      }
      pos.to(tmp.x, tmp.y, tmp.z);
      look.to(LOOK_REST.x + shift, LOOK_REST.y, LOOK_REST.z);
    }
    pos.step(dt, cfg);
    look.step(dt, cfg);
    camera.position.set(pos.x.x, pos.y.x, pos.z.x);
    camera.lookAt(look.x.x, look.y.x, look.z.x);
  });
  return null;
}

// ---------- Ordinateur ----------

type ComputerProps = {
  counts: Counts;
  hover: DiskId | null;
  inserted: DiskId | null;
  phase: Phase;
  progress: React.RefObject<number>;
  thunk: React.RefObject<number>;
  fonts: boolean;
  reduce: boolean;
};

function Computer({ counts, hover, inserted, phase, progress, thunk, fonts, reduce }: ComputerProps) {
  const group = useRef<THREE.Group>(null);
  const slotGlow = useRef<THREE.MeshStandardMaterial>(null);
  const accent = useRef<THREE.MeshStandardMaterial>(null);
  const led = useRef<THREE.MeshStandardMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const active = DISKS.find((d) => d.id === (inserted ?? hover));
  const color = useMemo(() => new THREE.Color(), []);
  const bump = useMemo(() => new Spring(0), []);
  const seen = useRef(0);
  const flash = useRef(0);

  useFrame(({ clock }, rawDt) => {
    const dt = rawDt / SLOW;
    const t = clock.elapsedTime / SLOW;
    // « clac » à l'insertion : l'ordinateur encaisse le disque, puis se repose
    if (thunk.current !== seen.current) {
      seen.current = thunk.current;
      if (!reduce) bump.v = -0.9;
      flash.current = 1;
    }
    bump.step(dt, { response: 0.22, damping: 0.42 });
    flash.current = Math.max(0, flash.current - dt * 2.5);
    if (group.current) {
      group.current.position.y = bump.x * 0.08;
      group.current.rotation.x = bump.x * 0.012;
    }
    color.set(active ? active.color : "#7c63ff");
    if (slotGlow.current) {
      slotGlow.current.emissive.lerp(color, 0.15);
      slotGlow.current.emissiveIntensity =
        (phase === "load" ? 2.6 + Math.sin(t * 26) * 1.6 : active ? 2.6 : 0.9 + Math.sin(t * 1.6) * 0.3) + flash.current * 5;
    }
    if (led.current) {
      led.current.emissive.lerp(color, 0.2);
      led.current.emissiveIntensity = phase === "load" ? (Math.sin(t * 40) > 0 ? 6 : 0.6) : 2.2;
    }
    if (accent.current) accent.current.emissive.lerp(color, 0.1);
    if (light.current) {
      light.current.color.lerp(color, 0.1);
      light.current.intensity = THREE.MathUtils.lerp(light.current.intensity, (phase === "idle" ? (active ? 5 : 3) : 8) + flash.current * 6, 0.12);
    }
  });

  const body = <meshPhysicalMaterial color={BODY} roughness={0.42} metalness={0.1} clearcoat={0.5} clearcoatRoughness={0.35} />;

  return (
    <group ref={group} position={[PC_X, 0, 0]}>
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
      <CrtScreen counts={counts} hover={hover} inserted={inserted} phase={phase} progress={progress} fonts={fonts} reduce={reduce} />
      {/* vitre bombée : un reflet qui glisse sur le verre */}
      <ScreenGlass />
      {/* fente du lecteur + lumière */}
      <RoundedBox args={[1.25, 0.11, 0.04]} radius={0.03} position={[0.45, 0.62, 1.35]}>
        <meshStandardMaterial color="#050505" roughness={1} />
      </RoundedBox>
      <mesh position={[0.45, 0.56, 1.372]}>
        <boxGeometry args={[1.1, 0.012, 0.01]} />
        <meshStandardMaterial ref={slotGlow} color="#000" emissive="#7c63ff" emissiveIntensity={1} toneMapped={false} />
      </mesh>
      {/* voyant d'activité du lecteur */}
      <mesh position={[1.0, 0.72, 1.37]}>
        <boxGeometry args={[0.07, 0.025, 0.01]} />
        <meshStandardMaterial ref={led} color="#000" emissive="#7c63ff" emissiveIntensity={2} toneMapped={false} />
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
      <pointLight ref={light} position={[0, 2.05, 2.6]} color="#7c63ff" intensity={3} distance={5} decay={2} />
    </group>
  );
}

function ScreenGlass() {
  const geometry = useMemo(() => bulgedPlane(2.32, 1.78, 0.075), []);
  return (
    <mesh geometry={geometry} position={[0, 2.05, 1.345]}>
      <meshPhysicalMaterial transparent opacity={0.07} roughness={0.04} metalness={0} clearcoat={1} color="#ffffff" envMapIntensity={1.2} depthWrite={false} />
    </mesh>
  );
}

function bulgedPlane(w: number, h: number, depth: number) {
  const g = new THREE.PlaneGeometry(w, h, 32, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2);
    const y = p.getY(i) / (h / 2);
    p.setZ(i, depth * (1 - x * x * 0.6) * (1 - y * y * 0.6));
  }
  g.computeVertexNormals();
  return g;
}

// ---------- Écran (texture canvas) ----------

function CrtScreen({ counts, hover, inserted, phase, progress, fonts, reduce }: { counts: Counts; hover: DiskId | null; inserted: DiskId | null; phase: Phase; progress: React.RefObject<number>; fonts: boolean; reduce: boolean }) {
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
  const geometry = useMemo(() => bulgedPlane(2.3, 1.76, 0.06), []);

  const acc = useRef(0);
  const bootAt = useRef(-1);
  const blob = useRef({ c1: new THREE.Color("#7c63ff"), c2: new THREE.Color("#1b1640"), t1: new THREE.Color(), t2: new THREE.Color() });
  useFrame(({ clock }, dt) => {
    acc.current += dt;
    if (acc.current < 1 / 30) return;
    acc.current = 0;
    const t = clock.elapsedTime / SLOW;
    if (bootAt.current < 0) bootAt.current = t;
    const boot = reduce ? 1 : clamp01((t - bootAt.current - 0.35) / 1.0);
    const d = DISKS.find((x) => x.id === (inserted ?? hover)) ?? null;
    const b = blob.current;
    b.c1.lerp(b.t1.set(d ? d.color : "#7c63ff"), 0.18);
    b.c2.lerp(b.t2.set(d ? d.ink : "#1b1640"), 0.18);
    drawScreen(canvas.getContext("2d")!, W, H, { counts, disk: d, phase, inserted: !!inserted, progress: progress.current ?? 0, t, fonts, c1: b.c1, c2: b.c2, boot });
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
  s: { counts: Counts; disk: Disk | null; phase: Phase; inserted: boolean; progress: number; t: number; fonts: boolean; c1: THREE.Color; c2: THREE.Color; boot: number },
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
  let foot = "Glisse une disquette dans la fente, ou clique-la";
  if (s.inserted && s.disk) {
    title = "Lecture";
    soft = s.disk.titre;
    const p = s.phase === "fly" ? 0 : s.progress;
    big = String(Math.round(easeOut(p) * 100));
    unit = "%";
    ratio = easeOut(p);
    foot = p >= 1 ? "Prêt" : s.phase === "fly" ? "Disque détecté…" : "Chargement du disque…";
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
    const lit = s.inserted && i / 60 <= ratio;
    ctx.fillStyle = lit ? `#${s.c1.getHexString()}` : major ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.4)";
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

  // pendant la lecture : une bande lumineuse balaie l'écran
  if (s.phase === "load") {
    const sy = (s.t * 900) % (H + 200) - 100;
    const sg = ctx.createLinearGradient(0, sy - 90, 0, sy + 10);
    sg.addColorStop(0, "rgba(255,255,255,0)");
    sg.addColorStop(1, "rgba(255,255,255,0.12)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, sy - 90, W, 100);
  }
  // fin de lecture : l'écran s'illumine, la page prend le relais
  if (s.phase === "done" || (s.phase === "load" && s.progress > 0.8)) {
    const a = s.phase === "done" ? 0.85 : ((s.progress - 0.8) / 0.2) * 0.85;
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.fillRect(0, 0, W, H);
  }

  // clin d'œil rétro : lignes de balayage légères + vignette
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.72);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.7)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);

  // allumage cathodique : un trait qui s'étire, puis s'ouvre en hauteur
  if (s.boot < 1) {
    const a = easeOut(clamp01(s.boot / 0.35));
    const b = easeOut(clamp01((s.boot - 0.3) / 0.5));
    const ww = Math.max(4, W * a);
    const hh = Math.max(3, H * b);
    const rx = (W - ww) / 2;
    const ry = (H - hh) / 2;
    ctx.fillStyle = "#020203";
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.rect(rx, ry, ww, hh);
    ctx.fill("evenodd");
    ctx.fillStyle = `rgba(235,240,255,${(1 - b) * 0.95})`;
    ctx.fillRect(rx, ry, ww, hh);
  }
}

// ---------- Clavier ----------

function Keyboard({ pressed }: { pressed: { n: number; at: number } | null }) {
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
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const springs = useMemo(() => keys.map(() => new Spring(0)), [keys]);
  const last = useRef(0);

  useFrame((_, dt) => {
    // touches 1 à 6 du vrai clavier = touches 1 à 6 de la rangée du haut
    if (pressed && pressed.at !== last.current) {
      last.current = pressed.at;
      const s = springs[1 + pressed.n];
      if (s) s.v = -1.6;
    }
    springs.forEach((s, i) => {
      s.step(dt, { response: 0.18, damping: 0.6 });
      const m = refs.current[i];
      if (m) m.position.y = 0.17 + Math.max(-0.05, s.x * 0.05);
    });
  });

  return (
    <group position={[PC_X, 0, 2.55]} rotation={[0.05, 0, 0]}>
      <RoundedBox args={[3.4, 0.14, 1.25]} radius={0.06} position={[0, 0.07, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color={BODY} roughness={0.45} clearcoat={0.4} />
      </RoundedBox>
      {keys.map((k, i) => (
        <RoundedBox
          key={i}
          ref={(m: THREE.Mesh | null) => {
            refs.current[i] = m;
          }}
          args={[k.w, 0.07, 0.16]}
          radius={0.025}
          smoothness={2}
          position={[k.p[0], 0.17, k.p[1]]}
          castShadow
        >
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
  return {
    pos: new THREE.Vector3(1.6 + col * 1.15, 3.05 - row * 1.18, 1.5 + col * 0.15),
    rot: [-0.08, -0.32, col ? 0.05 : -0.04] as [number, number, number],
  };
}

type Mode = "intro" | "idle" | "drag" | "align" | "slide" | "gone" | "eject";

function FloppyDisk({
  disk,
  index,
  count,
  fonts,
  hovered,
  state,
  ejecting,
  reduce,
  onHover,
  onInsert,
  onDrag,
  onSeated,
}: {
  disk: Disk;
  index: number;
  count: number;
  fonts: boolean;
  hovered: boolean;
  state: "idle" | "locked" | "inserting";
  ejecting: boolean;
  reduce: boolean;
  onHover: (id: DiskId | null) => void;
  onInsert: (id: DiskId) => void;
  onDrag: (id: DiskId | null) => void;
  onSeated: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const platter = useRef<THREE.Group>(null);
  const rest = useMemo(() => restPose(index), [index]);

  // pose de départ : rangée hors champ (arrivée), dans la fente (éjection) ou au repos
  const init = useMemo(() => {
    if (reduce) return { mode: "idle" as Mode, pos: rest.pos.clone(), rot: rest.rot };
    if (ejecting) return { mode: "eject" as Mode, pos: new THREE.Vector3(SLOT.x, SLOT.y, SLOT.z - 0.5), rot: INSERT_ROT };
    return { mode: "intro" as Mode, pos: new THREE.Vector3(rest.pos.x + 1.3, rest.pos.y - 1.4, rest.pos.z - 1.6), rot: [0.9, -1.2, 0.6] as [number, number, number] };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mode = useRef<Mode>(init.mode);
  const pos = useMemo(() => new Spring3(init.pos.x, init.pos.y, init.pos.z), [init]);
  const rot = useMemo(() => new Spring3(...init.rot), [init]);
  const scale = useMemo(() => new Spring(init.mode === "intro" ? 0 : 1), [init]);
  const spin = useMemo(() => new Spring(0.6), []);
  const cfg = useRef<SpringCfg>(BOUNCY);
  const born = useRef(-1);
  const tilt = useRef({ x: 0, y: 0 });
  const seatedSent = useRef(false);

  // glisser-lancer
  const drag = useRef({
    id: -1,
    plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
    offset: new THREE.Vector3(),
    hit: new THREE.Vector3(),
    hist: [] as { t: number; x: number; y: number }[],
    start: { x: 0, y: 0, t: 0 },
    moved: false,
  });

  // L'insertion démarre de la pose affichée, avec la vitesse en cours (clic, lancer ou clavier).
  useEffect(() => {
    if (state === "inserting" && mode.current !== "align" && mode.current !== "slide" && mode.current !== "gone") {
      mode.current = "align";
      seatedSent.current = false;
    }
  }, [state]);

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

  useFrame(({ clock }, rawDt) => {
    const g = ref.current;
    if (!g) return;
    const dt = rawDt / SLOW;
    const t = clock.elapsedTime / SLOW;
    if (born.current < 0) born.current = t;
    const age = t - born.current;
    const m = mode.current;

    if (m === "intro") {
      // distribution en cascade : chaque disque arrive un peu après le précédent
      if (age > 0.55 + index * 0.08) {
        mode.current = "idle";
        cfg.current = { response: 0.75, damping: 0.78 };
      }
    } else if (m === "eject") {
      // ressort d'abord tout droit de la fente, puis rejoint sa place avec un rebond
      if (age > 0.55) {
        pos.to(SLOT_FRONT.x, SLOT_FRONT.y, SLOT_FRONT.z + 0.2);
        pos.step(dt, { response: 0.32, damping: 1 });
        if (pos.z.x > SLOT.z + 0.75) {
          mode.current = "idle";
          cfg.current = BOUNCY;
        }
      }
    } else if (m === "idle") {
      const bob = reduce ? 0 : Math.sin(t * 0.9 + index * 1.3) * 0.05;
      pos.to(rest.pos.x, rest.pos.y + bob + (hovered ? 0.08 : 0), rest.pos.z + (hovered ? 0.6 : 0));
      if (hovered) rot.to(-0.05 - tilt.current.y * 0.45, -0.1 + tilt.current.x * 0.55, 0);
      else rot.to(...rest.rot);
      pos.step(dt, cfg.current);
      rot.step(dt, cfg.current);
    } else if (m === "drag") {
      // suivi 1:1 en x/y ; l'inclinaison suit la vitesse (le disque « traîne » un peu)
      rot.to(clamp(pos.y.v * 0.05, -0.5, 0.5) - 0.05, clamp(pos.x.v * 0.04, -0.4, 0.4), clamp(-pos.x.v * 0.06, -0.5, 0.5));
      rot.step(dt, { response: 0.22, damping: 0.75 });
      pos.z.step(dt, { response: 0.25, damping: 1 });
    } else if (m === "align") {
      pos.to(SLOT_FRONT.x, SLOT_FRONT.y, SLOT_FRONT.z);
      rot.to(...INSERT_ROT);
      pos.step(dt, { response: 0.42, damping: 1 });
      rot.step(dt, { response: 0.36, damping: 1 });
      if (pos.dist() < 0.06 && rot.dist() < 0.06) mode.current = "slide";
    } else if (m === "slide") {
      pos.to(SLOT.x, SLOT.y, SLOT.z - 0.5);
      rot.to(...INSERT_ROT);
      pos.step(dt, { response: 0.26, damping: 1 });
      rot.step(dt, { response: 0.2, damping: 1 });
      if (!seatedSent.current && pos.z.x < SLOT.z - 0.1) {
        seatedSent.current = true;
        onSeated();
      }
      if (pos.z.x < SLOT.z - 0.45) mode.current = "gone";
    }

    const sc = m === "intro" ? 0 : m === "idle" && hovered ? 1.08 : m === "drag" ? 1.12 : 1;
    scale.target = sc;
    scale.step(dt, { response: 0.3, damping: 0.8 });
    spin.target = m === "align" || m === "slide" ? 16 : hovered || m === "drag" ? 7 : 0.5;
    spin.step(dt, { response: 0.6, damping: 1 });
    if (platter.current) platter.current.rotation.z -= spin.x * dt;

    g.position.set(pos.x.x, pos.y.x, pos.z.x);
    g.rotation.set(rot.x.x, rot.y.x, rot.z.x);
    g.scale.setScalar(scale.x);
    g.visible = m !== "gone" && scale.x > 0.01;
  });

  const interactive = state === "idle";

  const local = (e: ThreeEvent<PointerEvent>) => {
    const p = ref.current!.worldToLocal(e.point.clone());
    tilt.current = { x: clamp(p.x / (DISK_W / 2), -1, 1), y: clamp(p.y / (DISK_H / 2), -1, 1) };
  };

  const down = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!interactive || mode.current === "eject") return;
    (e.target as unknown as Element).setPointerCapture?.(e.pointerId);
    const d = drag.current;
    d.id = e.pointerId;
    d.moved = false;
    // plan de glisse parallèle à l'écran, à la profondeur du disque soulevé
    const z = pos.z.x;
    d.plane.set(new THREE.Vector3(0, 0, 1), -z);
    e.ray.intersectPlane(d.plane, d.hit);
    d.offset.set(pos.x.x - d.hit.x, pos.y.x - d.hit.y, 0); // on respecte l'endroit saisi
    d.start = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, t: performance.now() };
    d.hist = [{ t: performance.now(), x: pos.x.x, y: pos.y.x }];
    mode.current = "drag";
    pos.z.target = z + 0.5;
    onDrag(disk.id);
    onHover(disk.id);
    document.body.style.cursor = "grabbing";
  };

  const move = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (mode.current !== "drag" || e.pointerId !== d.id) {
      if (hovered) local(e);
      return;
    }
    if (Math.hypot(e.nativeEvent.clientX - d.start.x, e.nativeEvent.clientY - d.start.y) > 6) d.moved = true;
    if (!e.ray.intersectPlane(d.plane, d.hit)) return;
    const now = performance.now();
    const x = d.hit.x + d.offset.x;
    const y = Math.max(0.35, d.hit.y + d.offset.y);
    d.hist.push({ t: now, x, y });
    while (d.hist.length > 2 && now - d.hist[0].t > 90) d.hist.shift();
    const first = d.hist[0];
    const span = Math.max(0.016, (now - first.t) / 1000);
    pos.x.jump(x, (x - first.x) / span);
    pos.y.jump(y, (y - first.y) / span);
    pos.x.target = x;
    pos.y.target = y;
  };

  const up = (e: ThreeEvent<PointerEvent>) => {
    const d = drag.current;
    if (mode.current !== "drag" || e.pointerId !== d.id) return;
    d.id = -1;
    onDrag(null);
    document.body.style.cursor = "grab";
    const quick = !d.moved && performance.now() - d.start.t < 400;
    // projection de l'élan : on décide de la destination d'après où le geste allait
    const px = pos.x.x + project(pos.x.v * 1000) / 1000;
    const py = pos.y.x + project(pos.y.v * 1000) / 1000;
    const towardSlot = Math.hypot(px - SLOT.x, (py - SLOT.y) * 0.7) < 1.9 || (px < PC_X + 1.4 && py < 2.4);
    if (quick || towardSlot) {
      if (!reduce) mode.current = "align";
      else mode.current = "idle";
      onInsert(disk.id);
    } else {
      mode.current = "idle";
      cfg.current = BOUNCY; // retour avec la vitesse du lâcher, et un petit rebond
    }
  };

  return (
    <group
      ref={ref}
      position={init.pos.toArray()}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        if (!interactive) return;
        if (mode.current === "idle") cfg.current = CALM;
        local(e);
        onHover(disk.id);
        document.body.style.cursor = "grab";
      }}
      onPointerOut={() => {
        if (mode.current === "drag") return;
        tilt.current = { x: 0, y: 0 };
        onHover(null);
        document.body.style.cursor = "";
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {/* coque en plastique fumé translucide */}
      <RoundedBox args={[DISK_W, DISK_H, DISK_T]} radius={0.02} smoothness={3} castShadow>
        <meshPhysicalMaterial color="#2a2a32" roughness={0.28} metalness={0} transmission={0.55} thickness={0.25} ior={1.45} clearcoat={1} clearcoatRoughness={0.15} />
      </RoundedBox>
      {/* disque magnétique + moyeu métal : il tourne, plus vite au survol et à la lecture */}
      <group ref={platter} position={[0, 0.06, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.34, 0.34, 0.006, 48]} />
          <meshStandardMaterial color="#0c0c0f" roughness={0.3} metalness={0.6} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.012]}>
          <cylinderGeometry args={[0.11, 0.11, 0.008, 32]} />
          <meshStandardMaterial color="#b9bcc3" roughness={0.3} metalness={1} />
        </mesh>
        <mesh position={[0.05, 0.02, -0.018]}>
          <boxGeometry args={[0.04, 0.06, 0.006]} />
          <meshStandardMaterial color="#050505" />
        </mesh>
      </group>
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
      {/* zone de saisie un peu plus large que le disque (hystérésis) */}
      <mesh visible={false}>
        <planeGeometry args={[DISK_W + 0.2, DISK_H + 0.2]} />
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
