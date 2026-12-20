import { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  ContactShadows,
  Float,
  Sparkles,
  RoundedBox,
  useGLTF,
  useAnimations,
  useTexture,
} from "@react-three/drei";
import { ArrowLeft, Image as ImageIcon } from "lucide-react";
import type { DataTexture, Group, Object3D, SpotLight as SpotLightType } from "three";
import {
  DataTexture as ThreeDataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RGBAFormat,
  UnsignedByteType,
} from "three";

type TalkLine = { who: "waiter" | "customer"; text: string };
type TalkState =
  | { open: false }
  | {
      open: true;
      lines: TalkLine[];
      idx: number;
    };

type PickTable = (tableId: string) => void;

const CUSTOMER_GLB_URL = "/models/customer.glb";

// Simple React error boundary for loader failures (missing/bad GLB) → fallback to photo cutout.
class ModelErrorBoundary extends Component<
  { fallback: JSX.Element; children: JSX.Element },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function CustomerGLB({
  position,
  rotationY = 0,
  scale = 0.9,
  actionHint,
}: {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  actionHint?: "walk" | "idle";
}) {
  const { scene, animations } = useGLTF(CUSTOMER_GLB_URL) as unknown as {
    scene: Object3D;
    animations: unknown[];
  };
  const group = useRef<Group>(null);
  const { actions } = useAnimations(animations as any, group);

  useEffect(() => {
    const names = actions ? Object.keys(actions) : [];
    const pick =
      (actionHint === "walk" && names.find((n) => /walk/i.test(n))) ||
      (actionHint === "idle" && names.find((n) => /idle/i.test(n))) ||
      names[0];
    if (!pick) return;
    const a = actions[pick];
    if (!a) return;
    a.reset().fadeIn(0.15).play();
    return () => {
      a.fadeOut(0.15);
    };
  }, [actions, actionHint]);

  return (
    <group ref={group} position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <primitive object={scene} />
    </group>
  );
}

function CustomerAuto({
  position,
  rotationY = 0,
  scale = 1,
  actionHint,
  fallback,
}: {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  actionHint?: "walk" | "idle";
  fallback: JSX.Element;
}) {
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <CustomerGLB
          position={position}
          rotationY={rotationY}
          scale={scale * 0.9}
          actionHint={actionHint}
        />
      </Suspense>
    </ModelErrorBoundary>
  );
}

function CustomerProcedural({
  mode,
  swing = 0,
}: {
  mode: "walk" | "idle";
  swing?: number;
}) {
  const grad = useToonGradient();
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const root = useRef<Group>(null);

  useFrame((state) => {
    const g = root.current;
    if (!g) return;
    if (mode === "idle") {
      g.position.y = Math.sin(state.clock.elapsedTime * 1.1) * 0.01;
      g.rotation.z = Math.sin(state.clock.elapsedTime * 0.9) * 0.02;
    } else {
      g.position.y = Math.sin(state.clock.elapsedTime * 10) * 0.02;
      g.rotation.z = Math.sin(state.clock.elapsedTime * 4) * 0.03;
    }
  });

  useEffect(() => {
    const s = swing;
    if (armL.current) armL.current.rotation.x = s;
    if (armR.current) armR.current.rotation.x = -s;
    if (legL.current) legL.current.rotation.x = -s;
    if (legR.current) legR.current.rotation.x = s;
  }, [swing]);

  return (
    <group ref={root}>
      {/* torso (navy shirt) */}
      <mesh castShadow position={[0, 1.02, 0]} rotation={[-0.04, 0, 0]}>
        <capsuleGeometry args={[0.25, 0.66, 8, 18]} />
        <meshToonMaterial color="#1e2f52" gradientMap={grad} />
      </mesh>
      {/* collar/placket */}
      <mesh castShadow position={[0, 1.02, 0.18]} rotation={[-0.08, 0, 0]}>
        <boxGeometry args={[0.06, 0.74, 0.05]} />
        <meshToonMaterial color="#17243d" gradientMap={grad} />
      </mesh>

      {/* head */}
      <mesh castShadow position={[0, 1.6, 0.03]}>
        <sphereGeometry args={[0.22, 18, 18]} />
        <meshToonMaterial color="#d8b391" gradientMap={grad} />
      </mesh>
      {/* hair + beard */}
      <mesh castShadow position={[0.02, 1.78, 0.0]} rotation={[0.18, 0.2, -0.1]}>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshToonMaterial color="#2a1a12" gradientMap={grad} />
      </mesh>
      <mesh castShadow position={[0, 1.42, 0.14]} rotation={[0.2, 0, 0]}>
        <sphereGeometry args={[0.14, 16, 16]} />
        <meshToonMaterial color="#2a1a12" gradientMap={grad} />
      </mesh>

      {/* arms */}
      <group ref={armL} position={[-0.3, 1.1, 0.06]}>
        <mesh castShadow position={[0, -0.22, 0]} rotation={[0.15, 0, 0.15]}>
          <capsuleGeometry args={[0.07, 0.4, 6, 10]} />
          <meshToonMaterial color="#233a67" gradientMap={grad} />
        </mesh>
        <mesh castShadow position={[0, -0.48, 0.07]}>
          <sphereGeometry args={[0.07, 14, 14]} />
          <meshToonMaterial color="#d8b391" gradientMap={grad} />
        </mesh>
        <mesh castShadow position={[0.01, -0.41, 0.13]}>
          <torusGeometry args={[0.05, 0.012, 10, 22]} />
          <meshToonMaterial color="#111418" gradientMap={grad} />
        </mesh>
      </group>
      <group ref={armR} position={[0.3, 1.1, 0.06]}>
        <mesh castShadow position={[0, -0.22, 0]} rotation={[0.15, 0, -0.15]}>
          <capsuleGeometry args={[0.07, 0.4, 6, 10]} />
          <meshToonMaterial color="#233a67" gradientMap={grad} />
        </mesh>
        <mesh castShadow position={[0, -0.48, 0.07]}>
          <sphereGeometry args={[0.07, 14, 14]} />
          <meshToonMaterial color="#d8b391" gradientMap={grad} />
        </mesh>
        <mesh castShadow position={[-0.01, -0.41, 0.13]}>
          <torusGeometry args={[0.045, 0.01, 10, 22]} />
          <meshToonMaterial color="#c33b2e" gradientMap={grad} />
        </mesh>
      </group>

      {/* dhoti/lungi */}
      <mesh castShadow position={[0, 0.48, 0.0]}>
        <capsuleGeometry args={[0.22, 0.58, 6, 14]} />
        <meshToonMaterial color="#f3f2f0" gradientMap={grad} />
      </mesh>

      {/* legs */}
      <group ref={legL} position={[-0.11, 0.35, 0]}>
        <mesh castShadow position={[0, -0.25, 0]}>
          <capsuleGeometry args={[0.08, 0.5, 6, 10]} />
          <meshToonMaterial color="#f3f2f0" gradientMap={grad} />
        </mesh>
        <mesh castShadow position={[0, -0.55, 0.12]}>
          <boxGeometry args={[0.22, 0.1, 0.32]} />
          <meshToonMaterial color="#2b2b2b" gradientMap={grad} />
        </mesh>
      </group>
      <group ref={legR} position={[0.11, 0.35, 0]}>
        <mesh castShadow position={[0, -0.25, 0]}>
          <capsuleGeometry args={[0.08, 0.5, 6, 10]} />
          <meshToonMaterial color="#f3f2f0" gradientMap={grad} />
        </mesh>
        <mesh castShadow position={[0, -0.55, 0.12]}>
          <boxGeometry args={[0.22, 0.1, 0.32]} />
          <meshToonMaterial color="#2b2b2b" gradientMap={grad} />
        </mesh>
      </group>
    </group>
  );
}

