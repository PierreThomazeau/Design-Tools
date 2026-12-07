"use client";
// Le lecteur DT-1 et ses six cartouches, dans l'esprit des objets Braun de Dieter Rams :
// plastique blanc chaud, aluminium, une grille perforée, un afficheur, un seul orange pour l'état.
// Tout est modélisé en primitives et l'éclairage de studio est généré localement.
//
// Mouvement : uniquement des ressorts (src/lib/spring.ts). Une cartouche se saisit et se lance ;
// lâchée avec de l'élan vers le lecteur, elle rejoint la fente en gardant sa vitesse.
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { EffectComposer, N8AO, SMAA, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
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

// ---------- Palette (matières) ----------
const SHELL = "#e7e4dd"; // ABS blanc chaud
const ALU = "#c4c3bf";
const DARK = "#252422";
const SIGNAL = "#e2561f";
const LCD_BG = "#1d1c1a";
const LCD_INK = "#ebe8e1";
const SANS = '"Archivo Variable", Arial, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

// ---------- Repères (monde) ----------
const DX = -0.75; // centre du lecteur
const BODY = { w: 3.4, h: 1.5, d: 2.3, y: 0.06 + 0.75 };
const FRONT_Z = BODY.d / 2;
const TOP_Y = BODY.y + BODY.h / 2;
const DISPLAY = new THREE.Vector3(DX + 0.72, 1.1, FRONT_Z);
const SLOT = new THREE.Vector3(DX + 0.72, 0.5, FRONT_Z + 0.01);
const SLOT_FRONT = new THREE.Vector3(SLOT.x, SLOT.y, SLOT.z + 1.0);
const INSERT_ROT: [number, number, number] = [-Math.PI / 2, 0, 0];

const CAM_REST = new THREE.Vector3(1.5, 5.0, 14.2);
const LOOK_REST = new THREE.Vector3(0.25, 1.4, 0);
const CAM_SCREEN = new THREE.Vector3(DISPLAY.x + 0.15, DISPLAY.y + 0.35, DISPLAY.z + 2.7);

// (?lent=5 dans l'URL ralentit tout, pratique pour régler les ressorts)
const SLOW = typeof window !== "undefined" ? Number(new URLSearchParams(window.location.search).get("lent")) || 1 : 1;
const T_LOAD = 1.1;

const clamp01 = (t: number) => clamp(t, 0, 1);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const pad2 = (n: number) => String(n).padStart(2, "0");

function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([document.fonts.load(`700 40px ${SANS}`), document.fonts.load(`500 40px ${SANS}`), document.fonts.load(`400 20px ${MONO}`), document.fonts.load(`500 20px ${MONO}`)])
      .catch(() => null)
      .finally(() => setReady(true));
  }, []);
  return ready;
}

/** Grain fin du plastique moulé (bruit) pour casser l'aspect « image de synthèse ». */
function useGrain() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 200 + Math.random() * 55;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    return t;
  }, []);
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// =====================================================================

export default function Scene(props: Props) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: CAM_REST.toArray(), fov: 24, near: 0.1, far: 80 }}
      gl={{ antialias: false, alpha: true, toneMapping: THREE.NoToneMapping }}
      onPointerMissed={() => props.onHover(null)}
    >
      <Studio />
      <World {...props} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial transparent opacity={0.16} />
      </mesh>
      <ContactShadows position={[0, 0.002, 0]} opacity={0.55} scale={16} blur={2.2} far={1.6} resolution={1024} color="#3a3530" />
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={0.3} distanceFalloff={0.5} intensity={1.3} quality="high" halfRes={false} />
        <SMAA />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      </EffectComposer>
    </Canvas>
  );
}

