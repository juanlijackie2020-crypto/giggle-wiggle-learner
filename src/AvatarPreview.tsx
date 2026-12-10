import { useState, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Avatar, Box } from "./game/Avatar";
import type { Appearance } from "./game/state";
function Ready({ done }: { done: () => void }) {
  const first = useRef(true);
  useFrame(() => {
    if (first.current) {
      first.current = false;
      done();
    }
  });
  return null;
}
export default function AvatarPreview({
  appearance,
  desertGear = false,
  equipment = { pickaxe: true, backpack: true },
}: {
  appearance: Appearance;
  desertGear?: boolean;
  equipment?: { pickaxe: boolean; backpack: boolean };
}) {
  const [ready, setReady] = useState(false);
  return (
    <div
      data-ready={ready}
      className="avatar-preview"
      aria-label="可拖动旋转的角色预览"
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [2, 1.6, -3.6], fov: 38 }}
        gl={{ antialias: true }}
      >
        <Ready done={() => setReady(true)} />
        <color attach="background" args={["#d8ede1"]} />
        <ambientLight intensity={0.45} />
        <hemisphereLight args={["#fff6de", "#789e93", 1.1]} />
        <directionalLight position={[2, 5, -4]} color="#fff1d9" intensity={2.2} castShadow shadow-mapSize={[512,512]} shadow-normalBias={0.03} />
        <directionalLight position={[-3, 2, 3]} color="#b9e5ff" intensity={0.6} />
        <group rotation={[0, -0.2, 0]}>
          <Avatar
            appearance={appearance}
            {...equipment}
            desertGear={desertGear}
          />
        </group>
        <Box p={[0, -0.73, 0]} s={[1.6, 0.12, 1.4]} c="#87bba0" />
        <mesh position={[0,-0.88,0]} receiveShadow>
          <cylinderGeometry args={[1.3,1.4,0.2,48]} />
          <meshStandardMaterial color="#f8edcf" roughness={0.75} />
        </mesh>
        <OrbitControls
          enableDamping
          dampingFactor={0.1}
          enablePan={false}
          enableZoom={false}
          target={[0, 0.35, 0]}
          minPolarAngle={0.7}
          maxPolarAngle={1.8}
        />
      </Canvas>
      <span>{ready ? "拖动看看新装扮" : "正在准备 3D 换装镜…"}</span>
    </div>
  );
}