function useToonGradient() {
  return useMemo<DataTexture>(() => {
    const data = new Uint8Array([
      30, 30, 30, 255,
      90, 90, 90, 255,
      150, 150, 150, 255,
      225, 225, 225, 255,
    ]);
    const tex = new ThreeDataTexture(data, 4, 1, RGBAFormat, UnsignedByteType);
    tex.needsUpdate = true;
    tex.magFilter = NearestFilter;
    tex.minFilter = NearestFilter;
    return tex;
  }, []);
}

function Pendant({ position }: { position: [number, number, number] }) {
  const grad = useToonGradient();
  return (
    <group position={position}>
      <mesh castShadow position={[0, -0.15, 0]}>
        <coneGeometry args={[0.35, 0.45, 32]} />
        <meshToonMaterial color="#1a1a1a" gradientMap={grad} />
      </mesh>
      <pointLight
        position={[0, -0.5, 0]}
        intensity={2.2}
        distance={8}
        decay={2}
        color="#ffecd2"
      />
    </group>
  );
}

function Planter({
  position,
  size = [1.4, 0.55, 0.7],
}: {
  position: [number, number, number];
  size?: [number, number, number];
}) {
  const grad = useToonGradient();
  return (
    <group position={position}>
      <RoundedBox args={size} radius={0.06} smoothness={4} castShadow receiveShadow>
        <meshToonMaterial color="#caa46a" gradientMap={grad} />
      </RoundedBox>
      <mesh position={[0, size[1] / 2 + 0.18, 0]} castShadow>
        <sphereGeometry args={[0.22, 14, 14]} />
        <meshToonMaterial color="#2a6b4f" gradientMap={grad} />
      </mesh>
      <mesh position={[-0.22, size[1] / 2 + 0.12, 0.18]} castShadow>
        <sphereGeometry args={[0.16, 14, 14]} />
        <meshToonMaterial color="#1f4d3f" gradientMap={grad} />
      </mesh>
      <mesh position={[0.26, size[1] / 2 + 0.1, -0.12]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <meshToonMaterial color="#2f7a58" gradientMap={grad} />
      </mesh>
    </group>
  );
}

function Counter({ position }: { position: [number, number, number] }) {
  const grad = useToonGradient();
  const refPhoto = useTexture("/images/counter-ref.png");
  return (
    <group position={position}>
      {/* Top counter slab (overhang) */}
      <RoundedBox position={[0.15, 1.12, 0.0]} args={[7.35, 0.18, 1.8]} radius={0.12} smoothness={6} castShadow receiveShadow>
        <meshToonMaterial color="#24160f" gradientMap={grad} />
      </RoundedBox>

      {/* Left wood body (big block) */}
      <RoundedBox position={[-1.55, 0.55, 0.05]} args={[4.25, 1.12, 1.6]} radius={0.12} smoothness={6} castShadow receiveShadow>
        <meshToonMaterial color="#3a2318" gradientMap={grad} />
      </RoundedBox>

      {/* Right turf angled panel (approx) */}
      <mesh position={[2.25, 0.55, 0.15]} rotation={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.25, 1.12, 1.62]} />
        <meshToonMaterial color="#184b39" gradientMap={grad} />
      </mesh>
      {/* Inner dark cut angle hint */}
      <mesh position={[1.5, 0.35, 0.86]} rotation={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.78, 0.22]} />
        <meshToonMaterial color="#0c0f14" gradientMap={grad} />
      </mesh>

      {/* Front sticker boards (simple decals) */}
      <group position={[1.85, 0.78, 0.92]}>
        <mesh position={[-0.55, 0.06, 0]}>
          <planeGeometry args={[0.62, 0.36]} />
          <meshBasicMaterial color="#f3f2f0" />
        </mesh>
        <mesh position={[0.05, 0.06, 0]}>
          <planeGeometry args={[0.62, 0.36]} />
          <meshBasicMaterial color="#f3f2f0" />
        </mesh>
        <mesh position={[0.65, 0.06, 0]}>
          <planeGeometry args={[0.62, 0.36]} />
          <meshBasicMaterial color="#f3f2f0" />
        </mesh>
      </group>

      {/* Small QR stand */}
      <mesh position={[2.95, 1.25, 0.25]} rotation={[-0.25, 0.2, 0]} castShadow>
        <boxGeometry args={[0.28, 0.18, 0.02]} />
        <meshToonMaterial color="#0f1419" gradientMap={grad} />
      </mesh>

      {/* Optional: subtle reference photo on inner face (helps realism) */}
      <mesh position={[-1.55, 0.55, -0.76]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[3.6, 1.0]} />
        <meshBasicMaterial map={refPhoto} toneMapped={false} opacity={0.18} transparent />
      </mesh>
    </group>
  );
}

