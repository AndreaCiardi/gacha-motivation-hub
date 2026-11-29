import { Edges } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { gachaAudio } from "@/gacha/audio";
import { RARITY_META } from "@/gacha/types";
import { CAPSULE_RADIUS, generateDomeCapsules } from "./capsuleLayout";

export interface MachineAnimRef {
  knobAngle: number;
  shakeAmount: number;
  shakeTime: number;
  flapAngle: number;
}

export interface GachaMachineProps {
  animRef: React.RefObject<MachineAnimRef>;
  knobEnabled: boolean;
  reducedMotion: boolean;
  onKnobActivate: () => void;
  theme?: "light" | "dark";
}

const LIGHT_PALETTE = {
  body: "#F9F7F2",
  accent: "#ECEAE4",
  recess: "#1E1E1D",
  line: "#141414",
  knobDisabled: "#DDDAD3",
  dome: "#FAF8F4",
  topCap: "#FFFFFF",
} as const;

const DARK_PALETTE = {
  body: "#1E2433",
  accent: "#272F42",
  recess: "#0B0E17",
  line: "#64748B",
  knobDisabled: "#171C28",
  dome: "#2A3347",
  topCap: "#272F42",
} as const;

const DRAG_THRESHOLD_PX = 5;

export function GachaMachine({
  animRef,
  knobEnabled,
  reducedMotion,
  onKnobActivate,
  theme = "light",
}: GachaMachineProps) {
  const palette = theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
  const BODY_COLOR = palette.body;
  const ACCENT_SURFACE = palette.accent;
  const DARK_RECESS = palette.recess;
  const LINE_COLOR = palette.line;
  const knobGroupRef = useRef<THREE.Group>(null);
  const flapGroupRef = useRef<THREE.Group>(null);
  const lowerInstRef = useRef<THREE.InstancedMesh>(null);
  const upperInstRef = useRef<THREE.InstancedMesh>(null);
  const seamInstRef = useRef<THREE.InstancedMesh>(null);

  const [knobHovered, setKnobHovered] = useState(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const hoverWiggleRef = useRef(0);

  const domeCapsules = useMemo(() => generateDomeCapsules(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seamGeometry = useMemo(() => {
    const geo = new THREE.TorusGeometry(CAPSULE_RADIUS * 1.005, 0.008, 6, 18);
    geo.rotateX(Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      seamGeometry.dispose();
    };
  }, [seamGeometry]);

  // Populate static instance colors & initial transforms
  useEffect(() => {
    const lower = lowerInstRef.current;
    const upper = upperInstRef.current;
    const seam = seamInstRef.current;
    if (!lower || !upper || !seam) return;

    const color = new THREE.Color();
    domeCapsules.forEach((slot, i) => {
      dummy.position.set(slot.x, slot.y, slot.z);
      dummy.rotation.set(slot.rx, slot.ry, slot.rz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();

      lower.setMatrixAt(i, dummy.matrix);
      upper.setMatrixAt(i, dummy.matrix);
      seam.setMatrixAt(i, dummy.matrix);

      color.set(RARITY_META[slot.rarity].hex);
      lower.setColorAt(i, color);
    });

    lower.instanceMatrix.needsUpdate = true;
    upper.instanceMatrix.needsUpdate = true;
    seam.instanceMatrix.needsUpdate = true;
    if (lower.instanceColor) lower.instanceColor.needsUpdate = true;
  }, [domeCapsules, dummy]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.cursor = knobHovered && knobEnabled ? "pointer" : "auto";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [knobHovered, knobEnabled]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const anim = animRef.current;

    // Hover invitation angle
    const targetHover = knobHovered && knobEnabled && !reducedMotion ? -0.22 : 0;
    hoverWiggleRef.current += (targetHover - hoverWiggleRef.current) * (1 - Math.exp(-12 * dt));

    if (knobGroupRef.current) {
      knobGroupRef.current.rotation.z = -(anim.knobAngle) + hoverWiggleRef.current;
    }

    if (flapGroupRef.current) {
      flapGroupRef.current.rotation.x = -anim.flapAngle;
    }

    // Vibrate dome capsules only when shaking
    if (anim.shakeAmount > 0.001 && !reducedMotion) {
      const lower = lowerInstRef.current;
      const upper = upperInstRef.current;
      const seam = seamInstRef.current;
      if (lower && upper && seam) {
        const t = anim.shakeTime;
        const amp = anim.shakeAmount * 0.048;
        for (let i = 0; i < domeCapsules.length; i++) {
          const slot = domeCapsules[i]!;
          const phase = slot.phaseOffset;
          const ox = Math.sin(t * 28 + phase) * amp;
          const oy = Math.abs(Math.cos(t * 24 + phase * 1.3)) * amp * 1.25;
          const oz = Math.cos(t * 26 + phase * 0.7) * amp;
          dummy.position.set(slot.x + ox, slot.y + oy, slot.z + oz);
          dummy.rotation.set(
            slot.rx + Math.sin(t * 16 + phase) * amp * 4,
            slot.ry + Math.cos(t * 14 + phase) * amp * 4,
            slot.rz,
          );
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          lower.setMatrixAt(i, dummy.matrix);
          upper.setMatrixAt(i, dummy.matrix);
          seam.setMatrixAt(i, dummy.matrix);
        }
        lower.instanceMatrix.needsUpdate = true;
        upper.instanceMatrix.needsUpdate = true;
        seam.instanceMatrix.needsUpdate = true;
      }
    }
  });

  const handleKnobPointerOver = () => {
    if (!knobEnabled) return;
    setKnobHovered(true);
    gachaAudio.playHover();
  };

  const handleKnobPointerOut = () => {
    setKnobHovered(false);
    pointerStartRef.current = null;
  };

  const handleKnobPointerDown = (e: { clientX: number; clientY: number; stopPropagation: () => void }) => {
    if (!knobEnabled) return;
    e.stopPropagation();
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleKnobPointerUp = (e: { clientX: number; clientY: number; stopPropagation: () => void }) => {
    if (!knobEnabled || !pointerStartRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    pointerStartRef.current = null;
    if (Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) {
      onKnobActivate();
    }
  };

  const knobRingScale = knobHovered && knobEnabled ? 1.065 : 1.032;

  return (
    <group name="GachaMachine" position={[0, -1.45, 0]}>
      {/* Body: 2 x 1.6 x 1.2 */}
      <group name="Body">
        <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 1.6, 1.2]} />
          <meshStandardMaterial color={BODY_COLOR} roughness={0.92} metalness={0.0} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
        {/* Subtle plinth collar at base */}
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <boxGeometry args={[2.06, 0.08, 1.26]} />
          <meshStandardMaterial color={ACCENT_SURFACE} roughness={0.92} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
        {/* Collar frame separating Body and Dome */}
        <mesh position={[0, 1.61, 0]}>
          <boxGeometry args={[1.9, 0.04, 1.16]} />
          <meshStandardMaterial color={ACCENT_SURFACE} roughness={0.92} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
      </group>

      {/* Dome: transparent cubic showcase 1.8 x 1.6 x 1.1 (simple transparency, no transmission) */}
      <group name="Dome" position={[0, 2.42, 0]}>
        <mesh renderOrder={3}>
          <boxGeometry args={[1.8, 1.6, 1.1]} />
          <meshStandardMaterial
            color="#FFFFFF"
            transparent
            opacity={0.14}
            roughness={0.25}
            depthWrite={false}
          />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
      </group>

      {/* Capsules: 36 precalculated capsules inside Dome using InstancedMesh */}
      <group name="Capsules">
        <instancedMesh ref={lowerInstRef} args={[undefined, undefined, domeCapsules.length]} castShadow>
          <sphereGeometry args={[CAPSULE_RADIUS, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          <meshStandardMaterial color={palette.topCap} roughness={0.62} metalness={0.08} />
        </instancedMesh>
        <instancedMesh ref={upperInstRef} args={[undefined, undefined, domeCapsules.length]}>
          <sphereGeometry args={[CAPSULE_RADIUS * 1.005, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial
            color={palette.dome}
            transparent
            opacity={0.48}
            roughness={0.3}
            depthWrite={false}
          />
        </instancedMesh>
        <instancedMesh
          ref={seamInstRef}
          args={[seamGeometry, undefined, domeCapsules.length]}
        >
          <meshStandardMaterial color={LINE_COLOR} roughness={0.9} />
        </instancedMesh>
      </group>

      {/* Top: flat overhanging lid */}
      <group name="Top" position={[0, 3.29, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.06, 0.14, 1.28]} />
          <meshStandardMaterial color={ACCENT_SURFACE} roughness={0.9} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
        {/* Minimal lock cap centered on lid */}
        <mesh position={[0, 0.095, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.05, 24]} />
          <meshStandardMaterial color={BODY_COLOR} roughness={0.85} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
      </group>

      {/* CoinPlate: decorative plate with coin slot */}
      <group name="CoinPlate" position={[0.62, 1.12, 0.61]}>
        <mesh>
          <boxGeometry args={[0.38, 0.48, 0.04]} />
          <meshStandardMaterial color={ACCENT_SURFACE} roughness={0.88} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
        {/* Coin slot */}
        <mesh position={[0, 0.03, 0.025]}>
          <boxGeometry args={[0.045, 0.22, 0.015]} />
          <meshStandardMaterial color={DARK_RECESS} roughness={0.95} />
        </mesh>
      </group>

      {/* Knob: cylindrical disc + bar grip, centered pivot, oversized invisible hitbox */}
      <group name="Knob" position={[-0.08, 1.05, 0.62]}>
        {/* Backing plate ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.34, 0.34, 0.035, 32]} />
          <meshStandardMaterial color={ACCENT_SURFACE} roughness={0.88} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
        {/* Thin dark silhouette ring behind backing plate */}
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[knobRingScale, 1, knobRingScale]} position={[0, 0, -0.004]}>
          <cylinderGeometry args={[0.34, 0.34, 0.032, 32]} />
          <meshBasicMaterial color={LINE_COLOR} />
        </mesh>

        {/* Rotating dial + bar */}
        <group ref={knobGroupRef} position={[0, 0, 0.045]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.26, 0.08, 32]} />
            <meshStandardMaterial
              color={knobEnabled ? BODY_COLOR : palette.knobDisabled}
              roughness={0.85}
            />
            <Edges threshold={15} color={LINE_COLOR} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[knobRingScale, 1, knobRingScale]} position={[0, 0, -0.004]}>
            <cylinderGeometry args={[0.26, 0.26, 0.075, 32]} />
            <meshBasicMaterial color={LINE_COLOR} />
          </mesh>
          {/* Bar handle */}
          <mesh position={[0, 0, 0.08]} castShadow>
            <boxGeometry args={[0.46, 0.1, 0.11]} />
            <meshStandardMaterial
              color={knobEnabled ? BODY_COLOR : palette.knobDisabled}
              roughness={0.85}
            />
            <Edges threshold={15} color={LINE_COLOR} />
          </mesh>
        </group>

        {/* Oversized invisible hitbox for effortless clicking */}
        <mesh
          position={[0, 0, 0.1]}
          rotation={[Math.PI / 2, 0, 0]}
          onPointerOver={handleKnobPointerOver}
          onPointerOut={handleKnobPointerOut}
          onPointerDown={handleKnobPointerDown}
          onPointerUp={handleKnobPointerUp}
        >
          <cylinderGeometry args={[0.48, 0.48, 0.28, 20]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* Chute: recessed front opening + top-hinged Flap */}
      <group name="Chute" position={[0, 0.34, 0.56]}>
        {/* Dark cavity */}
        <mesh position={[0, 0, -0.02]}>
          <boxGeometry args={[0.64, 0.44, 0.16]} />
          <meshStandardMaterial color={DARK_RECESS} roughness={0.95} />
        </mesh>
        {/* Outer chute frame */}
        <mesh position={[0, 0.23, 0.05]}>
          <boxGeometry args={[0.7, 0.04, 0.04]} />
          <meshStandardMaterial color={ACCENT_SURFACE} roughness={0.9} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
        {/* Top-hinged Flap */}
        <group ref={flapGroupRef} name="Flap" position={[0, 0.2, 0.055]}>
          <mesh position={[0, -0.19, 0]}>
            <boxGeometry args={[0.6, 0.38, 0.025]} />
            <meshStandardMaterial color={ACCENT_SURFACE} roughness={0.85} />
            <Edges threshold={15} color={LINE_COLOR} />
          </mesh>
        </group>
      </group>

      {/* Tray: catching basin below chute */}
      <group name="Tray" position={[0, 0.09, 0.8]}>
        {/* Tray bottom */}
        <mesh receiveShadow>
          <boxGeometry args={[0.84, 0.06, 0.48]} />
          <meshStandardMaterial color={ACCENT_SURFACE} roughness={0.9} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
        {/* Front lip */}
        <mesh position={[0, 0.08, 0.22]}>
          <boxGeometry args={[0.84, 0.14, 0.04]} />
          <meshStandardMaterial color={BODY_COLOR} roughness={0.9} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
        {/* Left wall */}
        <mesh position={[-0.4, 0.08, 0]}>
          <boxGeometry args={[0.04, 0.14, 0.48]} />
          <meshStandardMaterial color={BODY_COLOR} roughness={0.9} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
        {/* Right wall */}
        <mesh position={[0.4, 0.08, 0]}>
          <boxGeometry args={[0.04, 0.14, 0.48]} />
          <meshStandardMaterial color={BODY_COLOR} roughness={0.9} />
          <Edges threshold={15} color={LINE_COLOR} />
        </mesh>
      </group>
    </group>
  );
}