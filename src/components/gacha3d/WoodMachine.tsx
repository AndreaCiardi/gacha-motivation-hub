import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";

import {
  BOWL_POS,
  helixPoint,
  HOPPER_MARBLES,
  makeWoodTexture,
  MARBLE_COLORS,
  PAINT,
  RAIL_POINTS,
  TOWER_POS,
  TOWER_YAW,
  type Vec3,
} from "./woodData";

export interface MachineAnimRef {
  gearAngle: number;
  shake: number;
}

function useWoodMaterials() {
  const materials = useMemo(() => {
    const make = (light: string, dark: string, seed: number) =>
      new THREE.MeshPhysicalMaterial({
        map: makeWoodTexture(light, dark, seed),
        roughness: 0.42,
        clearcoat: 0.25,
        clearcoatRoughness: 0.3,
      });
    return {
      beech: make("#E4BC85", "#A86E36", 11),
      oak: make("#BE844B", "#74451F", 29),
    };
  }, []);
  useEffect(
    () => () => {
      for (const m of Object.values(materials)) {
        m.map?.dispose();
        m.dispose();
      }
    },
    [materials],
  );
  return materials;
}

function Paint({ color }: { color: string }) {
  return <meshPhysicalMaterial color={color} roughness={0.4} clearcoat={0.3} />;
}

function Cylinder({
  r,
  h,
  position,
  material,
  color,
  rotation,
}: {
  r: number;
  h: number;
  position: Vec3;
  material?: THREE.Material;
  color?: string;
  rotation?: Vec3;
}) {
  return (
    <mesh
      position={position}
      rotation={rotation ?? [0, 0, 0]}
      {...(material ? { material } : {})}
      castShadow
      receiveShadow
    >
      <cylinderGeometry args={[r, r, h, 40]} />
      {color && <Paint color={color} />}
    </mesh>
  );
}

function Gear({
  radius,
  teeth,
  color,
  hub,
}: {
  radius: number;
  teeth: number;
  color: string;
  hub: THREE.Material;
}) {
  return (
    <group>
      <Cylinder
        r={radius}
        h={0.14}
        position={[0, 0, 0]}
        color={color}
        rotation={[Math.PI / 2, 0, 0]}
      />
      {Array.from({ length: teeth }, (_, i) => {
        const a = (i / teeth) * Math.PI * 2;
        return (
          <RoundedBox
            key={i}
            args={[0.13, 0.12, 0.14]}
            radius={0.025}
            position={[(radius + 0.03) * Math.cos(a), (radius + 0.03) * Math.sin(a), 0]}
            rotation={[0, 0, a]}
            castShadow
          >
            <Paint color={color} />
          </RoundedBox>
        );
      })}
      <Cylinder
        r={0.1}
        h={0.22}
        position={[0, 0, 0.03]}
        material={hub}
        rotation={[Math.PI / 2, 0, 0]}
      />
    </group>
  );
}

/** Spiral ramp with its painted rim. */
function Spiral({ wood }: { wood: THREE.Material }) {
  const { ramp, rim } = useMemo(() => {
    const n = 140;
    const thickness = 0.07;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    // Each section has four corners: inner/outer, top/bottom.
    for (let i = 0; i <= n; i++) {
      const p = i / n;
      const inner = helixPoint(p, 0.17, -0.09);
      const outer = helixPoint(p, 0.98, -0.09);
      const corners = [
        inner,
        outer,
        outer.clone().setY(outer.y - thickness),
        inner.clone().setY(inner.y - thickness),
      ];
      corners.forEach((c, k) => {
        positions.push(c.x, c.y, c.z);
        uvs.push(p * 4, k % 2);
      });
    }
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) {
        const a = i * 4 + k;
        const b = i * 4 + ((k + 1) % 4);
        indices.push(a, b, a + 4, b, b + 4, a + 4);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const flat = geo.toNonIndexed();
    flat.computeVertexNormals();
    geo.dispose();
    const rimCurve = new THREE.CatmullRomCurve3(
      Array.from({ length: 60 }, (_, i) => helixPoint(i / 59, 1.0, 0.06)),
    );
    return { ramp: flat, rim: new THREE.TubeGeometry(rimCurve, 220, 0.05, 10) };
  }, []);

  return (
    <group>
      <mesh geometry={ramp} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={(wood as THREE.MeshPhysicalMaterial).map}
          roughness={0.42}
          clearcoat={0.25}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={rim} castShadow>
        <Paint color={PAINT.terracotta} />
      </mesh>
    </group>
  );
}