/** Left chair — customer sits here (faces center). */
const CHAIR_POS: [number, number, number] = [-3.95, 0.28, -0.85];
/** Customer walk ends at chair. */
const CUSTOMER_WALK_END: [number, number, number] = [-3.95, 0.05, -0.85];
/** Customer enters from front. */
const CUSTOMER_FROM: [number, number, number] = [0.4, 0.05, 3.5];
/** Waiter starts at counter. */
const WAITER_COUNTER: [number, number, number] = [0.45, 0.05, -5.95];
/** Waiter stops near seated customer. */
const WAITER_NEAR_CUSTOMER: [number, number, number] = [-2.35, 0.05, -0.85];
const DEFAULT_CONVO_TABLE_ID = "Left Chair";

function ChairWithBack({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const grad = useToonGradient();
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RoundedBox args={[0.55, 0.08, 0.5]} radius={0.04} smoothness={4} castShadow receiveShadow position={[0, 0.22, 0]}>
        <meshToonMaterial color="#2a2a2a" gradientMap={grad} />
      </RoundedBox>
      <RoundedBox args={[0.55, 0.55, 0.08]} radius={0.04} smoothness={4} castShadow position={[0, 0.5, -0.22]}>
        <meshToonMaterial color="#202020" gradientMap={grad} />
      </RoundedBox>
      <mesh position={[-0.22, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.045, 0.2, 8]} />
        <meshToonMaterial color="#343434" gradientMap={grad} />
      </mesh>
      <mesh position={[0.22, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.045, 0.2, 8]} />
        <meshToonMaterial color="#343434" gradientMap={grad} />
      </mesh>
    </group>
  );
}

/** Customer seated on chair (photo cutout). */
function CustomerSeated({ position }: { position: [number, number, number] }) {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 1.1) * 0.004;
  });
  return (
    <group ref={ref} position={position} rotation={[0, Math.PI / 2, 0]}>
      <CustomerAuto
        position={[0, 0.02, 0.05]}
        scale={0.85}
        actionHint="idle"
        fallback={<CustomerProcedural mode="idle" />}
      />
    </group>
  );
}

