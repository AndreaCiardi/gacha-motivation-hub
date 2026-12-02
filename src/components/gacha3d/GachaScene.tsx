import { Environment, Html, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";

import { gachaAudio } from "@/gacha/audio";
import { useGachaStore } from "@/gacha/store";
import type { MachinePhase, Rarity } from "@/gacha/types";
import { WoodMachine, type MachineAnimRef } from "./WoodMachine";
import { BOWL_POS, buildMarblePath, RARITY_COLOR, TOWER_POS, TOWER_YAW } from "./woodData";

const MARBLE_RADIUS = 0.2;
const BOWL_SCALE = 2.1;
const REST = new THREE.Vector3(BOWL_POS.x, 0.56, BOWL_POS.z);
const SHOWCASE = new THREE.Vector3(BOWL_POS.x, 1.3, BOWL_POS.z);
const GEAR_TIME = 2;
const ROLL_START = 1.5;
const ROLL_TIME = 9.8;
const SETTLE_TIME = 2;
const PARTICLES = 46;

interface SceneProps {
  reducedMotion: boolean;
  onFlash: (rarity: Rarity | null) => void;
  theme?: "light" | "dark";
}

interface DragState {
  azimuth: number;
  startX: number;
  startAzimuth: number;
  active: boolean;
  blocked: boolean;
}

// Projected size of the whole composition, in scene units
const SCENE_CENTER_X = 0.33;
const SCENE_CENTER_Y = 2.19;
const SCENE_HEIGHT = 5.3;

/** Where the camera should look and how much it should see, for this window. */
function frameScene(width: number, height: number, panelOpen: boolean) {
  const narrow = width < 1024;
  const top = narrow ? 140 : 48;
  const bottom = 150;
  const aspect = width / height;
  const free = Math.max(160, height - top - bottom);
  let halfHeight = Math.max((narrow ? 4.8 : 6.15) / aspect, (SCENE_HEIGHT * height) / (2 * free));
  const centerPx = (top + height - bottom) / 2;
  let x = narrow ? 0.55 : 0;

  // Desktop with an open side panel: keep the whole track in the space left of it
  if (panelOpen && !narrow) {
    const room = width - 32 - (width - 64) / 3 - 32;
    halfHeight = Math.max(halfHeight, (11.8 * height) / (2 * room));
    x = SCENE_CENTER_X + (width / 2 - (16 + room / 2)) * ((2 * halfHeight) / height);
  }

  const y = SCENE_CENTER_Y - (height / 2 - centerPx) * ((2 * halfHeight) / height);
  return { x, y, halfHeight };
}

/** Fixed three-quarter view: the user can orbit by 20 degrees on each side. */
function CameraRig({
  drag,
  focusRef,
}: {
  drag: MutableRefObject<DragState>;
  focusRef: MutableRefObject<number>;
}) {
  const { camera, size, gl } = useThree();
  const panelOpen = useGachaStore((s) => s.collectionOpen || s.howItWorksOpen);
  const current = useRef<{
    azimuth: number;
    focus: number;
    x: number;
    y: number;
    halfHeight: number;
  } | null>(null);

  useEffect(() => {
    const el = gl.domElement;
    const down = (e: PointerEvent) => {
      const d = drag.current;
      if (d.blocked) return;
      d.active = true;
      d.startX = e.clientX;
      d.startAzimuth = d.azimuth;
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d.active) return;
      const limit = (20 * Math.PI) / 180;
      d.azimuth = THREE.MathUtils.clamp(
        d.startAzimuth - (e.clientX - d.startX) * 0.0025,
        -limit,
        limit,
      );
    };
    const up = () => {
      drag.current.active = false;
      drag.current.blocked = false;
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [drag, gl]);

  useFrame((_, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    const goal = frameScene(size.width, size.height, panelOpen);
    const c = (current.current ??= { azimuth: 0, focus: 0, ...goal });
    const k = 1 - Math.exp(-5 * Math.min(delta, 0.05));
    c.azimuth += (drag.current.azimuth - c.azimuth) * k;
    c.focus += (focusRef.current - c.focus) * k * 0.6;
    c.x += (goal.x - c.x) * k;
    c.y += (goal.y - c.y) * k;
    c.halfHeight += (goal.halfHeight - c.halfHeight) * k;

    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(c.halfHeight / 26));
    if (Math.abs(cam.fov - fov) > 0.001) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const elevation = (13 * Math.PI) / 180;
    const distance = 26 - Math.abs(c.focus) * 0.5;
    const target = new THREE.Vector3(c.x + c.focus, c.y, 0);
    cam.position.set(
      target.x + Math.sin(c.azimuth) * Math.cos(elevation) * distance,
      target.y + Math.sin(elevation) * distance,
      target.z + Math.cos(c.azimuth) * Math.cos(elevation) * distance,
    );
    cam.lookAt(target);
  });
  return null;
}

function Studio({ dark }: { dark: boolean }) {
  return (
    <>
      <hemisphereLight args={dark ? ["#C4D2F5", "#4A4F66", 0.95] : ["#FFF8EE", "#BFAE98", 0.9]} />
      <directionalLight
        position={[-8, 10, 7]}
        color="#FFEBD0"
        intensity={dark ? 2.3 : 2.1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={8}
        shadow-camera-bottom={-6}
        shadow-radius={5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight
        position={[8, 4, 6]}
        color={dark ? "#8FA8E8" : "#E6EEFF"}
        intensity={dark ? 0.7 : 0.5}
      />
      {/* Cool rim light, so the wood does not melt into the night background */}
      {dark && <directionalLight position={[3, 6, -8]} color="#9DB4FF" intensity={1.4} />}
      <Environment resolution={256} environmentIntensity={dark ? 0.35 : 0.45}>
        <Lightformer
          intensity={3}
          position={[-6, 5, 4]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[6, 6, 1]}
          color="#FFF1DE"
        />
        <Lightformer
          intensity={1.2}
          position={[7, 2, 3]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[5, 5, 1]}
          color="#EAF0FF"
        />
        <Lightformer
          intensity={1.5}
          position={[0, 8, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[8, 8, 1]}
        />
      </Environment>
      {/* Invisible floor that only receives the shadows */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 30]} />
        <shadowMaterial transparent opacity={dark ? 0.45 : 0.13} />
      </mesh>
    </>
  );
}

function SceneContent({
  reducedMotion,
  onFlash,
  onFirstFrame,
  theme = "light",
}: SceneProps & { onFirstFrame: () => void }) {
  const phase = useGachaStore((s) => s.phase);
  const activeQuote = useGachaStore((s) => s.activeQuote);
  const collectionLength = useGachaStore((s) => s.collection.length);
  const startDispense = useGachaStore((s) => s.startDispense);
  const finishDispense = useGachaStore((s) => s.finishDispense);
  const startOpening = useGachaStore((s) => s.startOpening);
  const finishOpening = useGachaStore((s) => s.finishOpening);

  const path = useMemo(() => buildMarblePath(), []);
  const anim = useRef<MachineAnimRef>({ gearAngle: 0, shake: 0 });
  const drag = useRef<DragState>({
    azimuth: 0,
    startX: 0,
    startAzimuth: 0,
    active: false,
    blocked: false,
  });
  const focus = useRef(0);
  const marble = useRef<THREE.Group>(null);
  const top = useRef<THREE.Group>(null);
  const bottom = useRef<THREE.Group>(null);
  const particles = useRef<THREE.InstancedMesh>(null);
  const elapsed = useRef(0);
  const lastPhase = useRef<MachinePhase | null>(null);
  const flags = useRef({ step: -1, rolled: false, bounce: 0, popped: false, ready: false });
  const burst = useRef(10);
  const [gearHovered, setGearHovered] = useState(false);

  const color = activeQuote ? RARITY_COLOR[activeQuote.rarity] : RARITY_COLOR.common;
  const metal = activeQuote?.rarity === "legendary" ? 0.9 : 0;

  const seeds = useMemo(
    () =>
      Array.from({ length: PARTICLES }, (_, i) => ({
        angle: i * 2.39996,
        speed: 0.9 + ((i * 37) % 17) / 14,
        lift: 1.2 + ((i * 53) % 23) / 12,
        size: 0.025 + ((i * 29) % 11) / 300,
      })),
    [],
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (!gearHovered || phase !== "available") return;
    document.body.style.cursor = "pointer";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [gearHovered, phase]);

  useFrame((state, delta) => {
    const f = flags.current;
    if (!f.ready) {
      f.ready = true;
      onFirstFrame();
    }
    const dt = Math.min(delta, 0.05);
    if (lastPhase.current !== phase) {
      if (lastPhase.current === "dispensing") gachaAudio.stopRoll();
      lastPhase.current = phase;
      elapsed.current = 0;
      f.step = -1;
      f.rolled = false;
      f.bounce = 0;
      f.popped = false;
      anim.current.shake = 0;
      if (phase !== "opening" && phase !== "revealed") onFlash(null);
    }
    elapsed.current += dt;
    const t = elapsed.current * (reducedMotion && phase === "dispensing" ? 10 : 1);
    focus.current = 0;

    const m = marble.current;
    const upper = top.current;
    const lower = bottom.current;
    if (!m || !upper || !lower) return;

    const closed = () => {
      upper.position.set(0, 0, 0);
      upper.rotation.set(0, 0, 0);
      lower.rotation.set(0, 0, 0);
    };
    const opened = (k: number) => {
      upper.position.set(0.36 * k, 0.2 * k, -0.04 * k);
      upper.rotation.set(0, 0, -1.9 * k);
      lower.rotation.set(0.25 * k, 0, 0.3 * k);
    };

    // Particle burst after the capsule pops
    burst.current += dt;
    const p = particles.current;
    if (p) {
      const life = burst.current;
      p.visible = life < 1.8 && !reducedMotion;
      if (p.visible) {
        seeds.forEach((s, i) => {
          dummy.position.set(
            SHOWCASE.x + Math.cos(s.angle) * s.speed * life,
            SHOWCASE.y + s.lift * life - 1.6 * life * life,
            SHOWCASE.z + Math.sin(s.angle) * s.speed * life * 0.5,
          );
          dummy.scale.setScalar(s.size * Math.max(0, 1 - life / 1.8));
          dummy.updateMatrix();
          p.setMatrixAt(i, dummy.matrix);
        });
        p.instanceMatrix.needsUpdate = true;
      }
    }

    if (phase === "available" || phase === "loading") {
      m.visible = false;
      anim.current.gearAngle = gearHovered ? Math.sin(state.clock.elapsedTime * 6) * 0.08 : 0;
    } else if (phase === "dispensing") {
      if (t <= GEAR_TIME) {
        const n = t / GEAR_TIME;
        const step = Math.min(3, Math.floor(n * 4));
        anim.current.gearAngle = ((step + Math.min(1, ((n * 4) % 1) / 0.7)) / 4) * Math.PI * 2;
        if (step > f.step) {
          f.step = step;
          gachaAudio.playKnobClick(step);
        }
      } else {
        anim.current.gearAngle = Math.PI * 2;
      }
      anim.current.shake = t > 0.35 && t < 1.2 ? 1 : 0;

      if (t < ROLL_START) {
        m.visible = false;
      } else if (t < ROLL_START + ROLL_TIME) {
        if (!f.rolled) {
          f.rolled = true;
          if (!reducedMotion) gachaAudio.playRoll(ROLL_TIME);
        }
        const n = (t - ROLL_START) / ROLL_TIME;
        // Gentle acceleration down the spiral, braking just before the bowl
        const u = THREE.MathUtils.clamp(0.55 * n + 0.45 * n * n * (3 - 2 * n), 0, 1);
        m.visible = true;
        closed();
        path.getPointAt(u, m.position);
        m.scale.setScalar(1);
        m.rotation.set(u * 38, 0.4, -u * 29);
        if (!reducedMotion) focus.current = m.position.x * 0.14;
      } else {
        const n = Math.min(1, (t - ROLL_START - ROLL_TIME) / SETTLE_TIME);
        if (f.bounce < 1) {
          f.bounce = 1;
          gachaAudio.playBounce(0);
        }
        if (n > 0.6 && f.bounce < 2) {
          f.bounce = 2;
          gachaAudio.playBounce(1);
        }
        m.visible = true;
        closed();
        path.getPointAt(1, m.position).lerp(REST, n);
        m.position.y += Math.abs(Math.sin(n * Math.PI * 2)) * 0.35 * (1 - n);
        m.scale.setScalar(THREE.MathUtils.lerp(1, BOWL_SCALE, n));
        m.rotation.set(0, 0.4, 0);
        if (n >= 1) finishDispense();
      }
    } else if (phase === "capsuleReady") {
      m.visible = true;
      closed();
      m.position.copy(REST);
      const pulse = reducedMotion ? 1 : 1 + Math.sin(state.clock.elapsedTime * 4) * 0.04;
      m.scale.setScalar(BOWL_SCALE * pulse);
      m.rotation.set(0, 0.4, 0);
    } else if (phase === "opening" && activeQuote) {
      const total = reducedMotion ? 0.45 : activeQuote.rarity === "legendary" ? 2.2 : 1.3;
      const n = Math.min(1, elapsed.current / total);
      const rise = 1 - Math.pow(1 - Math.min(1, n / 0.4), 3);
      m.visible = true;
      m.position.lerpVectors(REST, SHOWCASE, rise);
      m.scale.setScalar(BOWL_SCALE * (1 + rise * 0.25));
      if (!reducedMotion && n > 0.35 && n < 0.65)
        m.position.x += Math.sin(elapsed.current * 55) * 0.05;
      if (n >= 0.64) {
        if (!f.popped) {
          f.popped = true;
          burst.current = 0;
          gachaAudio.playPop();
          if (!reducedMotion) onFlash(activeQuote.rarity);
        }
        opened(1 - Math.pow(1 - Math.min(1, (n - 0.64) / 0.3), 3));
      }
      if (n >= 1) {
        onFlash(null);
        finishOpening();
      }
    } else if (activeQuote) {
      // revealed, used, allCollected: the opened capsule rests in the bowl
      m.visible = true;
      m.position.lerp(REST, 1 - Math.exp(-6 * dt));
      m.scale.setScalar(THREE.MathUtils.damp(m.scale.x, BOWL_SCALE, 6, dt));
      m.rotation.set(0, 0, 0);
      opened(1);
    } else {
      m.visible = false;
    }
  });

  const canTurn = phase === "available";

  // Pressing the gear and releasing (a click, or a circular drag) turns the crank.
  const onGearDown = (e: ThreeEvent<PointerEvent>) => {
    if (!canTurn) return;
    e.stopPropagation();
    drag.current.blocked = true;
    drag.current.active = false;
    const release = (event: PointerEvent) => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      if (event.type === "pointerup") startDispense();
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
  };

  return (
    <>
      <CameraRig drag={drag} focusRef={focus} />
      <Studio dark={theme === "dark"} />
      <WoodMachine animRef={anim} />

      {/* Generous invisible hit area over the crank */}
      <group position={TOWER_POS} rotation={[0, TOWER_YAW, 0]}>
        <mesh
          position={[-0.2, 0.85, 1.4]}
          onPointerDown={onGearDown}
          onPointerOver={() => {
            if (!canTurn) return;
            setGearHovered(true);
            gachaAudio.playHover();
          }}
          onPointerOut={() => setGearHovered(false)}
        >
          <sphereGeometry args={[0.75, 16, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {canTurn && collectionLength === 0 && (
          <Html position={[-0.45, 1.5, 1.3]} center zIndexRange={[10, 0]}>
            <div className="pointer-events-none flex items-center gap-2 whitespace-nowrap border border-border bg-surface px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-foreground">
              <span>Gira l'ingranaggio</span>
              <span aria-hidden="true">↓</span>
            </div>
          </Html>
        )}
      </group>

      {/* The marble of the day: two wooden halves */}
      <group
        ref={marble}
        visible={false}
        onClick={(e) => {
          if (phase !== "capsuleReady" || e.delta > 5) return;
          e.stopPropagation();
          startOpening();
        }}
        onPointerOver={() => {
          if (phase !== "capsuleReady") return;
          document.body.style.cursor = "pointer";
          gachaAudio.playHover();
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        {[
          { ref: bottom, start: Math.PI / 2 },
          { ref: top, start: 0 },
        ].map((half, i) => (
          <group key={i} ref={half.ref}>
            <mesh castShadow>
              <sphereGeometry
                args={[MARBLE_RADIUS, 48, 24, 0, Math.PI * 2, half.start, Math.PI / 2]}
              />
              <meshPhysicalMaterial
                color={color}
                metalness={metal}
                roughness={0.22}
                clearcoat={1}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[MARBLE_RADIUS, 0.009, 10, 64]} />
              <meshStandardMaterial color="#C8935A" roughness={0.5} />
            </mesh>
          </group>
        ))}
      </group>

      {phase === "capsuleReady" && (
        <Html position={[REST.x, REST.y + 0.75, REST.z]} center zIndexRange={[10, 0]}>
          <div className="hidden lg:block">
            <button
              type="button"
              onClick={startOpening}
              className="gacha-btn-primary whitespace-nowrap"
            >
              Clicca per aprire
            </button>
          </div>
        </Html>
      )}

      <instancedMesh
        ref={particles}
        args={[undefined, undefined, PARTICLES]}
        visible={false}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} />
      </instancedMesh>
    </>
  );
}

export default function GachaScene({ reducedMotion, onFlash, theme = "light" }: SceneProps) {
  const markSceneReady = useGachaStore((s) => s.markSceneReady);
  const [tabVisible, setTabVisible] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <div
      className="fixed inset-0 h-full w-full touch-none"
      data-scene-ready={ready ? "true" : undefined}
    >
      <Canvas
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 1.75]}
        frameloop={tabVisible ? "always" : "demand"}
        camera={{ fov: 16, near: 1, far: 80, position: [0, 8, 26] }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.NeutralToneMapping,
          alpha: true,
        }}
      >
        <SceneContent
          theme={theme}
          reducedMotion={reducedMotion}
          onFlash={onFlash}
          onFirstFrame={() => {
            setReady(true);
            markSceneReady();
          }}
        />
      </Canvas>
    </div>
  );
}
