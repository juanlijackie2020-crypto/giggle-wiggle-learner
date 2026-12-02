import { cloudLandmarks, gardenBadge, type CloudId } from "./garden";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { GameBoundary, Joystick } from "../GameUI";
import Inventory from "../Inventory";
import { clearInput, input } from "../game/input";
import { playTone } from "../game/sound";
import type { Action, Save } from "../game/state";
import { BRIDGE_COUNT, questions, RAINBOW_QUANTITY } from "./state";
import "./sky.css";

const SkyWorld = lazy(() => import("./World"));
type Panel = "welcome" | "play" | "pause" | "quiz" | "reward" | "bag";
const movementKeys = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowLeft",
  "ArrowDown",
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
  const [lastCloud, setLastCloud] = useState<CloudId | null>(null);
  const [falls, setFalls] = useState(0);
  const [hint, setHint] = useState(false);
  const [error, setError] = useState(false);
  const paused = externalPaused || hidden || panel !== "play" || error;
  const sky = save.sky;
  const question = questions[sky.answered];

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
      } else input.keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => input.keys.delete(e.code);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [paused]);

  const resume = () => setPanel("play");
  const restart = () => {
    dispatch({ type: "sky", action: { type: "restart" } });
    setFalls(0);
    setLastCloud(null);
    setHint(false);
    setMount((key) => key + 1);
    resume();
  };

  return (
    <main className="sky-app">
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
              onFall={() => setFalls((count) => count + 1)}
            />
          </Suspense>
        </GameBoundary>
      </div>
      <header className="sky-header">
        <strong>☁ 天空方块岛</strong>
        <nav aria-label="天空冒险菜单">
          <button onClick={onLevels}>关卡</button>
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
              踩到彩虹方块后，3
              秒就会消失。右侧两块方块可以先练习，蓝旗是安全点。
            </p>
            <p>方向键或 WASD 移动，空格跳跃。手机用摇杆和跳跃按钮。</p>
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