function WaiterFigure() {
  const grad = useToonGradient();
  const arm = useRef<Group>(null);
  useFrame((state) => {
    if (arm.current) arm.current.rotation.x = -0.55 + Math.sin(state.clock.elapsedTime * 1.1) * 0.12;
  });
  return (
    <group>
      <mesh castShadow position={[0, 0.95, 0]}>
        <capsuleGeometry args={[0.24, 0.65, 8, 18]} />
        <meshToonMaterial color="#121417" gradientMap={grad} />
      </mesh>
      <mesh castShadow position={[0, 0.8, 0.18]}>
        <boxGeometry args={[0.42, 0.48, 0.1]} />
        <meshToonMaterial color="#1f4d3f" gradientMap={grad} />
      </mesh>
      <mesh castShadow position={[0, 1.55, 0.03]}>
        <sphereGeometry args={[0.2, 18, 18]} />
        <meshToonMaterial color="#d8b391" gradientMap={grad} />
      </mesh>
      <mesh castShadow position={[0, 1.72, 0.02]}>
        <sphereGeometry args={[0.2, 16, 16]} />
        <meshToonMaterial color="#0f1113" gradientMap={grad} />
      </mesh>
      <mesh position={[-0.06, 1.58, 0.2]}>
        <sphereGeometry args={[0.03, 10, 10]} />
        <meshBasicMaterial color="#0a0b0d" />
      </mesh>
      <mesh position={[0.06, 1.58, 0.2]}>
        <sphereGeometry args={[0.03, 10, 10]} />
        <meshBasicMaterial color="#0a0b0d" />
      </mesh>
      <group ref={arm} position={[0.28, 1.12, 0.06]}>
        <mesh castShadow position={[0, -0.22, 0]} rotation={[0.1, 0, -0.2]}>
          <capsuleGeometry args={[0.07, 0.42, 6, 10]} />
          <meshToonMaterial color="#121417" gradientMap={grad} />
        </mesh>
        <mesh castShadow position={[0.08, -0.48, 0.12]}>
          <boxGeometry args={[0.14, 0.12, 0.03]} />
          <meshToonMaterial color="#f2f3f5" gradientMap={grad} />
        </mesh>
      </group>
      <group position={[-0.28, 1.12, 0.06]}>
        <mesh castShadow position={[0, -0.22, 0]} rotation={[0.1, 0, 0.2]}>
          <capsuleGeometry args={[0.07, 0.42, 6, 10]} />
          <meshToonMaterial color="#121417" gradientMap={grad} />
        </mesh>
      </group>
      <mesh castShadow position={[-0.1, 0.35, 0]}>
        <capsuleGeometry args={[0.08, 0.55, 6, 10]} />
        <meshToonMaterial color="#0f1113" gradientMap={grad} />
      </mesh>
      <mesh castShadow position={[0.1, 0.35, 0]}>
        <capsuleGeometry args={[0.08, 0.55, 6, 10]} />
        <meshToonMaterial color="#0f1113" gradientMap={grad} />
      </mesh>
      <mesh castShadow position={[-0.1, 0.05, 0.12]}>
        <boxGeometry args={[0.22, 0.08, 0.32]} />
        <meshToonMaterial color="#d7d1c8" gradientMap={grad} />
      </mesh>
      <mesh castShadow position={[0.1, 0.05, 0.12]}>
        <boxGeometry args={[0.22, 0.08, 0.32]} />
        <meshToonMaterial color="#d7d1c8" gradientMap={grad} />
      </mesh>
    </group>
  );
}

function WaiterWalker({
  from,
  to,
  onArrive,
}: {
  from: [number, number, number];
  to: [number, number, number];
  onArrive: () => void;
}) {
  const ref = useRef<Group>(null);
  const t = useRef(0);
  const arrived = useRef(false);

  useFrame((_, dt) => {
    if (!ref.current) return;
    t.current = Math.min(1, t.current + dt * 0.1);
    const k = t.current;
    const x = from[0] + (to[0] - from[0]) * k;
    const y = from[1] + (to[1] - from[1]) * k;
    const z = from[2] + (to[2] - from[2]) * k;
    ref.current.position.set(x, y, z);
    ref.current.rotation.y = Math.atan2(to[0] - from[0], to[2] - from[2]);
    ref.current.position.y = y + Math.sin(k * Math.PI * 12) * 0.012;
    if (!arrived.current && k >= 1) {
      arrived.current = true;
      onArrive();
    }
  });

  return (
    <group ref={ref}>
      <WaiterFigure />
    </group>
  );
}

function WaiterStanding({ position }: { position: [number, number, number] }) {
  const faceY = Math.atan2(CHAIR_POS[0] - position[0], CHAIR_POS[2] - position[2]);
  return (
    <group position={position} rotation={[0, faceY, 0]}>
      <WaiterFigure />
    </group>
  );
}

function CustomerWalker({
  from,
  to,
  onArrive,
}: {
  from: [number, number, number];
  to: [number, number, number];
  onArrive: () => void;
}) {
  const ref = useRef<Group>(null);
  const t = useRef(0);
  const arrived = useRef(false);
  const step = useRef(0);
  const [swing, setSwing] = useState(0);

  useFrame((_, dt) => {
    if (!ref.current) return;
    t.current = Math.min(1, t.current + dt * 0.09);
    const k = t.current;
    const x = from[0] + (to[0] - from[0]) * k;
    const y = from[1] + (to[1] - from[1]) * k;
    const z = from[2] + (to[2] - from[2]) * k;
    ref.current.position.set(x, y, z);
    ref.current.rotation.y = Math.atan2(to[0] - from[0], to[2] - from[2]);

    // walk cycle for procedural customer (fallback when GLB isn't present)
    step.current += dt * 8.0;
    const bob = Math.sin(step.current) * 0.012;
    ref.current.position.y = y + bob;
    setSwing(Math.sin(step.current) * 0.65);

    if (!arrived.current && k >= 1) {
      arrived.current = true;
      onArrive();
    }
  });

  return (
    <group ref={ref}>
      <CustomerAuto
        position={[0, 0, 0]}
        scale={0.95}
        actionHint="walk"
        fallback={<CustomerProcedural mode="walk" swing={swing} />}
      />
    </group>
  );
}

