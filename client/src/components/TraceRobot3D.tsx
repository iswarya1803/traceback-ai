import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { useWebGLSupport } from '../hooks/useWebGLSupport';

function TraceDetectiveMesh({ pointer }: { pointer: { x: number; y: number } }) {
  const rootRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const itemsRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (rootRef.current) {
      rootRef.current.position.y = Math.sin(t * 1.4) * 0.14;
      rootRef.current.rotation.y += (pointer.x * 0.45 - rootRef.current.rotation.y) * Math.min(1, delta * 4);
      rootRef.current.rotation.x += (-pointer.y * 0.2 - rootRef.current.rotation.x) * Math.min(1, delta * 4);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.7;
    }
    if (itemsRef.current) {
      itemsRef.current.rotation.y = t * 0.32;
    }
  });

  return (
    <group>
      {/* TRACE Detective Robot */}
      <group ref={rootRef}>
        {/* Head */}
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[1.05, 0.78, 0.85]} />
          <meshStandardMaterial color="#0B1426" metalness={0.65} roughness={0.25} />
        </mesh>
        {/* Glowing Cyan Visor */}
        <mesh position={[0, 0.74, 0.44]}>
          <boxGeometry args={[0.84, 0.36, 0.06]} />
          <meshStandardMaterial color="#00D9FF" emissive="#00D9FF" emissiveIntensity={1.1} />
        </mesh>
        {/* Visor Eyes */}
        <mesh position={[-0.2, 0.74, 0.48]}>
          <sphereGeometry args={[0.075, 16, 16]} />
          <meshStandardMaterial color="#060B18" />
        </mesh>
        <mesh position={[0.2, 0.74, 0.48]}>
          <sphereGeometry args={[0.075, 16, 16]} />
          <meshStandardMaterial color="#060B18" />
        </mesh>
        {/* Detective Antenna */}
        <mesh position={[0, 1.24, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.32, 12]} />
          <meshStandardMaterial color="#8B5CF6" metalness={0.7} roughness={0.2} />
        </mesh>
        <mesh position={[0, 1.43, 0]}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={1.2} />
        </mesh>
        {/* Torso */}
        <mesh position={[0, -0.15, 0]}>
          <cylinderGeometry args={[0.56, 0.44, 0.92, 20]} />
          <meshStandardMaterial color="#111E38" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Chest Holographic Scanner Lens */}
        <mesh ref={ringRef} position={[0, -0.1, 0.54]}>
          <torusGeometry args={[0.24, 0.04, 14, 32]} />
          <meshStandardMaterial color="#00D9FF" emissive="#00D9FF" emissiveIntensity={1.2} />
        </mesh>
        {/* Left & Right Floating Arms */}
        <mesh position={[-0.82, -0.1, 0]} rotation={[0, 0, 0.25]}>
          <capsuleGeometry args={[0.12, 0.48, 8, 12]} />
          <meshStandardMaterial color="#1A2B4C" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0.82, -0.1, 0]} rotation={[0, 0, -0.25]}>
          <capsuleGeometry args={[0.12, 0.48, 8, 12]} />
          <meshStandardMaterial color="#1A2B4C" metalness={0.5} roughness={0.3} />
        </mesh>
      </group>

      {/* Orbiting Holographic Lost Items (Backpack, Wallet, Phone, Keys, Watch) */}
      <group ref={itemsRef}>
        {/* Backpack */}
        <mesh position={[1.95, 0.5, 0]}>
          <boxGeometry args={[0.38, 0.48, 0.24]} />
          <meshStandardMaterial color="#00D9FF" wireframe />
        </mesh>
        {/* Wallet */}
        <mesh position={[-1.9, 0.3, 0.5]} rotation={[0.3, 0.4, 0]}>
          <boxGeometry args={[0.38, 0.26, 0.08]} />
          <meshStandardMaterial color="#8B5CF6" wireframe />
        </mesh>
        {/* Phone */}
        <mesh position={[0.9, -0.75, 1.65]} rotation={[0.2, -0.3, 0.1]}>
          <boxGeometry args={[0.22, 0.42, 0.04]} />
          <meshStandardMaterial color="#10B981" wireframe />
        </mesh>
        {/* Keys Torus */}
        <mesh position={[-1.1, -0.65, -1.5]}>
          <torusGeometry args={[0.16, 0.04, 10, 20]} />
          <meshStandardMaterial color="#00D9FF" emissive="#00D9FF" emissiveIntensity={0.6} />
        </mesh>
        {/* Watch */}
        <mesh position={[0, 1.35, -1.7]} rotation={[0.5, 0, 0]}>
          <cylinderGeometry args={[0.18, 0.18, 0.12, 16]} />
          <meshStandardMaterial color="#8B5CF6" emissive="#8B5CF6" emissiveIntensity={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function TraceSvgFallback() {
  return (
    <div
      role="img"
      aria-label="TRACE AI Detective Robot surrounded by holographic lost items"
      className="relative flex h-full w-full items-center justify-center rounded-2xl border border-[#00D9FF]/20 bg-[#0B1426]/60 p-6"
    >
      <svg viewBox="0 0 320 260" className="h-full max-h-72 w-full">
        <circle cx="160" cy="130" r="102" fill="none" stroke="#00D9FF" strokeDasharray="6 6" strokeOpacity="0.35" />
        <circle cx="160" cy="130" r="76" fill="none" stroke="#8B5CF6" strokeOpacity="0.35" />
        {/* TRACE Head */}
        <rect x="115" y="65" width="90" height="62" rx="14" fill="#111E38" stroke="#00D9FF" strokeWidth="2.5" />
        <rect x="128" y="80" width="64" height="24" rx="8" fill="#00D9FF" fillOpacity="0.88" />
        <circle cx="145" cy="92" r="5" fill="#060B18" />
        <circle cx="175" cy="92" r="5" fill="#060B18" />
        <line x1="160" y1="65" x2="160" y2="42" stroke="#8B5CF6" strokeWidth="3" />
        <circle cx="160" cy="38" r="6" fill="#10B981" />
        {/* Body */}
        <rect x="125" y="134" width="70" height="72" rx="18" fill="#111E38" stroke="#8B5CF6" strokeWidth="2" />
        <circle cx="160" cy="170" r="16" fill="none" stroke="#00D9FF" strokeWidth="3" />
        {/* Floating Item Badges */}
        <text x="34" y="80" fill="#00D9FF" fontSize="11" fontFamily="monospace">BACKPACK</text>
        <text x="236" y="75" fill="#8B5CF6" fontSize="11" fontFamily="monospace">WALLET</text>
        <text x="28" y="205" fill="#10B981" fontSize="11" fontFamily="monospace">KEYS</text>
        <text x="236" y="205" fill="#00D9FF" fontSize="11" fontFamily="monospace">PHONE</text>
      </svg>
    </div>
  );
}

export function TraceRobot3D() {
  const { webglSupported, prefersReducedMotion } = useWebGLSupport();
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  if (!webglSupported || prefersReducedMotion) {
    return <TraceSvgFallback />;
  }

  return (
    <div
      className="relative h-80 w-full sm:h-96"
      aria-label="Interactive 3D TRACE AI Detective Robot"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        setPointer({ x, y });
      }}
      onMouseLeave={() => setPointer({ x: 0, y: 0 })}
    >
      <div className="pointer-events-none absolute inset-4 rounded-full bg-[#00D9FF]/10 blur-3xl" />
      <Canvas camera={{ position: [0, 0.35, 4.4], fov: 45 }} dpr={[1, 1.5]}>
        <ambientLight intensity={0.75} />
        <pointLight position={[4, 4, 4]} intensity={1.8} color="#00D9FF" />
        <pointLight position={[-4, -2, 3]} intensity={1.2} color="#8B5CF6" />
        <TraceDetectiveMesh pointer={pointer} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-[#00D9FF]/30 bg-[#060B18]/85 px-3 py-1 font-mono text-[11px] text-[#00D9FF]">
        TRACE • Autonomous Evidence Agent
      </div>
    </div>
  );
}