function Studio() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[-4, 9, 6]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
      />
      <Environment resolution={512} frames={1}>
        {/* grande boîte à lumière au plafond, deux réflecteurs latéraux, un contre-jour */}
        <Lightformer form="rect" intensity={3} position={[0, 7, 2]} scale={[12, 6, 1]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={1.6} position={[-8, 3, 4]} scale={[4, 6, 1]} rotation={[0, Math.PI / 2.4, 0]} color="#fff4e6" />
        <Lightformer form="rect" intensity={0.9} position={[8, 2.5, 3]} scale={[3, 5, 1]} rotation={[0, -Math.PI / 2.4, 0]} color="#e8eeff" />
        <Lightformer form="rect" intensity={1.2} position={[0, 2, -8]} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[0, -3, 6]} scale={[10, 2, 1]} rotation={[-Math.PI / 3, 0, 0]} color="#e4e2dc" />
        {/* pièce claire tout autour : sans elle, l'aluminium reflète du noir */}
        <Lightformer form="rect" intensity={1.1} position={[0, 2, 12]} scale={[24, 8, 1]} rotation={[0, Math.PI, 0]} color="#efede8" />
        <Lightformer form="ring" intensity={0.8} position={[0, 6, 0]} scale={14} rotation={[Math.PI / 2, 0, 0]} color="#f2f0eb" />
        <Lightformer form="rect" intensity={0.7} position={[0, -1, 0]} scale={[30, 30, 1]} rotation={[-Math.PI / 2, 0, 0]} color="#d9d6cf" />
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
  const thunk = useRef(0);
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

  const selected = dragging ?? hover;
  return (
    <>
      <Rig phase={phase} ejected={!!ejected} reduce={reduce} />
      <Reader counts={counts} selected={selected} inserted={inserted} phase={phase} progress={progress} thunk={thunk} pressed={pressed} fonts={fonts} reduce={reduce} />
      <Stand />
      {DISKS.map((d, i) => (
        <Cartridge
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

// ---------- Caméra ----------

function Rig({ phase, ejected, reduce }: { phase: Phase; ejected: boolean; reduce: boolean }) {
  const { camera, pointer, size } = useThree();
  const pos = useMemo(() => {
    const s = reduce ? CAM_REST : ejected ? CAM_SCREEN : new THREE.Vector3(CAM_REST.x + 1.6, CAM_REST.y + 1.2, CAM_REST.z + 3);
    return new Spring3(s.x, s.y, s.z);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const look = useMemo(() => {
    const s = ejected && !reduce ? DISPLAY : LOOK_REST;
    return new Spring3(s.x, s.y, s.z);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDt) => {
    const dt = rawDt / SLOW;
    let cfg: SpringCfg = { response: 1.6, damping: 1 };
    if (phase === "load" || phase === "done") {
      pos.to(CAM_SCREEN.x, CAM_SCREEN.y, CAM_SCREEN.z);
      look.to(DISPLAY.x, DISPLAY.y, DISPLAY.z);
      cfg = { response: 0.95, damping: 1 };
    } else {
      // écran étroit : on recule et on recentre pour garder lecteur + cartouches dans le cadre
      const aspect = size.width / size.height;
      const zoom = Math.min(3.1, Math.max(1, 1.5 / aspect));
      const shift = clamp((1.3 - aspect) / 0.8, 0, 1) * 1.2;
      tmp.subVectors(CAM_REST, LOOK_REST).multiplyScalar(zoom).add(LOOK_REST);
      tmp.x += shift;
      if (!reduce) {
        tmp.x += pointer.x * 0.5;
        tmp.y += pointer.y * 0.3;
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

// ---------- Lecteur DT-1 ----------

type ReaderProps = {
  counts: Counts;
  selected: DiskId | null;
  inserted: DiskId | null;
  phase: Phase;
  progress: React.RefObject<number>;
  thunk: React.RefObject<number>;
  pressed: { n: number; at: number } | null;
  fonts: boolean;
  reduce: boolean;
};

function Reader({ counts, selected, inserted, phase, progress, thunk, pressed, fonts, reduce }: ReaderProps) {
  const group = useRef<THREE.Group>(null);
  const dial = useRef<THREE.Group>(null);
  const led = useRef<THREE.MeshStandardMaterial>(null);
  const keyRefs = useRef<(THREE.Group | null)[]>([]);
  const grain = useGrain();
  const bump = useMemo(() => new Spring(0), []);
  const dialSpring = useMemo(() => new Spring(0), []);
  const keys = useMemo(() => DISKS.map(() => new Spring(0)), []);
  const seen = useRef(0);
  const lastPress = useRef(0);
  const activeIndex = DISKS.findIndex((d) => d.id === (inserted ?? selected));

  useFrame(({ clock }, rawDt) => {
    const dt = rawDt / SLOW;
    const t = clock.elapsedTime / SLOW;
    // la cartouche s'enclenche : le boîtier encaisse, puis se repose
    if (thunk.current !== seen.current) {
      seen.current = thunk.current;
      if (!reduce) bump.v = -0.7;
    }
    bump.step(dt, { response: 0.2, damping: 0.45 });
    if (group.current) group.current.position.y = bump.x * 0.05;

    // le bouton rotatif pointe la cartouche survolée (6 crans), retour à zéro sinon
    dialSpring.target = activeIndex >= 0 ? (-150 + activeIndex * 60) * (Math.PI / 180) : 0;
    dialSpring.step(dt, { response: 0.35, damping: 0.85 });
    if (dial.current) dial.current.rotation.y = -dialSpring.x;

    // touches : celle du disque inséré reste enfoncée (verrou), celle tapée au clavier rebondit
    if (pressed && pressed.at !== lastPress.current) {
      lastPress.current = pressed.at;
      const k = keys[pressed.n];
      if (k) k.v = -2.2;
    }
    keys.forEach((k, i) => {
      const latched = inserted && DISKS[i].id === inserted;
      k.target = latched ? -1 : 0;
      k.step(dt, { response: 0.16, damping: 0.7 });
      const g = keyRefs.current[i];
      if (g) g.position.y = TOP_Y + 0.035 + Math.max(-0.03, k.x * 0.03);
    });

    if (led.current) {
      const on = phase === "load" ? Math.sin(t * 30) > 0 : phase !== "idle" || activeIndex >= 0;
      led.current.emissiveIntensity = THREE.MathUtils.lerp(led.current.emissiveIntensity, on ? 2.4 : 0.05, 0.3);
    }
  });

  const plastic = <meshPhysicalMaterial color={SHELL} roughness={0.52} roughnessMap={grain} clearcoat={0.18} clearcoatRoughness={0.6} sheen={0.2} sheenColor="#ffffff" />;
  const alu = <meshStandardMaterial color={ALU} metalness={0.9} roughness={0.38} />;

  // grille perforée du haut-parleur
  const holes = useMemo(() => {
    const out: [number, number][] = [];
    for (let r = 0; r < 12; r++) for (let c = 0; c < 15; c++) out.push([DX - 1.44 + c * 0.078, 0.33 + r * 0.078]);
    return out;
  }, []);
  const holeRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    holes.forEach(([x, y], i) => {
      m.compose(new THREE.Vector3(x - DX, y, FRONT_Z - 0.004), q, new THREE.Vector3(1, 1, 1));
      holeRef.current?.setMatrixAt(i, m);
    });
    if (holeRef.current) holeRef.current.instanceMatrix.needsUpdate = true;
  }, [holes]);

  // marquages du capot : graduation 1-6 autour du bouton, numéros des touches, nom du modèle
  const topPrint = useMemo(
    () =>
      canvasTexture(1024, 700, (c) => {
        const ctx = c as Ctx;
        ctx.clearRect(0, 0, 1024, 700);
        ctx.fillStyle = DARK;
        // graduation du bouton rotatif (centre du bouton = 760, 300 dans la texture)
        const cx = 760;
        const cy = 300;
        ctx.font = `500 26px ${MONO}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < 6; i++) {
          const a = ((-150 + i * 60) * Math.PI) / 180;
          ctx.fillText(String(i + 1), cx + Math.sin(a) * 150, cy - Math.cos(a) * 150);
          ctx.fillRect(cx + Math.sin(a) * 118 - 2, cy - Math.cos(a) * 118 - 2, 4, 4);
        }
        // modèle
        ctx.textAlign = "left";
        ctx.fontStretch = "expanded";
        ctx.font = `700 30px ${SANS}`;
        ctx.fillText("DT-1", 70, 610);
        ctx.fontStretch = "normal";
        ctx.font = `400 20px ${MONO}`;
        ctx.fillStyle = "#6f6c66";
        ctx.fillText("LECTEUR DE RECHERCHE", 70, 645);
        ctx.fillText("DESIGN TOOLS", 800, 645);
        // numéros des touches
        ctx.fillStyle = DARK;
        ctx.font = `500 22px ${MONO}`;
        ctx.textAlign = "center";
        for (let i = 0; i < 6; i++) ctx.fillText(pad2(i + 1), KEY_TX + i * KEY_STEP_TX, 470);
      }),
    [fonts],
  );

  const printW = BODY.w - 0.3;
  const printH = printW * (700 / 1024);
  const tx = (px: number) => (px / 1024 - 0.5) * printW;
  const tz = (py: number) => (py / 700 - 0.5) * printH;

  return (
    <group ref={group} position={[DX, 0, 0]}>
      {/* pieds */}
      {[
        [-1.4, -0.9],
        [1.4, -0.9],
        [-1.4, 0.9],
        [1.4, 0.9],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.03, z]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.06, 24]} />
          <meshStandardMaterial color="#3a3836" roughness={0.8} />
        </mesh>
      ))}
      {/* boîtier */}
      <RoundedBox args={[BODY.w, BODY.h, BODY.d]} radius={0.16} smoothness={10} position={[0, BODY.y, 0]} castShadow receiveShadow>
        {plastic}
      </RoundedBox>
      {/* joint de moulage : la coque est en deux parties */}
      <mesh position={[0, BODY.y - 0.36, 0]}>
        <boxGeometry args={[BODY.w + 0.002, 0.008, BODY.d + 0.002]} />
        <meshStandardMaterial color="#b9b5ad" roughness={0.9} />
      </mesh>

      {/* grille perforée */}
      <instancedMesh ref={holeRef} args={[undefined, undefined, holes.length]}>
        <cylinderGeometry args={[0.021, 0.021, 0.012, 16]} />
        <meshStandardMaterial color="#1b1a19" roughness={0.9} />
      </instancedMesh>

      {/* afficheur : cadre sombre, écran, vitre */}
      <RoundedBox args={[1.58, 0.7, 0.05]} radius={0.04} smoothness={4} position={[DISPLAY.x - DX, DISPLAY.y, FRONT_Z]}>
        <meshStandardMaterial color="#1a1918" roughness={0.6} />
      </RoundedBox>
      <Display counts={counts} selected={selected} inserted={inserted} phase={phase} progress={progress} fonts={fonts} reduce={reduce} />
      <mesh position={[DISPLAY.x - DX, DISPLAY.y, FRONT_Z + 0.03]}>
        <planeGeometry args={[1.5, 0.62]} />
        <meshPhysicalMaterial transparent opacity={0.1} roughness={0.03} clearcoat={1} color="#ffffff" envMapIntensity={1.6} depthWrite={false} />
      </mesh>

      {/* fente du lecteur, avec son cadre aluminium et le témoin orange */}
      <mesh position={[SLOT.x - DX, SLOT.y, FRONT_Z + 0.002]}>
        <boxGeometry args={[1.3, 0.17, 0.012]} />
        {alu}
      </mesh>
      <mesh position={[SLOT.x - DX, SLOT.y, FRONT_Z + 0.006]}>
        <boxGeometry args={[1.12, 0.07, 0.012]} />
        <meshStandardMaterial color="#0d0d0c" roughness={1} />
      </mesh>
      <mesh position={[SLOT.x - DX + 0.78, SLOT.y, FRONT_Z + 0.006]}>
        <boxGeometry args={[0.07, 0.07, 0.012]} />
        <meshStandardMaterial ref={led} color="#3a2a22" emissive={SIGNAL} emissiveIntensity={0.05} roughness={0.4} />
      </mesh>

      {/* capot : marquages imprimés */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, TOP_Y + 0.002, 0]}>
        <planeGeometry args={[printW, printH]} />
        <meshStandardMaterial map={topPrint} transparent roughness={0.6} depthWrite={false} />
      </mesh>

      {/* bouton rotatif aluminium (moleté) avec son repère orange */}
      <group ref={dial} position={[tx(760), TOP_Y, tz(300)]}>
        <mesh position={[0, 0.06, 0]} castShadow>
          <cylinderGeometry args={[0.3, 0.31, 0.12, 64]} />
          {alu}
        </mesh>
        {Array.from({ length: 48 }, (_, i) => (
          <mesh key={i} position={[Math.sin((i / 48) * Math.PI * 2) * 0.305, 0.06, Math.cos((i / 48) * Math.PI * 2) * 0.305]} rotation={[0, (i / 48) * Math.PI * 2, 0]}>
            <boxGeometry args={[0.012, 0.1, 0.012]} />
            <meshStandardMaterial color="#9f9e9a" metalness={1} roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, 0.121, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.004, 64]} />
          <meshStandardMaterial color="#d6d5d1" metalness={1} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0.125, -0.16]}>
          <boxGeometry args={[0.03, 0.006, 0.14]} />
          <meshStandardMaterial color={SIGNAL} roughness={0.5} />
        </mesh>
      </group>

      {/* six touches, une par cartouche */}
      {DISKS.map((d, i) => (
        <group
          key={d.id}
          ref={(g) => {
            keyRefs.current[i] = g;
          }}
          position={[tx(KEY_TX + i * KEY_STEP_TX), TOP_Y + 0.035, tz(360)]}
        >
          <RoundedBox args={[0.2, 0.07, 0.42]} radius={0.015} smoothness={3} castShadow>
            <meshPhysicalMaterial color="#ecebe6" roughness={0.45} clearcoat={0.3} />
          </RoundedBox>
          {inserted === d.id ? (
            <mesh position={[0, 0.037, -0.13]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.06, 0.06]} />
              <meshStandardMaterial color={SIGNAL} />
            </mesh>
          ) : null}
        </group>
      ))}
    </group>
  );
}
const KEY_TX = 104;
const KEY_STEP_TX = 76;

// ---------- Afficheur (texture canvas) ----------

function Display({ counts, selected, inserted, phase, progress, fonts, reduce }: { counts: Counts; selected: DiskId | null; inserted: DiskId | null; phase: Phase; progress: React.RefObject<number>; fonts: boolean; reduce: boolean }) {
  const W = 1024;
  const H = 424;
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { canvas, texture };
  }, []);
  const acc = useRef(0);
  const bootAt = useRef(-1);

  useFrame(({ clock }, dt) => {
    acc.current += dt;
    if (acc.current < 1 / 30) return;
    acc.current = 0;
    const t = clock.elapsedTime / SLOW;
    if (bootAt.current < 0) bootAt.current = t;
    const since = reduce ? 9 : t - bootAt.current;
    const d = DISKS.find((x) => x.id === (inserted ?? selected)) ?? null;
    drawDisplay(canvas.getContext("2d")!, W, H, { counts, disk: d, phase, inserted: !!inserted, progress: progress.current ?? 0, t, since, fonts });
    texture.needsUpdate = true;
  });

  return (
    <mesh position={[DISPLAY.x - DX, DISPLAY.y, FRONT_Z + 0.027]}>
      <planeGeometry args={[1.46, 0.6]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

type Ctx = CanvasRenderingContext2D & { fontStretch?: string; letterSpacing?: string };

function drawDisplay(c: CanvasRenderingContext2D, W: number, H: number, s: { counts: Counts; disk: Disk | null; phase: Phase; inserted: boolean; progress: number; t: number; since: number; fonts: boolean }) {
  const ctx = c as Ctx;
  const sans = s.fonts ? SANS : "Arial";
  const mono = s.fonts ? MONO : "monospace";
  ctx.globalAlpha = 1;
  ctx.fillStyle = LCD_BG;
  ctx.fillRect(0, 0, W, H);
  if (s.since < 0.25) return; // écran éteint
  const test = s.since < 0.7; // autotest : tous les segments allumés
  ctx.globalAlpha = clamp01((s.since - 0.25) / 0.15);

  const X = 46;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.letterSpacing = "2px";
  ctx.fontStretch = "normal";
  ctx.font = `500 22px ${mono}`;
  ctx.fillStyle = "rgba(235,232,225,0.55)";
  const idx = s.disk ? DISKS.indexOf(s.disk) + 1 : 0;
  ctx.fillText(`DT-1  ·  CANAL ${test ? "88" : pad2(idx)}`, X, 56);
  let state = s.inserted ? (s.phase === "load" || s.phase === "done" ? "LECTURE" : "INSERTION") : s.disk ? "SÉLECTION" : "PRÊT";
  if (test) state = "AUTOTEST";
  ctx.textAlign = "right";
  ctx.fillText(state, W - X - 26, 56);
  ctx.textAlign = "left";
  const blink = s.phase === "load" ? Math.sin(s.t * 18) > 0 : true;
  ctx.fillStyle = s.inserted || s.disk || test ? (blink ? SIGNAL : "rgba(226,86,31,0.25)") : "rgba(235,232,225,0.35)";
  ctx.fillRect(W - X - 14, 40, 14, 14);

  let big = test ? "88" : pad2(DISKS.length);
  let unit = "cartouches";
  let name = "Insérer";
  let sub = "une cartouche";
  let ratio = test ? 1 : 0;
  if (!test && s.inserted && s.disk) {
    const p = s.phase === "fly" ? 0 : easeOut(s.progress);
    big = String(Math.round(p * 100)).padStart(2, "0");
    unit = "%";
    name = s.disk.court;
    sub = s.disk.titre;
    ratio = p;
  } else if (!test && s.disk) {
    const n = s.counts[s.disk.id];
    big = pad2(n);
    unit = n > 1 ? s.disk.unit[1] : s.disk.unit[0];
    name = s.disk.court;
    sub = s.disk.titre === s.disk.court ? s.disk.skill.toLowerCase() : s.disk.titre;
    ratio = Math.min(1, n / 12);
  }

  ctx.letterSpacing = "0px";
  ctx.fillStyle = LCD_INK;
  ctx.fontStretch = "expanded";
  ctx.font = `700 168px ${sans}`;
  ctx.fillText(big, X - 6, 250);
  const bw = ctx.measureText(big).width;
  ctx.fontStretch = "normal";
  ctx.font = `500 22px ${mono}`;
  ctx.letterSpacing = "2px";
  ctx.fillStyle = "rgba(235,232,225,0.6)";
  ctx.fillText(unit.toUpperCase(), X + bw + 14, 250);

  const RX = 560;
  ctx.letterSpacing = "0px";
  ctx.fillStyle = LCD_INK;
  ctx.fontStretch = "expanded";
  ctx.font = `700 44px ${sans}`;
  ctx.fillText(test ? "" : name.toUpperCase(), RX, 150);
  if (test) ctx.fillRect(RX, 112, 380, 40);
  ctx.fontStretch = "normal";
  ctx.font = `400 22px ${mono}`;
  ctx.letterSpacing = "2px";
  ctx.fillStyle = "rgba(235,232,225,0.6)";
  const subTxt = (test ? "" : sub).toUpperCase();
  ctx.fillText(subTxt.length > 26 ? subTxt.slice(0, 25) + "…" : subTxt, RX, 194);

  // règle graduée + aiguille orange
  const x0 = X;
  const x1 = W - X;
  const yT = 340;
  for (let i = 0; i <= 50; i++) {
    const x = x0 + ((x1 - x0) * i) / 50;
    const major = i % 10 === 0;
    ctx.fillStyle = major ? "rgba(235,232,225,0.85)" : "rgba(235,232,225,0.35)";
    ctx.fillRect(x, yT - (major ? 26 : 12), 2, major ? 26 : 12);
  }
  ctx.font = `400 18px ${mono}`;
  ctx.letterSpacing = "0px";
  ctx.fillStyle = "rgba(235,232,225,0.45)";
  for (let i = 0; i <= 5; i++) ctx.fillText(String(i * 20), x0 + ((x1 - x0) * i) / 5 - 6, yT + 34);
  ctx.fillStyle = SIGNAL;
  ctx.fillRect(x0 + (x1 - x0) * ratio - 2, yT - 46, 4, 54);
  ctx.globalAlpha = 1;

  // trame d'afficheur, à peine visible
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
}

// ---------- Présentoir ----------

const STAND = { x: 2.55, w: 3.3 };

function Stand() {
  const grain = useGrain();
  const mat = <meshPhysicalMaterial color="#d6d3cc" roughness={0.6} roughnessMap={grain} clearcoat={0.1} />;
  return (
    <group position={[STAND.x, 0, 0]}>
      {/* marche avant, marche arrière : deux rangées de cartouches */}
      <RoundedBox args={[STAND.w, 0.12, 1.1]} radius={0.03} smoothness={4} position={[0, 0.06, 0.55]} castShadow receiveShadow>
        {mat}
      </RoundedBox>
      <RoundedBox args={[STAND.w, 0.62, 1.0]} radius={0.03} smoothness={4} position={[0, 0.31, -0.5]} castShadow receiveShadow>
        {mat}
      </RoundedBox>
      {/* rainures aluminium où reposent les cartouches */}
      {[
        [0.12, 0.58],
        [0.62, -0.42],
      ].map(([y, z], i) => (
        <mesh key={i} position={[0, y + 0.004, z]}>
          <boxGeometry args={[STAND.w - 0.12, 0.012, 0.08]} />
          <meshStandardMaterial color={ALU} metalness={1} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

// ---------- Cartouche ----------

const CW = 0.9;
const CH = 0.95;
const CT = 0.07;

function restPose(i: number) {
  const col = i % 3;
  const row = Math.floor(i / 3);
  const x = STAND.x - 1.06 + col * 1.06;
  const rot: [number, number, number] = [-0.16, -0.12, 0];
  return row === 0 ? { pos: new THREE.Vector3(x, 0.12 + CH / 2 - 0.02, 0.6), rot } : { pos: new THREE.Vector3(x, 0.62 + CH / 2 - 0.02, -0.4), rot };
}

type Mode = "intro" | "idle" | "drag" | "align" | "slide" | "gone" | "eject";

function Cartridge({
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
  const signal = useRef<THREE.MeshStandardMaterial>(null);
  const rest = useMemo(() => restPose(index), [index]);
  const grain = useGrain();

  const init = useMemo(() => {
    if (reduce) return { mode: "idle" as Mode, pos: rest.pos.clone(), rot: rest.rot };
    if (ejecting) return { mode: "eject" as Mode, pos: new THREE.Vector3(SLOT.x, SLOT.y, SLOT.z - 0.6), rot: INSERT_ROT };
    // arrivée : chaque cartouche descend dans son logement
    return { mode: "intro" as Mode, pos: new THREE.Vector3(rest.pos.x, rest.pos.y + 1.6, rest.pos.z), rot: rest.rot };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mode = useRef<Mode>(init.mode);
  const pos = useMemo(() => new Spring3(init.pos.x, init.pos.y, init.pos.z), [init]);
  const rot = useMemo(() => new Spring3(...init.rot), [init]);
  const cfg = useRef<SpringCfg>(BOUNCY);
  const born = useRef(-1);
  const tilt = useRef({ x: 0, y: 0 });
  const seatedSent = useRef(false);
  const drag = useRef({
    id: -1,
    plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
    offset: new THREE.Vector3(),
    hit: new THREE.Vector3(),
    hist: [] as { t: number; x: number; y: number }[],
    start: { x: 0, y: 0, t: 0 },
    moved: false,
  });

  // L'insertion part de la pose affichée, avec la vitesse en cours (clic, lancer ou clavier)
  useEffect(() => {
    if (state === "inserting" && mode.current !== "align" && mode.current !== "slide" && mode.current !== "gone") {
      mode.current = "align";
      seatedSent.current = false;
    }
  }, [state]);

  const label = useMemo(
    () =>
      canvasTexture(640, 400, (c) => {
        const ctx = c as Ctx;
        const sans = fonts ? SANS : "Arial";
        const mono = fonts ? MONO : "monospace";
        ctx.fillStyle = "#f1efea";
        ctx.fillRect(0, 0, 640, 400);
        ctx.fillStyle = DARK;
        ctx.fillRect(0, 0, 640, 6);
        ctx.font = `500 26px ${mono}`;
        ctx.letterSpacing = "3px";
        ctx.fillText(`N° ${pad2(index + 1)}`, 36, 64);
        ctx.textAlign = "right";
        ctx.fillText(disk.skill, 604, 64);
        ctx.textAlign = "left";
        ctx.letterSpacing = "0px";
        ctx.fontStretch = "expanded";
        ctx.font = `700 ${disk.court.length > 8 ? 70 : 84}px ${sans}`;
        ctx.fillText(disk.court.toUpperCase(), 32, 200);
        ctx.fontStretch = "normal";
        ctx.fillStyle = "rgba(37,36,34,0.2)";
        ctx.fillRect(36, 246, 568, 2);
        ctx.fillStyle = DARK;
        ctx.fontStretch = "expanded";
        ctx.font = `700 64px ${sans}`;
        ctx.fillText(pad2(count), 32, 340);
        const w = ctx.measureText(pad2(count)).width;
        ctx.fontStretch = "normal";
        ctx.font = `500 22px ${mono}`;
        ctx.letterSpacing = "3px";
        ctx.fillText((count > 1 ? disk.unit[1] : disk.unit[0]).toUpperCase(), 32 + w + 16, 338);
      }),
    [disk, index, count, fonts],
  );

  useFrame(({ clock }, rawDt) => {
    const g = ref.current;
    if (!g) return;
    const dt = rawDt / SLOW;
    const t = clock.elapsedTime / SLOW;
    if (born.current < 0) born.current = t;
    const age = t - born.current;
    const m = mode.current;

    if (m === "intro") {
      if (age > 0.35 + index * 0.07) {
        mode.current = "idle";
        cfg.current = { response: 0.55, damping: 0.82 };
      }
    } else if (m === "eject") {
      if (age > 0.6) {
        pos.to(SLOT_FRONT.x, SLOT_FRONT.y, SLOT_FRONT.z + 0.15);
        pos.step(dt, { response: 0.3, damping: 1 });
        if (pos.z.x > SLOT.z + 0.75) {
          mode.current = "idle";
          cfg.current = BOUNCY;
        }
      }
    } else if (m === "idle") {
      // survol : la cartouche sort à moitié de son logement et se tourne vers nous
      pos.to(rest.pos.x, rest.pos.y + (hovered ? 0.32 : 0), rest.pos.z + (hovered ? 0.22 : 0));
      if (hovered) rot.to(-0.08 - tilt.current.y * 0.12, tilt.current.x * 0.16, 0);
      else rot.to(...rest.rot);
      pos.step(dt, cfg.current);
      rot.step(dt, cfg.current);
    } else if (m === "drag") {
      rot.to(clamp(pos.y.v * 0.04, -0.4, 0.4) - 0.1, clamp(pos.x.v * 0.035, -0.35, 0.35), clamp(-pos.x.v * 0.05, -0.4, 0.4));
      rot.step(dt, { response: 0.22, damping: 0.8 });
      pos.z.step(dt, { response: 0.25, damping: 1 });
    } else if (m === "align") {
      pos.to(SLOT_FRONT.x, SLOT_FRONT.y, SLOT_FRONT.z);
      rot.to(...INSERT_ROT);
      pos.step(dt, { response: 0.42, damping: 1 });
      rot.step(dt, { response: 0.36, damping: 1 });
      if (pos.dist() < 0.05 && rot.dist() < 0.05) mode.current = "slide";
    } else if (m === "slide") {
      pos.to(SLOT.x, SLOT.y, SLOT.z - 0.6);
      rot.to(...INSERT_ROT);
      pos.step(dt, { response: 0.24, damping: 1 });
      rot.step(dt, { response: 0.2, damping: 1 });
      if (!seatedSent.current && pos.z.x < SLOT.z - 0.15) {
        seatedSent.current = true;
        onSeated();
      }
      if (pos.z.x < SLOT.z - 0.55) mode.current = "gone";
    }

    if (signal.current) signal.current.emissiveIntensity = THREE.MathUtils.lerp(signal.current.emissiveIntensity, hovered || m === "align" || m === "slide" ? 1.6 : 0, 0.25);

    g.position.set(pos.x.x, pos.y.x, pos.z.x);
    g.rotation.set(rot.x.x, rot.y.x, rot.z.x);
    g.visible = m !== "gone" && m !== "intro";
  });

  const interactive = state === "idle";
  const local = (e: ThreeEvent<PointerEvent>) => {
    const p = ref.current!.worldToLocal(e.point.clone());
    tilt.current = { x: clamp(p.x / (CW / 2), -1, 1), y: clamp(p.y / (CH / 2), -1, 1) };
  };

  const down = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!interactive || mode.current === "eject" || mode.current === "intro") return;
    (e.target as unknown as Element).setPointerCapture?.(e.pointerId);
    const d = drag.current;
    d.id = e.pointerId;
    d.moved = false;
    const z = pos.z.x + 0.6;
    d.plane.set(new THREE.Vector3(0, 0, 1), -z);
    e.ray.intersectPlane(d.plane, d.hit);
    d.offset.set(pos.x.x - d.hit.x, pos.y.x - d.hit.y, 0); // on respecte l'endroit saisi
    d.start = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, t: performance.now() };
    d.hist = [{ t: performance.now(), x: pos.x.x, y: pos.y.x }];
    mode.current = "drag";
    pos.z.target = z;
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
    const y = Math.max(0.5, d.hit.y + d.offset.y);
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
    // projection de l'élan : la destination dépend d'où le geste allait
    const px = pos.x.x + project(pos.x.v * 1000) / 1000;
    const py = pos.y.x + project(pos.y.v * 1000) / 1000;
    const towardReader = px < DX + BODY.w / 2 + 0.3 && py < 2.6;
    if (quick || towardReader) {
      mode.current = reduce ? "idle" : "align";
      onInsert(disk.id);
    } else {
      mode.current = "idle";
      cfg.current = BOUNCY; // retour au logement avec la vitesse du lâcher
    }
  };

  return (
    <group
      ref={ref}
      position={init.pos.toArray()}
      visible={false}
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
      {/* coque */}
      <RoundedBox args={[CW, CH, CT]} radius={0.022} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial color={disk.color} roughness={0.42} roughnessMap={grain} clearcoat={0.25} clearcoatRoughness={0.5} />
      </RoundedBox>
      {/* volet aluminium coulissant (en haut) et sa fenêtre */}
      <mesh position={[0.08, 0.31, 0]} castShadow>
        <boxGeometry args={[0.46, 0.3, CT + 0.008]} />
        <meshStandardMaterial color={ALU} metalness={1} roughness={0.28} />
      </mesh>
      <mesh position={[0.15, 0.32, CT / 2 + 0.0045]}>
        <boxGeometry args={[0.11, 0.19, 0.002]} />
        <meshStandardMaterial color="#121211" roughness={0.7} />
      </mesh>
      {/* étiquette imprimée */}
      <mesh position={[0, -0.17, CT / 2 + 0.001]}>
        <planeGeometry args={[0.78, 0.49]} />
        <meshStandardMaterial map={label} roughness={0.75} />
      </mesh>
      {/* languette de protection en écriture */}
      <mesh position={[-0.37, 0.4, CT / 2 + 0.001]}>
        <planeGeometry args={[0.07, 0.07]} />
        <meshStandardMaterial color="#121211" roughness={0.8} />
      </mesh>
      {/* témoin orange : n'apparaît qu'au survol et à l'insertion */}
      <mesh position={[-0.37, 0.27, CT / 2 + 0.002]}>
        <planeGeometry args={[0.05, 0.05]} />
        <meshStandardMaterial ref={signal} color={disk.color} emissive={SIGNAL} emissiveIntensity={0} roughness={0.5} />
      </mesh>
      {/* stries de préhension sur la tranche basse */}
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} position={[-0.12 + k * 0.08, -CH / 2 - 0.0005, 0]}>
          <boxGeometry args={[0.03, 0.004, CT * 0.7]} />
          <meshStandardMaterial color="#000" transparent opacity={0.25} />
        </mesh>
      ))}
    </group>
  );
}