function Booth({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* seat */}
      <RoundedBox args={[1.2, 0.18, 0.7]} radius={0.08} smoothness={6} castShadow receiveShadow>
        <meshStandardMaterial color="#2a2a2a" roughness={0.55} />
      </RoundedBox>
      {/* backrest */}
      <RoundedBox
        position={[0, 0.55, -0.26]}
        args={[1.2, 0.9, 0.16]}
        radius={0.08}
        smoothness={6}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#202020" roughness={0.55} />
      </RoundedBox>
      {/* table */}
      <RoundedBox
        position={[0, 0.36, 0.62]}
        args={[0.95, 0.08, 0.75]}
        radius={0.07}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#6b4a32" roughness={0.55} />
      </RoundedBox>
      <mesh position={[0, 0.15, 0.62]} castShadow>
        <cylinderGeometry args={[0.05, 0.06, 0.3, 14]} />
        <meshStandardMaterial color="#343434" metalness={0.35} roughness={0.35} />
      </mesh>
    </group>
  );
}

function RedBooth({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  const grad = useToonGradient();
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* seat */}
      <RoundedBox args={[1.25, 0.18, 0.72]} radius={0.08} smoothness={6} castShadow receiveShadow>
        <meshToonMaterial color="#7b1016" gradientMap={grad} />
      </RoundedBox>
      {/* backrest */}
      <RoundedBox
        position={[0, 0.58, -0.26]}
        args={[1.25, 0.95, 0.16]}
        radius={0.08}
        smoothness={6}
        castShadow
        receiveShadow
      >
        <meshToonMaterial color="#6b0e13" gradientMap={grad} />
      </RoundedBox>
      {/* table */}
      <RoundedBox
        position={[0, 0.38, 0.65]}
        args={[0.95, 0.08, 0.78]}
        radius={0.07}
        smoothness={4}
        castShadow
        receiveShadow
      >
        <meshToonMaterial color="#6b4a32" gradientMap={grad} />
      </RoundedBox>
      <mesh position={[0, 0.15, 0.65]} castShadow>
        <cylinderGeometry args={[0.05, 0.06, 0.32, 14]} />
        <meshToonMaterial color="#343434" gradientMap={grad} />
      </mesh>
    </group>
  );
}

function WallFan({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const grad = useToonGradient();
  const blades = useRef<Group>(null);
  useFrame((_, dt) => {
    if (!blades.current) return;
    blades.current.rotation.z -= dt * 8;
  });
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.08, 16]} />
        <meshToonMaterial color="#15181c" gradientMap={grad} />
      </mesh>
      <group ref={blades} position={[0, 0, 0.06]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]} castShadow>
            <boxGeometry args={[0.55, 0.06, 0.02]} />
            <meshToonMaterial color="#1b1f24" gradientMap={grad} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0, -0.08]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 0.12, 10]} />
        <meshToonMaterial color="#1b1f24" gradientMap={grad} />
      </mesh>
    </group>
  );
}

function LongTable({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <RoundedBox
        args={[5.8, 0.09, 1.25]}
        radius={0.08}
        smoothness={6}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#7a5a3f" roughness={0.55} />
      </RoundedBox>
      {[-2.6, -1.2, 0.2, 1.6, 3.0].map((x) => (
        <mesh key={x} position={[x, -0.42, -0.45]} castShadow>
          <cylinderGeometry args={[0.05, 0.06, 0.9, 14]} />
          <meshStandardMaterial color="#2b2b2b" metalness={0.3} roughness={0.4} />
        </mesh>
      ))}
      {[-2.6, -1.2, 0.2, 1.6, 3.0].map((x) => (
        <mesh key={`${x}-2`} position={[x, -0.42, 0.45]} castShadow>
          <cylinderGeometry args={[0.05, 0.06, 0.9, 14]} />
          <meshStandardMaterial color="#2b2b2b" metalness={0.3} roughness={0.4} />
        </mesh>
      ))}
      {/* a few plates */} 
      {[[-2.2, 0.08, -0.35], [-0.8, 0.08, -0.35], [0.6, 0.08, -0.35], [2.0, 0.08, -0.35]].map(
        (p, i) => (
          <mesh key={i} position={p as [number, number, number]}>
            <cylinderGeometry args={[0.18, 0.18, 0.015, 24]} />
            <meshStandardMaterial color="#0f0f10" roughness={0.25} metalness={0.1} />
          </mesh>
        ),
      )}
    </group>
  );
}

