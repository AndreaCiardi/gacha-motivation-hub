import {
  Environment,
  Html,
  Lightformer,
  OrbitControls,
  PerspectiveCamera,
} from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { gachaAudio } from "@/gacha/audio";
import { useGachaStore } from "@/gacha/store";
import type { MachinePhase, Rarity } from "@/gacha/types";
import { Capsule } from "./Capsule";
import { GachaMachine, type MachineAnimRef } from "./GachaMachine";

const SCENE_BG = "#F4F2ED";
const TRAY_POS = new THREE.Vector3(0, -1.16, 0.84);
const CHUTE_POS = new THREE.Vector3(0, -1.08, 0.48);
const DRAG_THRESHOLD_PX = 5;

interface SceneContentProps {
  reducedMotion: boolean;
  onFlash: (rarity: Rarity | null) => void;
  onFirstFrame: () => void;
}

function steppedKnobAngle(tNorm: number): number {
  // 4 stepped mechanical clicks across 0..1 -> 0..2PI
  const steps = 4;
  const scaled = Math.max(0, Math.min(1, tNorm)) * steps;
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const easedFrac = frac < 0.72 ? Math.pow(frac / 0.72, 2.2) : 1;
  return ((Math.min(idx, steps - 1) + easedFrac) / steps) * Math.PI * 2;
}

