import { TILE_LIFETIME } from "./bridge";
import { cloudOres, type CloudOreId } from "./materials";
import { cloudLandmarks, gardenBadge, type CloudId } from "./garden";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { GameBoundary, Joystick } from "../GameUI";
import Inventory from "../Inventory";
import { clearInput, input } from "../game/input";
import { playTone } from "../game/sound";
import type { Action, Save } from "../game/state";
import { BRIDGE_COUNT, questions, RAINBOW_QUANTITY } from "./state";
import "./sky.css";

const SkyWorld = lazy(() => import("./World"));
type Panel = "welcome" | "play" | "pause" | "quiz" | "reward" | "bag" | "tasks";
const movementKeys = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowLeft",
  "ArrowDown",
  "KeyF",
  "ArrowRight",
  "Space",
]);

function Dialog({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="overlay sky-overlay">
      <section
        className="panel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <h2>{title}</h2>
        {children}
      </section>
    </div>
  );
}

export default function SkyApp({
  save,
  dispatch,
  onLevels,
  externalPaused,
  storageError,
}: {
  save: Save;
  dispatch: (action: Action) => void;
  onLevels: () => void;
  externalPaused: boolean;
  storageError: boolean;
}) {
  const [panel, setPanel] = useState<Panel>("welcome");
  const [status, setStatus] = useState<HTMLDivElement | null>(null);
  const [hidden, setHidden] = useState(document.hidden);
  const [mount, setMount] = useState(0);
  const [trackedTask, setTrackedTask] = useState<"route" | "ore" | null>(null);
  const [nearOre, setNearOre] = useState<CloudOreId | null>(null);
  const [mineNotice, setMineNotice] = useState("");
  const [lastCloud, setLastCloud] = useState<CloudId | null>(null);
  const [falls, setFalls] = useState(0);
  const [hint, setHint] = useState(false);
  const [error, setError] = useState(false);
  const paused = externalPaused || hidden || panel !== "play" || error;
  const music = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const track = music.current;
    if (!track) return;
    track.volume = save.effectsVolume * 0.26;
    if (paused || save.muted) track.pause();
    else void track.play().catch(() => {});
    return () => track.pause();
  }, [paused, save.muted, save.effectsVolume]);
  const sky = save.sky;
  const question = questions[sky.answered];
  const nextOre = cloudOres.find(({ id }) => !sky.mined.includes(id));
  const nextStop = ["第一座中途安全岛", "第二座中途安全岛", "宝箱岛"][
    sky.checkpoint
  ];
  const routeHint = nextStop
    ? `下一站：${nextStop}的蓝旗。`
    : "已经到达宝箱岛。";
  const oreHint = nextOre ? `下一处：${nextOre.name}。` : "三处云晶矿已采齐。";

  useEffect(() => {
    function visibility() {
      clearInput();
      setHidden(document.hidden);
    }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", clearInput);
    return () => {
      clearInput();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", clearInput);
    };
  }, []);
  useEffect(() => {
    clearInput();
    if (paused) return;
    const down = (e: KeyboardEvent) => {
      if (
        !movementKeys.has(e.code) ||
        (e.target instanceof HTMLButtonElement && e.code === "Space")
      )
        return;
      e.preventDefault();
      if (e.code === "Space") {
        if (!e.repeat) input.jump = true;
      } else if (e.code !== "KeyF" || !e.repeat) input.keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "KeyF") input.keys.delete(e.code);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [paused]);

  const resume = () => {
    if (!save.muted && !document.hidden && !externalPaused)
      void music.current?.play().catch(() => {});
    setPanel("play");
  };
  const restart = () => {
    dispatch({ type: "sky", action: { type: "restart" } });
    setFalls(0);
    setLastCloud(null);
    setNearOre(null);
    setMineNotice("");
    setHint(false);
    setMount((key) => key + 1);
    resume();
  };

  return (
    <main className="sky-app">
      <audio
        ref={music}
        src={`${import.meta.env.BASE_URL}audio/sky/rainbow-hop.mp3`}
        preload="none"
        loop
      />
      <div
        ref={setStatus}
        className="sky-world"
        data-testid="sky-world"
        data-checkpoint={sky.checkpoint}
      >
        <GameBoundary key={mount} onError={() => setError(true)}>
          <Suspense
            fallback={
              <p className="sky-fallback" role="status">
                正在载入天空方块岛…
              </p>
            }
          >
            <SkyWorld
              save={save}
              paused={paused}
              status={status}
              onLand={(island) => {
                dispatch({ type: "sky", action: { type: "land", island } });
                setFalls(0);
                playTone("collect", save.muted);
              }}
              onDiscover={(id) => {
                dispatch({ type: "sky", action: { type: "discover", id } });
                setLastCloud(id);
                playTone("collect", save.muted);
              }}
              onNearOre={(id) => {
                setNearOre(id);
                if (id) setMineNotice("");
              }}
              onMineNotice={setMineNotice}
              onMine={(id) => {
                dispatch({ type: "sky", action: { type: "mine", id } });
                setMineNotice("采到云晶 ×1，已放入背包。");
                playTone("collect", save.muted);
              }}
              onFall={() => setFalls((count) => count + 1)}
            />
          </Suspense>
        </GameBoundary>
      </div>
      <header className="sky-header">
        <strong>☁ 天空方块岛</strong>
        <nav aria-label="天空冒险菜单">
          <button onClick={onLevels}>关卡</button>
          <button onClick={() => setPanel("tasks")}>任务</button>
          <button onClick={() => setPanel("bag")}>背包</button>
          <button onClick={() => setPanel("pause")}>暂停</button>
        </nav>
      </header>
      <aside className="sky-progress">
        <strong>
          彩虹桥 {sky.checkpoint} / {BRIDGE_COUNT}
        </strong>
        <p>
          {sky.checkpoint === BRIDGE_COUNT
            ? "你到达宝箱岛啦！"
            : "沿彩虹跳到下一面蓝旗。"}
        </p>
        {sky.checkpoint === 1 && <p>右侧石路通往云端花园。</p>}
        {sky.checkpoint >= 1 && (
          <p>
            云形探索 {sky.clouds.length} / {cloudLandmarks.length}
          </p>
        )}
        {lastCloud && (
          <p role="status">
            {sky.clouds.length === cloudLandmarks.length
              ? `获得「${gardenBadge}」徽章！`
              : `发现${cloudLandmarks.find(({ id }) => id === lastCloud)?.name}！`}
          </p>
        )}
        {falls > 0 && (
          <p role="status">回到安全岛了，桥块已恢复。靠近边缘再跳。</p>
        )}
        {trackedTask && (
          <div className="sky-task-tracker">
            <strong>
              {trackedTask === "route"
                ? "追踪：安全岛巡游"
                : `追踪：云晶采集 ${sky.mined.length} / ${cloudOres.length}`}
            </strong>
            <p>{trackedTask === "route" ? routeHint : oreHint}</p>
          </div>
        )}
        {storageError && <p role="alert">浏览器无法保存进度。</p>}
        {sky.checkpoint === BRIDGE_COUNT && panel === "play" && (
          <button
            onClick={() =>
              setPanel(
                sky.claimed && sky.answered === questions.length
                  ? "reward"
                  : "quiz",
              )
            }
          >
            打开宝箱机关
          </button>
        )}
      </aside>
      {panel === "play" && !error && (
        <>
          <Joystick />
          {(nearOre || mineNotice) && (
            <p className="sky-mine-feedback" role="status">
              {mineNotice || "附近有云晶矿 · 按 F 或点挥镐"}
            </p>
          )}
          <button className="sky-mine" onClick={() => input.keys.add("KeyF")}>
            挥镐
          </button>
          <button
            className="sky-jump"
            onPointerDown={(e) => {
              e.preventDefault();
              input.jump = true;
            }}
            onClick={(e) => {
              if (e.detail === 0) input.jump = true;
            }}
          >
            跳跃
          </button>
        </>
      )}
      {error && !externalPaused && (
        <Dialog title="天空场景启动遇到问题">
          <button
            onClick={() => {
              setError(false);
              setMount((key) => key + 1);
            }}
          >
            重载本段
          </button>
          <button onClick={onLevels}>选择关卡</button>
        </Dialog>
      )}
      {!error &&
        panel !== "play" &&
        !externalPaused &&
        (panel === "welcome" ? (
          <Dialog title="欢迎来到天空方块岛">
            <p>
              踩到彩虹方块后，{TILE_LIFETIME / 1000}{" "}
              秒才会消失。右侧两块方块可以先练习，蓝旗是安全点。白色云海在桥下，跳跃时请瞄准彩色方块。
            </p>
            <p>
              方向键或 WASD
              移动，空格跳跃。手机用摇杆和跳跃按钮。打开「任务」可追踪安全岛和云晶矿。
            </p>
            <button className="primary" onClick={resume}>
              开始过桥
            </button>
          </Dialog>
        ) : panel === "pause" ? (
          <Dialog title="在云上休息一下">
            <button className="primary" onClick={resume}>
              继续过桥
            </button>{" "}
            <button onClick={restart}>重新挑战第三关</button>
            <p>
              <label>
                <input
                  type="checkbox"
                  checked={save.muted}
                  onChange={() => dispatch({ type: "mute" })}
                />{" "}
                静音
              </label>
            </p>
          </Dialog>
        ) : panel === "tasks" ? (
          <Dialog title="天空岛任务">
            <section className="sky-task-tracker">
              <strong>
                安全岛巡游 {sky.checkpoint} / {BRIDGE_COUNT}
              </strong>
              <p>{routeHint} 落地到达蓝旗所在的小岛会自动记录。</p>
              <button
                onClick={() => {
                  setTrackedTask("route");
                  resume();
                }}
              >
                追踪安全岛巡游
              </button>
            </section>
            <section className="sky-task-tracker">
              <strong>
                云晶采集 {sky.mined.length} / {cloudOres.length}
              </strong>
              <p>
                {oreHint} 装备工具镐，靠近矿点后按 F
                或点「挥镐」。跳过的矿点也可以在重玩时补采。
              </p>
              <button
                onClick={() => {
                  setTrackedTask("ore");
                  resume();
                }}
              >
                追踪云晶采集
              </button>
            </section>
            <button onClick={resume}>返回天空岛</button>
            {trackedTask && (
              <button
                onClick={() => {
                  setTrackedTask(null);
                  resume();
                }}
              >
                停止追踪
              </button>
            )}
          </Dialog>
        ) : panel === "bag" ? (
          <Dialog title="冒险背包">
            <Inventory save={save} dispatch={dispatch} />
            <button onClick={resume}>返回天空岛</button>
          </Dialog>
        ) : panel === "quiz" ? (
          <Dialog title="彩虹宝箱机关">
            {question ? (
              <>
                <p>
                  第 {sky.answered + 1} / {questions.length} 题
                </p>
                <strong>{question.prompt}</strong>
                <div className="sky-options">
                  {question.options.map((value) => (
                    <button
                      key={value}
                      onClick={() => {
                        setHint(value !== question.answer);
                        dispatch({
                          type: "sky",
                          action: {
                            type: "answer",
                            index: sky.answered,
                            value,
                          },
                        });
                      }}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                {hint && <p role="status">{question.hint}</p>}
              </>
            ) : (
              <button
                className="primary"
                onClick={() => {
                  dispatch({ type: "sky", action: { type: "claim" } });
                  if (!sky.claimed) playTone("reward", save.muted);
                  setPanel("reward");
                }}
              >
                开启彩虹宝箱
              </button>
            )}
            <button onClick={resume}>返回宝箱岛</button>
          </Dialog>
        ) : (
          <Dialog title="彩虹宝箱已开启">
            <p>永久收藏已拥有彩虹方块 ×{RAINBOW_QUANTITY}。</p>
            <button onClick={resume}>返回宝箱岛</button>
          </Dialog>
        ))}
    </main>
  );
}
