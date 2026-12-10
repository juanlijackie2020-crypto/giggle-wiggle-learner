import { CLOUD_ORE_RANGE, cloudOres, type CloudOreId } from "./materials";
import { cloudLandmarks, type CloudId } from "./garden";
import { useLayoutEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { Vector3, type Group, type Mesh } from "three";
import { dampAngle, type AvatarMotion } from "../game/motion";
import { useReducedMotion } from "../game/useReducedMotion";
import { playTone } from "../game/sound";
import { Avatar } from "../game/Avatar";
import { clearInput, input } from "../game/input";
import { questions } from "./state";
import type { Save } from "../game/state";
import {
  ISLAND_SPACING,
  platforms,
  gardenZ,
  canJump,
  PlayClock,
  supportAt,
  tileRemaining,
  tiles,
} from "./bridge";

type Props = {
  save: Save;
  paused: boolean;
  onLand: (island: number) => void;
  onFall: () => void;
  onMine: (id: CloudOreId) => void;
  onMineNotice: (message: string) => void;
  onNearOre: (id: CloudOreId | null) => void;
  onDiscover: (id: CloudId) => void;
  status: HTMLDivElement | null;
};

function World({
  save,
  paused,
  onLand,
  onFall,
  onDiscover,
  onMine,
  onMineNotice,
  onNearOre,
  status,
}: Props) {
  const avatar = useRef<Group>(null);
  const lid = useRef<Mesh>(null);
  const motion = useRef<AvatarMotion>({ speed: 0, airborne: false });
  const reduced = useReducedMotion();
  const cameraTarget = useRef(new Vector3());
  const cameraPosition = useRef(new Vector3());
  const desiredTarget = useRef(new Vector3());
  const cameraReady = useRef(false);
  const checkpoint = useRef(save.sky.checkpoint);
  const player = useRef({
    x: 0,
    y: 0,
    z: -checkpoint.current * ISLAND_SPACING,
    vy: 0,
    grounded: true,
  });
  const starts = useRef(new Map<string, number>());
  const clock = useRef(new PlayClock());
  const countdown = useRef("");
  const jumpRequestedAt = useRef(-Infinity);
  const supportedAt = useRef(0);
  const oreNearby = useRef<CloudOreId | null>(null);
  const [swing, setSwing] = useState(0);
  const discovered = useRef(new Set(save.sky.clouds));
  const chestOpen = save.sky.claimed && save.sky.answered === questions.length;
  const [digits, setDigits] = useState<Record<string, number>>({});

  useLayoutEffect(() => {
    if (paused) {
      clock.current.pause();
      jumpRequestedAt.current = -Infinity;
    }
  }, [paused]);

  useFrame(({ camera }, delta) => {
    const p = player.current;
    if (paused || document.hidden) {
      clock.current.pause();
    } else {
      const now = clock.current.tick(performance.now());
      const axis = (positive: string[], negative: string[]) =>
        Number(positive.some((key) => input.keys.has(key))) -
        Number(negative.some((key) => input.keys.has(key)));
      const dx = input.x + axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]);
      const dz = input.z + axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]);
      const speed = 4.4 / Math.max(1, Math.hypot(dx, dz));
      if (input.jump) jumpRequestedAt.current = now;
      input.jump = false;
      const frame = Math.min(delta, 0.067);
      const steps = Math.max(1, Math.ceil(frame * 120));
      const dt = frame / steps;
      for (let step = 0; step < steps; step++) {
        if (canJump(now, jumpRequestedAt.current, supportedAt.current)) {
          p.vy = 6.3;
          playTone("jump", save.muted);
          jumpRequestedAt.current = -Infinity;
          supportedAt.current = -Infinity;
        }
        const previousY = p.y;
        p.x += dx * speed * dt;
        p.z += dz * speed * dt;
        p.vy -= 18 * dt;
        p.y += p.vy * dt;
        const support =
          previousY >= 0 && p.y <= 0
            ? supportAt(p.x, p.z, starts.current, now)
            : undefined;
        p.grounded = !!support;
        if (support) {
          p.y = 0;
          p.vy = 0;
          supportedAt.current = now;
          if (
            support.segment !== undefined &&
            !starts.current.has(support.id)
          ) {
            starts.current.set(support.id, now);
          }
          if (support.island === checkpoint.current + 1) {
            checkpoint.current = support.island;
            onLand(support.island);
          }
        }
        if (p.y < -6) {
          for (const tile of tiles) {
            if (
              tile.segment === checkpoint.current ||
              (tile.segment === -1 && checkpoint.current === 0)
            )
              starts.current.delete(tile.id);
          }
          Object.assign(p, {
            x: 0,
            y: 0,
            z: -checkpoint.current * ISLAND_SPACING,
            vy: 0,
            grounded: true,
          });
          clearInput();
          jumpRequestedAt.current = -Infinity;
          supportedAt.current = now;
          onFall();
          break;
        }
      }
      if (p.grounded && checkpoint.current >= 1) {
        const cloud = cloudLandmarks.find(
          ({ id, x, z }) =>
            !discovered.current.has(id) &&
            Math.hypot(p.x - x, p.z - (gardenZ + z)) < 0.85,
        );
        if (cloud) {
          discovered.current.add(cloud.id);
          onDiscover(cloud.id);
        }
      }
      const ore = p.grounded
        ? cloudOres.find(
            ({ id, x, z }) =>
              !save.sky.mined.includes(id) &&
              Math.hypot(p.x - x, p.z - z) <= CLOUD_ORE_RANGE,
          )
        : undefined;
      if ((ore?.id ?? null) !== oreNearby.current) {
        oreNearby.current = ore?.id ?? null;
        onNearOre(oreNearby.current);
      }
      if (input.keys.delete("KeyF")) {
        if (!save.equipment.pickaxe) onMineNotice("请先在背包装备青晶工具镐。");
        else if (!ore) onMineNotice("站稳并靠近发光的云晶矿，再挥镐采集。");
        else {
          setSwing((value) => value + 1);
          onMine(ore.id);
        }
      }
      if (avatar.current && (dx || dz))
        avatar.current.rotation.y = dampAngle(avatar.current.rotation.y, Math.atan2(-dx, -dz), delta);
      motion.current = { speed: Math.min(1, Math.hypot(dx, dz)), airborne: !p.grounded };
      const next = Object.fromEntries(
        [...starts.current].map(([id, start]) => [
          id,
          Math.ceil(tileRemaining(start, now) / 1000),
        ]),
      );
      const signature = JSON.stringify(next);
      if (signature !== countdown.current) {
        countdown.current = signature;
        setDigits(next);
      }
    }
    // Avatar geometry is centred on the physics capsule; sky coordinates are feet.
    avatar.current?.position.set(p.x, p.y + 0.66, p.z);
    const cameraY = Math.max(-1.5, p.y);
    cameraPosition.current.set(p.x + 3.2, cameraY + 6.7, p.z + 7);
    const snap = !cameraReady.current || reduced || camera.position.distanceTo(cameraPosition.current) > 9;
    const blend = snap ? 1 : 1 - Math.exp(-10 * Math.min(delta, 0.1));
    camera.position.lerp(cameraPosition.current, blend);
    cameraTarget.current.lerp(desiredTarget.current.set(p.x, cameraY, p.z - 2.4), blend);
    camera.lookAt(cameraTarget.current);
    cameraReady.current = true;
    // Reward dialogs pause gameplay, but the cosmetic opening must finish.
    if (lid.current) {
      const blend = reduced ? 1 : 1 - Math.exp(-8 * Math.min(delta, 0.1));
      lid.current.rotation.x += ((chestOpen ? -0.95 : 0) - lid.current.rotation.x) * blend;
      lid.current.position.y += ((chestOpen ? 0.97 : 0.67) - lid.current.position.y) * blend;
      lid.current.position.z += ((chestOpen ? -0.35 : 0) - lid.current.position.z) * blend;
    }
    if (status) {
      status.dataset.x = p.x.toFixed(2);
      status.dataset.y = p.y.toFixed(2);
      status.dataset.z = p.z.toFixed(2);
      status.dataset.grounded = String(p.grounded);
      status.dataset.chestAngle = (lid.current?.rotation.x ?? 0).toFixed(2);
      status.dataset.tile = p.grounded
        ? (supportAt(p.x, p.z, starts.current, clock.current.now)?.id ?? "")
        : "";
    }
  });

  return (
    <>
      <color attach="background" args={["#a6dcff"]} />
      <fog attach="fog" args={["#a6dcff", 26, 80]} />
      <hemisphereLight args={["#fff7e2", "#8496ce", 1.55]} />
      <directionalLight position={[-12, 6, -15]} color="#a8d8ff" intensity={0.5} />
      <directionalLight position={[5, 12, 8]} color="#fff2d1" intensity={2.1} />
      {platforms
        .filter((tile) => digits[tile.id] !== 0)
        .map((tile) => (
          <group key={tile.id} position={[tile.x, 0, tile.z]}>
            <mesh position={[0, tile.island === undefined ? -0.3 : -0.27, 0]}>
              <boxGeometry
                args={[
                  tile.width,
                  tile.island === undefined ? 0.6 : 0.54,
                  tile.depth,
                ]}
              />
              <meshStandardMaterial
                color={digits[tile.id] === 1 ? "#e24a64" : tile.color}
              />
            </mesh>
            {tile.island !== undefined && (
              <>
                <mesh position={[0, -1.31, 0]}>
                  <boxGeometry
                    args={[tile.width * 0.87, 2, tile.depth * 0.87]}
                  />
                  <meshStandardMaterial color="#a47c8d" />
                </mesh>
                <mesh position={[-2.8, 0.65, -1]}>
                  <boxGeometry args={[0.12, 1.3, 0.12]} />
                  <meshStandardMaterial color="#f0ebdd" />
                </mesh>
                <mesh position={[-2.43, 1.14, -1]}>
                  <boxGeometry args={[0.65, 0.34, 0.08]} />
                  <meshStandardMaterial color="#495ec1" />
                </mesh>
              </>
            )}
            {digits[tile.id] > 0 && (
              <Html
                center
                zIndexRange={[4, 1]}
                position={[0, 0.25, 0]}
                style={{ pointerEvents: "none" }}
              >
                <span
                  className="sky-countdown"
                  data-testid={tile.id}
                  data-seconds={digits[tile.id]}
                  data-paused={paused}
                >
                  {digits[tile.id]}
                </span>
              </Html>
            )}
          </group>
        ))}
      {cloudOres
        .filter(({ id }) => !save.sky.mined.includes(id))
        .map(({ id, x, z }) => (
          <group key={id} position={[x, 0, z]}>
            <mesh position={[0, 0.13, 0]}>
              <boxGeometry args={[0.78, 0.26, 0.7]} />
              <meshStandardMaterial color="#526a94" />
            </mesh>
            <mesh position={[0, 0.45, 0]} rotation={[0, Math.PI / 4, 0]}>
              <boxGeometry args={[0.39, 0.65, 0.39]} />
              <meshStandardMaterial
                color="#85ffe9"
                emissive="#17a899"
                emissiveIntensity={0.45}
              />
            </mesh>
            <mesh position={[0.27, 0.29, 0.12]}>
              <boxGeometry args={[0.19, 0.34, 0.19]} />
              <meshStandardMaterial color="#abe9ff" />
            </mesh>
          </group>
        ))}
      {cloudLandmarks.map((cloud) => (
        <group key={cloud.id} position={[cloud.x, 0, gardenZ + cloud.z]}>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.95, 0.08, 0.95]} />
            <meshStandardMaterial
              color={save.sky.clouds.includes(cloud.id) ? "#519496" : "#f7f1dc"}
            />
          </mesh>
          {cloud.shape.flatMap((row, y) =>
            Array.from(
              row,
              (pixel, x) =>
                pixel === "1" && (
                  <mesh
                    key={`${x}-${y}`}
                    position={[(x - 2) * 0.23, 1.8 - y * 0.23, 0]}
                  >
                    <boxGeometry args={[0.23, 0.23, 0.32]} />
                    <meshStandardMaterial color={cloud.color} />
                  </mesh>
                ),
            ),
          )}
          <Html
            center
            position={[0, 2.15, 0]}
            zIndexRange={[4, 1]}
            style={{ pointerEvents: "none" }}
          >
            <span className="sky-cloud-label">
              {save.sky.clouds.includes(cloud.id) ? "✓ " : ""}
              {cloud.name}
            </span>
          </Html>
        </group>
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <mesh
          key={i}
          position={[
            (i % 2 ? 1 : -1) * (8 + (i % 4) * 3),
            -4 - (i % 3),
            5 - i * 4,
          ]}
        >
          <boxGeometry args={[5 + (i % 3), 0.85, 3.5]} />
          <meshStandardMaterial color="#f4fbff" />
        </mesh>
      ))}
      <group position={[0, 0, -46.6]}>
        <mesh position={[0, 0.32, 0]}>
          <boxGeometry args={[1.3, 0.64, 0.85]} />
          <meshStandardMaterial color="#a66946" />
        </mesh>
        <mesh
          ref={lid}
          position={[0, 0.67, 0]}
        >
          <boxGeometry args={[1.35, 0.23, 0.9]} />
          <meshStandardMaterial color="#ffc75b" />
        </mesh>
      </group>
      <group ref={avatar}>
        <Avatar
          motion={motion}
          swing={swing}
          appearance={save.appearance}
          {...save.equipment}
          paused={paused}
        />
      </group>
    </>
  );
}
export default function SkyWorld(props: Props) {
  return (
    <Canvas
      dpr={1}
      gl={{ antialias: !props.save.lowQuality, powerPreference: "high-performance" }}
      camera={{ fov: 51, near: 0.1, far: 100 }}
      fallback={
        <p className="sky-fallback">
          此浏览器无法启动 3D 场景，请启用 WebGL 后重试。
        </p>
      }
    >
      <World {...props} />
    </Canvas>
  );
}