function TableSet({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  const wood = { roughness: 0.45, metalness: 0.02 };
  return (
    <Float speed={1.1} rotationIntensity={0.04} floatIntensity={0.18}>
      <group position={position} rotation={[0, rotation, 0]}>
        <RoundedBox
          args={[1.35, 0.07, 1.05]}
          radius={0.035}
          smoothness={4}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color="#1e342c"
            {...wood}
            clearcoat={0.15}
            clearcoatRoughness={0.4}
          />
        </RoundedBox>
        {[
          [-0.52, -0.4, -0.38],
          [0.52, -0.4, -0.38],
          [-0.52, -0.4, 0.38],
          [0.52, -0.4, 0.38],
        ].map((p, i) => (
          <mesh key={i} position={p as [number, number, number]} castShadow>
            <cylinderGeometry args={[0.04, 0.045, 0.8, 12]} />
            <meshStandardMaterial color="#2a2420" metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, 0.12, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.06, 16]} />
          <meshPhysicalMaterial
            color="#f8f4ec"
            emissive="#ffb84d"
            emissiveIntensity={0.35}
            roughness={0.2}
          />
        </mesh>
      </group>
    </Float>
  );
}

function KeySpot() {
  const ref = useRef<SpotLightType>(null);
  const { scene } = useThree();
  useEffect(() => {
    const L = ref.current;
    if (!L) return;
    L.target.position.set(0, 0.2, -0.5);
    scene.add(L.target);
    return () => {
      scene.remove(L.target);
    };
  }, [scene]);
  return (
    <spotLight
      ref={ref}
      position={[5, 6.5, 7]}
      angle={0.5}
      penumbra={0.92}
      intensity={28}
      distance={28}
      color="#ffd6a8"
      castShadow
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
      shadow-bias={-0.00015}
    />
  );
}

function DiningRoom({
  onTalk,
  onPickTable,
}: {
  onTalk: (s: TalkState) => void;
  onPickTable: PickTable;
}) {
  const [scenePhase, setScenePhase] = useState<"customer_walk" | "waiter_walk" | "done">("customer_walk");
  const grad = useToonGradient();
  const frontPhoto = useTexture("/images/kitchen-garden-front.png");
  const wallElephants = useTexture("/images/wall-elephants.png");
  const wallBuddha = useTexture("/images/wall-buddha.png");

  useEffect(() => {
    for (const t of [frontPhoto, wallElephants, wallBuddha]) {
      t.anisotropy = 8;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      t.needsUpdate = true;
    }
  }, [frontPhoto, wallElephants, wallBuddha]);

  // photo aspect: square-ish but we still fit it inside frame
  const screen = useMemo(() => {
    const maxW = 10.1;
    const maxH = 2.65;
    // default to 1:1 if texture hasn't loaded dimensions yet
    const img = (frontPhoto as unknown as { image?: { width?: number; height?: number } })?.image;
    const aspect = img?.width && img?.height ? img.width / img.height : 1;
    let w = maxW;
    let h = w / aspect;
    if (h > maxH) {
      h = maxH;
      w = h * aspect;
    }
    return { w, h };
  }, [frontPhoto]);

  return (
    <group>
      {/* light marble-ish floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[26, 20]} />
        <meshToonMaterial color="#dbd8d3" gradientMap={grad} />
      </mesh>

      {/* turf ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 3.2, -1]} receiveShadow>
        <planeGeometry args={[26, 16]} />
        <meshToonMaterial color="#163c2f" gradientMap={grad} />
      </mesh>

      {/* green walls */}
      <RoundedBox position={[0, 1.45, -7.2]} args={[26, 3.0, 0.25]} radius={0.06} castShadow receiveShadow>
        <meshToonMaterial color="#1f4d3f" gradientMap={grad} />
      </RoundedBox>
      {/* side walls base */}
      <RoundedBox position={[-6.3, 1.45, -1.2]} args={[0.25, 3.0, 12]} radius={0.06} castShadow receiveShadow>
        <meshToonMaterial color="#1f4d3f" gradientMap={grad} />
      </RoundedBox>
      <RoundedBox position={[6.3, 1.45, -1.2]} args={[0.25, 3.0, 12]} radius={0.06} castShadow receiveShadow>
        <meshToonMaterial color="#1f4d3f" gradientMap={grad} />
      </RoundedBox>

      {/* side walls as full mural textures (simple planes so the photo is always visible) */}
      <mesh position={[-6.16, 1.45, -1.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[12, 3.0]} />
        <meshBasicMaterial map={wallBuddha} toneMapped={false} side={2} />
      </mesh>
      <mesh position={[6.16, 1.45, -1.2]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[12, 3.0]} />
        <meshBasicMaterial map={wallElephants} toneMapped={false} side={2} />
      </mesh>

      {/* entrance bright window/glow (matches photos) */}
      <mesh position={[0, 1.55, 4.9]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[6.8, 3.2]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <pointLight position={[0, 2.0, 4.2]} intensity={1.2} distance={14} color="#ffffff" />

      {/* right wall fans */}
      <WallFan position={[6.15, 2.35, 1.2]} rotationY={-Math.PI / 2} />
      <WallFan position={[6.15, 2.35, -1.2]} rotationY={-Math.PI / 2} />

      {/* Video reference wall (centered on back wall) */}
      <RoundedBox
        position={[0, 1.55, -7.02]}
        args={[10.6, 3.05, 0.12]}
        radius={0.1}
        smoothness={6}
      >
        <meshStandardMaterial color="#244f41" roughness={0.85} metalness={0.02} />
      </RoundedBox>

      <RoundedBox
        position={[0, 1.55, -6.95]}
        args={[10.1, 2.65, 0.02]}
        radius={0.08}
        smoothness={6}
      >
        {/* Photo wall (fits without cropping) */}
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[screen.w, screen.h]} />
          <meshBasicMaterial map={frontPhoto} toneMapped={false} />
        </mesh>
      </RoundedBox>

      <RoundedBox
        position={[3.5, 0.52, -5.8]}
        args={[4.6, 1.05, 1.0]}
        radius={0.06}
        smoothness={4}
        castShadow
      >
        <meshPhysicalMaterial
          color="#3d2a22"
          roughness={0.55}
          metalness={0.05}
          clearcoat={0.1}
        />
      </RoundedBox>

      {/* counter at the back (no standing waiter here) */}
      <Counter position={[0, 0.55, -6.25]} />

      {/* Left chair: customer walks & sits → waiter comes from counter → talk */}
      <ChairWithBack position={CHAIR_POS} rotationY={Math.PI / 2} />
      {scenePhase === "customer_walk" && (
        <CustomerWalker
          from={CUSTOMER_FROM}
          to={CUSTOMER_WALK_END}
          onArrive={() => setScenePhase("waiter_walk")}
        />
      )}
      {(scenePhase === "waiter_walk" || scenePhase === "done") && (
        <CustomerSeated position={CHAIR_POS} />
      )}
      {scenePhase === "waiter_walk" && (
        <WaiterWalker
          from={WAITER_COUNTER}
          to={WAITER_NEAR_CUSTOMER}
          onArrive={() => {
            setScenePhase("done");
            onTalk({
              open: true,
              idx: 0,
              lines: [
                {
                  who: "customer",
                  text: "Hi!",
                },
                {
                  who: "waiter",
                  text:
                    "Welcome to Kitchen Garden Concierge. Do you want to order online food, reserve a table, or explore our 3D menu?",
                },
                {
                  who: "customer",
                  text: "I want to see the menu and reserve this type of seat.",
                },
                {
                  who: "waiter",
                  text: "Perfect. Use the buttons below to order online, reserve the left chair, or open the 3D menu experience.",
                },
              ],
            });
          }}
        />
      )}
      {scenePhase === "done" && <WaiterStanding position={WAITER_NEAR_CUSTOMER} />}

      {/* booths rows similar to photos */}
      {[-4.7, -3.2, -1.7, -0.2, 1.3].map((z, i) => (
        <group key={`L-${i}`}>
          <Booth position={[-4.6, 0.28, z]} rotation={Math.PI} />
          <mesh
            position={[-4.6, 0.85, z + 0.2]}
            onClick={() => onPickTable(`Left Booth ${i + 1}`)}
          >
            <boxGeometry args={[1.4, 1.2, 1.2]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>
        </group>
      ))}
      {[-3.6, -2.1, -0.6, 0.9].map((z, i) => (
        <group key={`R-${i}`}>
          <RedBooth position={[3.9, 0.28, z]} rotation={0} />
          <mesh
            position={[3.9, 0.85, z + 0.2]}
            onClick={() => onPickTable(`Right Booth ${i + 1}`)}
          >
            <boxGeometry args={[1.4, 1.2, 1.2]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>
        </group>
      ))}

      {/* long family table */}
      <LongTable position={[0.2, 0.72, -0.3]} />
      <mesh position={[0.2, 0.95, -0.3]} onClick={() => onPickTable("Family Table")}>
        <boxGeometry args={[6.3, 1.2, 1.8]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      {/* planters */}
      <Planter position={[-1.2, 0.28, 1.6]} />
      <Planter position={[-0.2, 0.28, 0.4]} />
      <Planter position={[0.8, 0.28, -0.8]} />
      <Planter position={[1.9, 0.28, -2.0]} />

      <Pendant position={[0, 2.35, -1.2]} />
      <Pendant position={[-3.2, 2.35, 1.5]} />
      <Pendant position={[3.2, 2.35, 1.5]} />

      {/* a few floating tables (accent) */}
      <TableSet position={[-1.8, 0.45, -3.3]} rotation={0.05} />
      <TableSet position={[1.9, 0.45, -3.0]} rotation={-0.05} />

      <RoundedBox position={[0.8, 0.2, -3.6]} args={[0.7, 0.4, 0.55]} radius={0.05} castShadow>
        <meshPhysicalMaterial
          color="#c45c3e"
          emissive="#4a1510"
          emissiveIntensity={0.15}
          roughness={0.4}
        />
      </RoundedBox>

      <ContactShadows
        position={[0, 0.02, 0]}
        opacity={0.55}
        scale={14}
        blur={2.8}
        far={5}
        color="#000000"
      />

      <Sparkles
        count={24}
        scale={[14, 2.8, 14]}
        size={1.4}
        speed={0.25}
        opacity={0.35}
        color="#ffd6a8"
        position={[0, 2.4, -1.6]}
      />

      <ambientLight intensity={0.22} />
      <directionalLight
        position={[8, 10, 6]}
        intensity={0.45}
        color="#ffe8d0"
        castShadow
      />
      <KeySpot />
      <pointLight position={[0, 2.4, 2.8]} intensity={0.35} color="#ffd6a8" distance={16} />
    </group>
  );
}

function Scene({ onTalk, onPickTable }: { onTalk: (s: TalkState) => void; onPickTable: PickTable }) {
  const roomKey = useMemo(() => "photoWall", []);

  return (
    <>
      <fog attach="fog" args={["#07110e", 8, 30]} />
      <color attach="background" args={["#07110e"]} />
      <Suspense fallback={null}>
        <Environment preset="city" environmentIntensity={0.62} />
      </Suspense>
      <DiningRoom key={roomKey} onTalk={onTalk} onPickTable={onPickTable} />
      <OrbitControls
        enablePan
        enableDamping
        dampingFactor={0.05}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI / 2 - 0.06}
        minDistance={2.6}
        maxDistance={13}
        target={[0.15, 1.0, -0.35]}
      />
    </>
  );
}

useGLTF.preload(CUSTOMER_GLB_URL);

export function ExplorePage() {
  const [talk, setTalk] = useState<TalkState>({ open: false });
  const navigate = useNavigate();

  const onPickTable: PickTable = (tableId) => {
    try {
      localStorage.setItem("kg-selected-table", tableId);
    } catch {
      // ignore
    }
    navigate(`/?book=1&table=${encodeURIComponent(tableId)}`);
  };

  function onTalkNext() {
    setTalk((t) => {
      if (!t.open) return t;
      const next = Math.min(t.lines.length - 1, t.idx + 1);
      return { ...t, idx: next };
    });
  }

  function onTalkBookTable() {
    onPickTable(DEFAULT_CONVO_TABLE_ID);
  }

  function onTalkOpenMenu() {
    navigate("/menu");
  }

  function onTalkView3DMenu() {
    navigate("/menu?experience=3d");
  }

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-moss transition hover:text-moss-light"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to home
        </Link>
        <h1 className="font-display mt-6 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Kitchen Garden 3D Concierge
        </h1>
        <p className="mt-3 max-w-2xl text-balance text-base leading-relaxed text-mist">
          Explore the dining room, meet the waiter, pick a table, and continue to
          online ordering or reservation from the same guided experience.
        </p>
      </div>

      <div className="relative mx-auto mb-10 w-full max-w-6xl flex-1 px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-night shadow-[0_32px_80px_-20px_rgba(6,8,12,0.85)] ring-1 ring-white/5">
          <div
            className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-night/60 via-transparent to-transparent"
            aria-hidden
          />
          <div className="absolute left-4 top-4 z-20 inline-flex items-center gap-2 rounded-full border border-white/10 bg-night/60 px-4 py-2 text-xs font-semibold text-white/80 backdrop-blur-md">
            <ImageIcon className="h-4 w-4" aria-hidden />
            Concierge view
          </div>
          <Canvas
            shadows
            camera={{ position: [3.1, 1.78, 4.85], fov: 50, near: 0.1, far: 80 }}
            className="aspect-[16/10] min-h-[320px] w-full sm:min-h-[420px] md:min-h-[480px]"
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
          >
            <Scene onTalk={setTalk} onPickTable={onPickTable} />
          </Canvas>
          {talk.open ? (
            <div className="absolute right-4 top-4 z-30 max-w-[min(440px,92%)] rounded-3xl border border-white/10 bg-night/80 p-4 text-sm text-white/85 shadow-2xl backdrop-blur-md sm:p-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
                    Kitchen Garden Concierge
                  </p>
                  <p className="mt-1 text-xs text-white/45">
                    {talk.lines[talk.idx]?.who === "waiter" ? "Waiter speaking" : "Customer speaking"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTalk({ open: false })}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/10"
                >
                  Close
                </button>
              </div>
              <p className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-4 leading-relaxed">
                {talk.lines[talk.idx]?.text}
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={onTalkOpenMenu}
                  className="rounded-2xl bg-moss px-4 py-3 text-xs font-semibold text-paper shadow-md shadow-moss/20 hover:bg-moss-light"
                >
                  Order Online
                </button>
                <button
                  type="button"
                  onClick={onTalkBookTable}
                  className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs font-semibold text-white/85 hover:bg-white/15"
                >
                  Reserve Table
                </button>
                <button
                  type="button"
                  onClick={onTalkView3DMenu}
                  className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs font-semibold text-white/85 hover:bg-white/15"
                >
                  View 3D Menu
                </button>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onTalkNext}
                  disabled={talk.idx >= talk.lines.length - 1}
                  className="rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white/85 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
                <p className="text-xs text-white/50">Tap a table in the room to reserve it.</p>
              </div>
            </div>
          ) : null}
          <p className="pointer-events-none absolute bottom-4 left-1/2 z-20 max-w-[90%] -translate-x-1/2 rounded-full border border-white/10 bg-night/75 px-4 py-2.5 text-center text-xs font-medium text-white/70 backdrop-blur-md sm:text-sm">
            Drag to orbit · scroll to zoom · tap booths or the family table to reserve
          </p>
        </div>
      </div>
    </div>
  );
}