function GroundContactShadow() {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
    grad.addColorStop(0, "rgba(20, 20, 20, 0.16)");
    grad.addColorStop(0.55, "rgba(20, 20, 20, 0.07)");
    grad.addColorStop(1, "rgba(20, 20, 20, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  if (!texture) return null;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.46, 0.08]}>
      <planeGeometry args={[4.4, 3.4]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

function SceneContent({ reducedMotion, onFlash, onFirstFrame }: SceneContentProps) {
  const phase = useGachaStore((s) => s.phase);
  const activeQuote = useGachaStore((s) => s.activeQuote);
  const collectionLength = useGachaStore((s) => s.collection.length);
  const startDispense = useGachaStore((s) => s.startDispense);
  const finishDispense = useGachaStore((s) => s.finishDispense);
  const startOpening = useGachaStore((s) => s.startOpening);
  const finishOpening = useGachaStore((s) => s.finishOpening);

  const { camera, size } = useThree();
  const readyFiredRef = useRef(false);

  const animRef = useRef<MachineAnimRef>({
    knobAngle: 0,
    shakeAmount: 0,
    shakeTime: 0,
    flapAngle: 0,
  });

  const capsuleGroupRef = useRef<THREE.Group>(null);
  const openProgressRef = useRef(0);
  const phaseElapsedRef = useRef(0);
  const lastPhaseRef = useRef<MachinePhase>(phase);
  const clickStepFiredRef = useRef(-1);
  const bounceFiredRef = useRef(0);
  const popFiredRef = useRef(false);
  const capsulePointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const [capsuleHovered, setCapsuleHovered] = useState(false);

  // Scratch vectors to avoid per-frame allocations
  const targetFrontPos = useRef(new THREE.Vector3());
  const camDir = useRef(new THREE.Vector3());

  // Adjust camera distance slightly on narrow viewports so full machine stays framed
  useEffect(() => {
    const isNarrow = size.width < 1024;
    const desiredZ = isNarrow ? 13.0 : 9.8;
    const desiredY = isNarrow ? 1.55 : 1.4;
    camera.position.set(0, desiredY, desiredZ);
    camera.lookAt(0, 0.02, 0);
  }, [camera, size.width]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (capsuleHovered && phase === "capsuleReady") {
      document.body.style.cursor = "pointer";
      return () => {
        document.body.style.cursor = "auto";
      };
    }
    return undefined;
  }, [capsuleHovered, phase]);

  useFrame((state, delta) => {
    if (!readyFiredRef.current) {
      readyFiredRef.current = true;
      onFirstFrame();
    }

    const dt = Math.min(delta, 0.05);

    if (lastPhaseRef.current !== phase) {
      lastPhaseRef.current = phase;
      phaseElapsedRef.current = 0;
      clickStepFiredRef.current = -1;
      bounceFiredRef.current = 0;
      popFiredRef.current = false;
      if (phase === "available" || phase === "used" || phase === "allCollected") {
        animRef.current.knobAngle = 0;
        animRef.current.shakeAmount = 0;
        animRef.current.flapAngle = 0;
        openProgressRef.current = 0;
        onFlash(null);
      }
    }

    phaseElapsedRef.current += dt;
    const elapsed = phaseElapsedRef.current;
    const anim = animRef.current;

    if (phase === "dispensing") {
      const speedMult = reducedMotion ? 3.2 : 1;
      const t = elapsed * speedMult;

      // 0..0.9s: Knob rotates 360° in 4 snaps
      if (t <= 0.9) {
        const norm = t / 0.9;
        anim.knobAngle = steppedKnobAngle(norm);
        const stepIdx = Math.min(3, Math.floor(norm * 4));
        if (stepIdx > clickStepFiredRef.current) {
          clickStepFiredRef.current = stepIdx;
          gachaAudio.playKnobClick(stepIdx);
        }
      } else {
        anim.knobAngle = Math.PI * 2;
      }

      // 0.4..1.0s (600ms): Capsules shake inside dome
      if (t >= 0.4 && t <= 1.0) {
        const shakeNorm = (t - 0.4) / 0.6;
        anim.shakeAmount = Math.sin(shakeNorm * Math.PI);
        anim.shakeTime = t;
      } else {
        anim.shakeAmount = 0;
      }

      // 1.0..1.9s (900ms): Flap opens, capsule drops into tray with 2 bounces
      if (t >= 1.0 && t <= 1.9) {
        const dropNorm = (t - 1.0) / 0.9;
        anim.flapAngle = dropNorm < 0.45 ? Math.sin((dropNorm / 0.45) * Math.PI) * 0.85 : 0;

        if (capsuleGroupRef.current) {
          const z = THREE.MathUtils.lerp(CHUTE_POS.z, TRAY_POS.z, Math.min(1, dropNorm * 1.4));
          let y = TRAY_POS.y;
          if (dropNorm < 0.46) {
            const p = dropNorm / 0.46;
            y = THREE.MathUtils.lerp(CHUTE_POS.y, TRAY_POS.y, p * p);
          } else if (dropNorm < 0.76) {
            if (bounceFiredRef.current < 1) {
              bounceFiredRef.current = 1;
              gachaAudio.playBounce(0);
            }
            const p = (dropNorm - 0.46) / 0.3;
            y = TRAY_POS.y + Math.sin(p * Math.PI) * 0.24;
          } else {
            if (bounceFiredRef.current < 2) {
              bounceFiredRef.current = 2;
              gachaAudio.playBounce(1);
            }
            const p = (dropNorm - 0.76) / 0.24;
            y = TRAY_POS.y + Math.sin(p * Math.PI) * 0.085;
          }
          capsuleGroupRef.current.visible = true;
          capsuleGroupRef.current.position.set(0, y, z);
          capsuleGroupRef.current.rotation.set(dropNorm * Math.PI * 1.6, dropNorm * 1.1, 0);
          capsuleGroupRef.current.scale.setScalar(1);
        }
      } else if (t < 1.0 && capsuleGroupRef.current) {
        capsuleGroupRef.current.visible = false;
      } else if (t > 1.9) {
        anim.flapAngle = 0;
        if (capsuleGroupRef.current) {
          capsuleGroupRef.current.visible = true;
          capsuleGroupRef.current.position.copy(TRAY_POS);
          capsuleGroupRef.current.rotation.set(0, 0.3, 0);
        }
      }

      if (t >= 1.95) {
        finishDispense();
      }
    } else if (phase === "capsuleReady") {
      if (capsuleGroupRef.current) {
        capsuleGroupRef.current.visible = true;
        const pulse = reducedMotion ? 1 : 1 + Math.sin(state.clock.elapsedTime * 4.2) * 0.055;
        capsuleGroupRef.current.position.set(
          TRAY_POS.x,
          TRAY_POS.y + (reducedMotion ? 0 : Math.abs(Math.sin(state.clock.elapsedTime * 2.1)) * 0.03),
          TRAY_POS.z,
        );
        capsuleGroupRef.current.scale.setScalar(pulse);
        capsuleGroupRef.current.rotation.y += dt * (reducedMotion ? 0 : 0.7);
      }
    } else if (phase === "opening" && activeQuote) {
      const isLegendary = activeQuote.rarity === "legendary";
      const totalDur = reducedMotion ? 0.45 : isLegendary ? 2.2 : 1.2;
      const norm = Math.min(1, elapsed / totalDur);

      // Compute showcase point right in front of the active camera
      camera.getWorldDirection(camDir.current);
      targetFrontPos.current
        .copy(camera.position)
        .addScaledVector(camDir.current, 3.0)
        .add(new THREE.Vector3(0, -0.05, 0));

      if (capsuleGroupRef.current) {
        capsuleGroupRef.current.visible = true;
        const moveT = Math.min(1, norm / 0.38);
        const easedMove = 1 - Math.pow(1 - moveT, 3);
        capsuleGroupRef.current.position.lerpVectors(TRAY_POS, targetFrontPos.current, easedMove);
        capsuleGroupRef.current.scale.setScalar(THREE.MathUtils.lerp(1, 1.85, easedMove));

        // Tremble before opening (skipped under prefers-reduced-motion)
        if (!reducedMotion && norm >= 0.35 && norm < 0.66) {
          const shakeIntensity = ((norm - 0.35) / 0.31) * 0.06;
          capsuleGroupRef.current.position.x += Math.sin(elapsed * 55) * shakeIntensity;
          capsuleGroupRef.current.position.y += Math.cos(elapsed * 49) * shakeIntensity * 0.7;
        }

        capsuleGroupRef.current.lookAt(camera.position);

        if (norm >= 0.64) {
          if (!popFiredRef.current) {
            popFiredRef.current = true;
            gachaAudio.playPop();
            if (!reducedMotion) {
              onFlash(activeQuote.rarity);
            }
          }
          const openT = Math.min(1, (norm - 0.64) / 0.28);
          openProgressRef.current = 1 - Math.pow(1 - openT, 3);
        }
      }

      if (norm >= 1) {
        openProgressRef.current = 1;
        onFlash(null);
        finishOpening();
      }
    } else if (phase === "revealed" && activeQuote && capsuleGroupRef.current) {
      capsuleGroupRef.current.visible = true;
      openProgressRef.current = 1;
      camera.getWorldDirection(camDir.current);
      targetFrontPos.current
        .copy(camera.position)
        .addScaledVector(camDir.current, 3.3)
        .add(new THREE.Vector3(0, 0.35, 0));
      capsuleGroupRef.current.position.lerp(targetFrontPos.current, 1 - Math.exp(-6 * dt));
      capsuleGroupRef.current.scale.setScalar(1.6);
      capsuleGroupRef.current.lookAt(camera.position);
    } else if (capsuleGroupRef.current) {
      capsuleGroupRef.current.visible = false;
    }
  });

  const showCapsule =
    activeQuote !== null &&
    (phase === "dispensing" ||
      phase === "capsuleReady" ||
      phase === "opening" ||
      phase === "revealed");

  const showRarityEffects =
    activeQuote !== null && (phase === "opening" || phase === "revealed");

  const enableBloom =
    !reducedMotion &&
    activeQuote !== null &&
    (activeQuote.rarity === "epic" || activeQuote.rarity === "legendary") &&
    (phase === "opening" || phase === "revealed");

  const handleCapsulePointerDown = (e: {
    clientX: number;
    clientY: number;
    stopPropagation: () => void;
  }) => {
    if (phase !== "capsuleReady") return;
    e.stopPropagation();
    capsulePointerStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleCapsulePointerUp = (e: {
    clientX: number;
    clientY: number;
    stopPropagation: () => void;
  }) => {
    if (phase !== "capsuleReady" || !capsulePointerStartRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - capsulePointerStartRef.current.x;
    const dy = e.clientY - capsulePointerStartRef.current.y;
    capsulePointerStartRef.current = null;
    if (Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) {
      startOpening();
    }
  };

  const showFirstVisitHint = phase === "available" && collectionLength === 0;

  return (
    <>
      <color attach="background" args={[SCENE_BG]} />
      <PerspectiveCamera makeDefault position={[0, 1.4, 9.8]} fov={30} near={0.1} far={50} />

      <OrbitControls
        makeDefault
        target={[0, 0.02, 0]}
        enableZoom={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
        minAzimuthAngle={(-35 * Math.PI) / 180}
        maxAzimuthAngle={(35 * Math.PI) / 180}
        minPolarAngle={(70 * Math.PI) / 180}
        maxPolarAngle={(95 * Math.PI) / 180}
      />

      {/* Balanced studio lighting with local Lightformer Environment (no CDN HDRI) */}
      <ambientLight intensity={0.78} />
      <directionalLight position={[4.5, 7.5, 5.5]} intensity={1.15} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-4, 3, -3]} intensity={0.35} />

      <Environment resolution={128}>
        <Lightformer intensity={1.8} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} color="#FFFDF8" />
        <Lightformer intensity={1.1} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} color="#F4F2ED" />
        <Lightformer intensity={1.0} position={[6, 3, 2]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} color="#FFFFFF" />
      </Environment>

      <GachaMachine
        animRef={animRef}
        knobEnabled={phase === "available"}
        reducedMotion={reducedMotion}
        onKnobActivate={startDispense}
      />

      {/* Contextual first-visit hint anchored near the knob */}
      {showFirstVisitHint && (
        <Html position={[-0.08, 0.04, 0.82]} center zIndexRange={[10, 0]}>
          <div className="pointer-events-none flex items-center gap-2 whitespace-nowrap border border-border bg-surface px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-foreground">
            <span>Gira la manopola</span>
            <span aria-hidden="true">↓</span>
          </div>
        </Html>
      )}

      {/* Active dispensed / opening capsule */}
      <group ref={capsuleGroupRef} visible={showCapsule} position={[TRAY_POS.x, TRAY_POS.y, TRAY_POS.z]}>
        {activeQuote && (
          <Capsule
            rarity={activeQuote.rarity}
            radius={0.19}
            openProgressRef={openProgressRef}
            showEffects={showRarityEffects}
            reducedMotion={reducedMotion}
            outlineThickness={capsuleHovered && phase === "capsuleReady" ? 1.8 : 1.0}
            onPointerDown={handleCapsulePointerDown}
            onPointerUp={handleCapsulePointerUp}
            onPointerOver={() => {
              if (phase === "capsuleReady") {
                setCapsuleHovered(true);
                gachaAudio.playHover();
              }
            }}
            onPointerOut={() => {
              setCapsuleHovered(false);
              capsulePointerStartRef.current = null;
            }}
          />
        )}
        {phase === "capsuleReady" && (
          <Html position={[0, 0.36, 0]} center zIndexRange={[10, 0]}>
            <button
              type="button"
              onClick={startOpening}
              className="whitespace-nowrap border border-border bg-primary px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-primary-foreground transition-colors hover:bg-surface hover:text-foreground"
            >
              Clicca per aprire
            </button>
          </Html>
        )}
      </group>

      {/* Soft architectural ground contact shadow */}
      <GroundContactShadow />

      {/* Bloom active ONLY for Epic & Legendary during opening/reveal */}
      {enableBloom && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={1.0}
            intensity={activeQuote.rarity === "legendary" ? 0.65 : 0.38}
          />
        </EffectComposer>
      )}
    </>
  );
}

export interface GachaSceneProps {
  reducedMotion: boolean;
  onFlash: (rarity: Rarity | null) => void;
}

export default function GachaScene({ reducedMotion, onFlash }: GachaSceneProps) {
  const markSceneReady = useGachaStore((s) => s.markSceneReady);
  const [tabVisible, setTabVisible] = useState(true);
  const [domReady, setDomReady] = useState(false);

  useEffect(() => {
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const handleFirstFrame = () => {
    setDomReady(true);
    markSceneReady();
  };

  return (
    <div
      className="fixed inset-0 h-full w-full"
      data-scene-ready={domReady ? "true" : undefined}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        frameloop={tabVisible ? "always" : "demand"}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
      >
        <SceneContent
          reducedMotion={reducedMotion}
          onFlash={onFlash}
          onFirstFrame={handleFirstFrame}
        />
      </Canvas>
    </div>
  );
}