function Rail({ wood, post }: { wood: THREE.Material; post: THREE.Material }) {
  const tubes = useMemo(
    () =>
      [-0.15, 0.15].map((dz) => {
        const curve = new THREE.CatmullRomCurve3(
          [...RAIL_POINTS, new THREE.Vector3(BOWL_POS.x - 0.8, 0.36, BOWL_POS.z)].map((p) =>
            p.clone().add(new THREE.Vector3(0, 0, dz)),
          ),
          false,
          "centripetal",
        );
        return new THREE.TubeGeometry(curve, 120, 0.045, 10);
      }),
    [],
  );
  return (
    <group>
      {tubes.map((geometry, i) => (
        <mesh key={i} geometry={geometry} material={wood} castShadow />
      ))}
      {RAIL_POINTS.slice(1, 5).map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]}>
          <Cylinder r={0.055} h={p.y} position={[0, p.y / 2, 0]} material={post} />
          <Cylinder
            r={0.2}
            h={0.07}
            position={[0, 0.035, 0]}
            color={i % 2 ? PAINT.terracotta : PAINT.navy}
          />
        </group>
      ))}
    </group>
  );
}

function Bowl({ wood }: { wood: THREE.Material }) {
  const profile = useMemo(
    () =>
      [
        [0.001, 0.02],
        [0.55, 0.02],
        [0.95, 0.18],
        [1.12, 0.52],
        [1.02, 0.55],
        [0.86, 0.26],
        [0.5, 0.12],
        [0.001, 0.12],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
    [],
  );
  return (
    <mesh position={[BOWL_POS.x, 0, BOWL_POS.z]} material={wood} castShadow receiveShadow>
      <latheGeometry args={[profile, 72]} />
    </mesh>
  );
}

function Hopper({
  wood,
  animRef,
}: {
  wood: THREE.Material;
  animRef: MutableRefObject<MachineAnimRef>;
}) {
  const marbles = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = marbles.current;
    if (!g) return;
    const k = animRef.current.shake;
    g.position.set(
      Math.sin(clock.elapsedTime * 43) * 0.025 * k,
      Math.abs(Math.sin(clock.elapsedTime * 31)) * 0.035 * k,
      0,
    );
    g.rotation.y = Math.sin(clock.elapsedTime * 17) * 0.025 * k;
  });
  return (
    <group>
      <group ref={marbles}>
        {HOPPER_MARBLES.map(([x, y, z, c], i) => (
          <mesh key={i} position={[x, y, z]} castShadow>
            <sphereGeometry args={[0.198, 28, 20]} />
            <meshPhysicalMaterial
              color={MARBLE_COLORS[c] ?? MARBLE_COLORS[0]}
              roughness={0.3}
              clearcoat={0.6}
              metalness={c === 3 ? 0.85 : 0}
            />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 3.88, 0]}>
        <cylinderGeometry args={[0.98, 0.98, 1.35, 64, 1, true]} />
        <meshPhysicalMaterial
          color="#F6FBFF"
          transparent
          opacity={0.16}
          roughness={0.04}
          clearcoat={1}
          envMapIntensity={2.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {[3.22, 4.56].map((y) => (
        <mesh
          key={y}
          position={[0, y, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={wood}
          castShadow
        >
          <torusGeometry args={[0.98, 0.07, 16, 72]} />
        </mesh>
      ))}
    </group>
  );
}

export function WoodMachine({ animRef }: { animRef: MutableRefObject<MachineAnimRef> }) {
  const { beech, oak } = useWoodMaterials();
  const bigGear = useRef<THREE.Group>(null);
  const smallGear = useRef<THREE.Group>(null);

  useFrame(() => {
    if (bigGear.current) bigGear.current.rotation.z = -animRef.current.gearAngle;
    if (smallGear.current) smallGear.current.rotation.z = animRef.current.gearAngle * 1.5;
  });

  return (
    <group>
      <group position={TOWER_POS} rotation={[0, TOWER_YAW, 0]}>
        <RoundedBox
          args={[2.6, 0.24, 2.6]}
          radius={0.08}
          position={[0, 0.12, 0]}
          material={oak}
          castShadow
          receiveShadow
        />
        {[-1.05, 1.05].map((x) =>
          [-1.05, 1.05].map((z) => (
            <group key={`${x}:${z}`} position={[x, 0, z]}>
              <Cylinder r={0.11} h={3.75} position={[0, 2.1, 0]} material={beech} />
              <mesh position={[0, 4.02, 0]} castShadow>
                <sphereGeometry args={[0.16, 28, 20]} />
                <Paint color={x * z > 0 ? PAINT.navy : PAINT.terracotta} />
              </mesh>
            </group>
          )),
        )}
        <RoundedBox
          args={[2.4, 0.16, 2.4]}
          radius={0.05}
          position={[0, 3.12, 0]}
          material={beech}
          castShadow
          receiveShadow
        />
        <Cylinder r={0.17} h={2.9} position={[0, 1.65, 0]} material={oak} />
        <Spiral wood={beech} />
        <Hopper wood={beech} animRef={animRef} />

        {/* Hand crank with two meshing gears */}
        <group position={[-0.45, 0.78, 1.22]}>
          <group ref={bigGear}>
            <Gear radius={0.4} teeth={12} color={PAINT.navy} hub={oak} />
            <RoundedBox
              args={[0.62, 0.1, 0.08]}
              radius={0.035}
              position={[0.22, 0.12, 0.16]}
              rotation={[0, 0, 0.49]}
              material={beech}
              castShadow
            />
            <mesh position={[0.49, 0.27, 0.2]} castShadow>
              <sphereGeometry args={[0.13, 28, 20]} />
              <Paint color={PAINT.terracotta} />
            </mesh>
          </group>
          <group position={[0.66, 0.14, -0.02]}>
            <group ref={smallGear}>
              <Gear radius={0.24} teeth={8} color={PAINT.sage} hub={oak} />
            </group>
          </group>
        </group>
      </group>

      <Rail wood={oak} post={beech} />
      <Bowl wood={oak} />

      {/* Decorative blocks */}
      <RoundedBox
        args={[0.55, 0.55, 0.55]}
        radius={0.06}
        position={[-5.2, 0.28, -0.6]}
        rotation={[0, 0.4, 0]}
        castShadow
        receiveShadow
      >
        <Paint color={PAINT.terracotta} />
      </RoundedBox>
      <Cylinder r={0.32} h={0.9} position={[-4.6, 0.45, -1.9]} color={PAINT.sage} />
      <mesh position={[5.7, 0.32, -1.2]} castShadow>
        <sphereGeometry args={[0.32, 32, 24]} />
        <Paint color={PAINT.navy} />
      </mesh>
      <RoundedBox
        args={[1.1, 0.4, 0.4]}
        radius={0.06}
        position={[1.0, 0.2, -2.2]}
        rotation={[0, -0.25, 0]}
        castShadow
        receiveShadow
      >
        <Paint color={PAINT.sage} />
      </RoundedBox>
    </group>
  );
}
