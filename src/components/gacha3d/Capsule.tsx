import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import { RARITY_META, type Rarity } from "@/gacha/types";

export interface CapsuleProps {
  rarity: Rarity;
  radius?: number;
  openProgressRef?: React.RefObject<number>;
  showEffects?: boolean;
  reducedMotion?: boolean;
  outlineThickness?: number;
  onClick?: () => void;
  onPointerDown?: (e: { clientX: number; clientY: number; stopPropagation: () => void }) => void;
  onPointerUp?: (e: { clientX: number; clientY: number; stopPropagation: () => void }) => void;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
}

const LINE_COLOR = "#141414";
const UPPER_SHELL_COLOR = "#FAF8F4";

function RarityEffects({
  rarity,
  radius,
  openProgressRef,
}: {
  rarity: Rarity;
  radius: number;
  openProgressRef?: React.RefObject<number> | undefined;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);
  const raysRef = useRef<THREE.Group>(null);

  const particles = useMemo(() => {
    const count = rarity === "legendary" ? 18 : rarity === "epic" ? 12 : 8;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      const ringRadius = radius * (rarity === "legendary" ? 2.15 : rarity === "epic" ? 1.85 : 1.55);
      const yOffset = ((i % 3) - 1) * radius * 0.45;
      return { angle, ringRadius, yOffset, scale: rarity === "legendary" ? 0.032 : 0.024 };
    });
  }, [rarity, radius]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = openProgressRef ? openProgressRef.current : 1;
    if (rootRef.current) {
      const s = Math.max(0.001, p);
      rootRef.current.visible = p > 0.05;
      rootRef.current.scale.setScalar(s);
    }
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * (rarity === "legendary" ? 1.4 : 1.0);
      groupRef.current.rotation.z += dt * 0.25;
    }
    if (raysRef.current) {
      raysRef.current.rotation.z -= dt * 0.45;
    }
  });

  const color = RARITY_META[rarity].hex;

  if (rarity === "common") return null;

  return (
    <group ref={rootRef}>
      <group ref={groupRef}>
        {particles.map((p, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(p.angle) * p.ringRadius, p.yOffset, Math.sin(p.angle) * p.ringRadius]}
          >
            <octahedronGeometry args={[p.scale, 0]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={rarity === "legendary" ? 2.1 : rarity === "epic" ? 1.6 : 1.1}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
      {rarity === "legendary" && (
        <group ref={raysRef}>
          {Array.from({ length: 8 }, (_, idx) => {
            const angle = (idx / 8) * Math.PI * 2;
            return (
              <mesh key={idx} rotation={[0, 0, angle]} position={[0, 0, -0.05]}>
                <planeGeometry args={[0.022, radius * 4.6]} />
                <meshBasicMaterial
                  color="#F5C94C"
                  transparent
                  opacity={0.55}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
}

export function Capsule({
  rarity,
  radius = 0.2,
  openProgressRef,
  showEffects = false,
  reducedMotion = false,
  outlineThickness = 1.0,
  onPointerDown,
  onPointerUp,
  onPointerOver,
  onPointerOut,
}: CapsuleProps) {
  const topHalfRef = useRef<THREE.Group>(null);
  const paperRef = useRef<THREE.Mesh>(null);
  const colorHex = RARITY_META[rarity].hex;
  const hullScale = 1 + 0.035 * outlineThickness;

  useFrame(() => {
    const p = openProgressRef?.current ?? 0;
    if (topHalfRef.current) {
      topHalfRef.current.position.y = p * radius * 2.15;
      topHalfRef.current.position.x = p * radius * 0.55;
      topHalfRef.current.rotation.z = -p * 0.85;
      topHalfRef.current.rotation.x = p * 0.35;
    }
    if (paperRef.current) {
      paperRef.current.position.y = radius * 0.05 + p * radius * 0.65;
      paperRef.current.rotation.y = 0.4 + p * 0.9;
    }
  });

  const lowerMaterial = useMemo(() => {
    if (rarity === "common") {
      return <meshStandardMaterial color={colorHex} roughness={0.82} metalness={0.0} />;
    }
    if (rarity === "rare") {
      return (
        <meshPhysicalMaterial
          color={colorHex}
          roughness={0.15}
          metalness={0.05}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      );
    }
    if (rarity === "epic") {
      return (
        <meshPhysicalMaterial
          color={colorHex}
          roughness={0.2}
          metalness={0.2}
          clearcoat={0.85}
          iridescence={1}
          iridescenceIOR={1.5}
          emissive={colorHex}
          emissiveIntensity={showEffects ? 0.55 : 0.2}
        />
      );
    }
    return (
      <meshStandardMaterial
        color={colorHex}
        metalness={0.96}
        roughness={0.2}
        emissive={colorHex}
        emissiveIntensity={showEffects ? 0.48 : 0.14}
      />
    );
  }, [rarity, colorHex, showEffects]);

  return (
    <group
      name="Capsule"
      {...(onPointerDown ? { onPointerDown } : {})}
      {...(onPointerUp ? { onPointerUp } : {})}
      {...(onPointerOver ? { onPointerOver } : {})}
      {...(onPointerOut ? { onPointerOut } : {})}
    >
      {/* Lower colored hemisphere */}
      <mesh name="CapsuleLower" castShadow receiveShadow>
        <sphereGeometry args={[radius, 28, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        {lowerMaterial}
      </mesh>
      {/* Subtle crisp inverted-hull contour on curved lower hemisphere */}
      <mesh scale={hullScale}>
        <sphereGeometry args={[radius, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshBasicMaterial color={LINE_COLOR} side={THREE.BackSide} />
      </mesh>

      {/* Thin dark equatorial seam ring */}
      <mesh name="CapsuleSeam" rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius * 1.008, radius * 0.042, 10, 32]} />
        <meshStandardMaterial color={LINE_COLOR} roughness={0.9} />
      </mesh>

      {/* Folded paper note inside */}
      <mesh ref={paperRef} name="CapsuleNote" position={[0, radius * 0.05, 0]} rotation={[0.25, 0.4, 0.18]}>
        <boxGeometry args={[radius * 0.72, radius * 0.42, radius * 0.12]} />
        <meshStandardMaterial color="#FAF8F4" roughness={0.95} />
      </mesh>

      {/* Upper semi-transparent hemisphere */}
      <group ref={topHalfRef} name="CapsuleUpperGroup">
        <mesh name="CapsuleUpper" castShadow>
          <sphereGeometry args={[radius * 1.01, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial
            color={UPPER_SHELL_COLOR}
            transparent
            opacity={0.44}
            roughness={0.22}
            depthWrite={false}
          />
        </mesh>
        <mesh scale={hullScale}>
          <sphereGeometry args={[radius * 1.01, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshBasicMaterial color={LINE_COLOR} side={THREE.BackSide} transparent opacity={0.85} />
        </mesh>
      </group>

      {showEffects && !reducedMotion && (
        <RarityEffects rarity={rarity} radius={radius} openProgressRef={openProgressRef} />
      )}
    </group>
  );
}