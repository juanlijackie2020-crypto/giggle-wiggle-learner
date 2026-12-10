import "./desert/desert.css";
import { GameBoundary, Loading, Joystick } from "./GameUI";
import Inventory, { ItemIcon } from "./Inventory";
import { WORLD, oreDeposits, landmarks, mapPoint } from "./game/expansion";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import type { Status, Controller } from "./game/Scene";
import {
  initialSave,
  emptyProgress,
  REWARD_ID,
  parseSave,
  mergePermanent,
  transition,
  SAVE_KEY,
  readyForChest,
  skins,
  shirts,
  type Action,
  type Save,
  outfits,
  outfitNames,
  shirtNames,
  palettes,
} from "./game/state";
import { collectibles, chestPosition, distance, animals } from "./game/world";
import { input, clearInput } from "./game/input";
import { tasks, taskMarkers } from "./game/tasks";
import { Dialogue } from "./Dialogue";
import { TaskBoard } from "./TaskBoard";
import { stopVoice, playVoice, voiceVolume } from "./game/dialogueAudio";
import "./style.css";
import "./polish.css";
import { useLevelMusic, MusicSetting } from "./LevelMusic";
import { WorldPostcard } from "./WorldPostcard";
import { LearningReport } from "./LearningReport";
import { playTone, setAudioMuted, setEffectsVolume } from "./game/sound";
const AvatarPreview = lazy(() => import("./AvatarPreview"));
const SkyApp = lazy(() => import("./sky/SkyApp"));
const DesertApp = lazy(() => import("./desert/DesertApp"));
const GameCanvas = lazy(() => import("./game/GameCanvas"));
function Map({ status, save }: { status: Status; save: Save }) {
  const pt = (x: number, z: number) => mapPoint(x, z);
  return (
    <div className="map">
      <span className="eyebrow">FOREST FIELD NOTES</span>
      <svg
        viewBox="0 0 140 150"
        role="img"
        aria-label="扩展森林地图：两座桥、白桦林、花甸和河畔小屋"
      >
        <rect width="140" height="150" rx="14" fill="#dce4c3" />
        <path d={`M8 ${pt(0, -4)[1]}H132`} stroke="#6cbccf" strokeWidth="10" />
        {[0, 24].map((x) => (
          <path
            key={x}
            d={`M${pt(x, 28).join(" ")}L${pt(x, -31).join(" ")}`}
            stroke="#f8edc3"
            strokeWidth="3"
          />
        ))}
        {[0, 24].map((x) => (
          <path
            key={x}
            d={`M${pt(x, -8).join(" ")}L${pt(x, 0).join(" ")}`}
            stroke="#a37843"
            strokeWidth="4"
          />
        ))}
        {landmarks.map((l) => (
          <g key={l.name}>
            <circle
              cx={pt(l.x, l.z)[0]}
              cy={pt(l.x, l.z)[1]}
              r="3"
              fill="#628c51"
            />
            <title>{l.name}</title>
          </g>
        ))}
        {collectibles
          .filter((c) => !save[c.kind].includes(c.id))
          .map((c) => (
            <circle
              key={c.id}
              cx={pt(c.position[0], c.position[2])[0]}
              cy={pt(c.position[0], c.position[2])[1]}
              r="2.2"
              fill={c.kind === "wood" ? "#956641" : "#e8a82f"}
            />
          ))}
        {oreDeposits
          .filter((o) => !save.mined.includes(o.id))
          .map((o) => (
            <circle
              key={o.id}
              cx={pt(o.position[0], o.position[2])[0]}
              cy={pt(o.position[0], o.position[2])[1]}
              r="2.5"
              fill="#19968c"
            />
          ))}
        <rect
          x={pt(0, -21)[0] - 3}
          y={pt(0, -21)[1] - 3}
          width="6"
          height="6"
          fill="#aa7847"
        />
        {taskMarkers
          .filter((m) => m.task === save.tasks.active)
          .map((m) => (
            <rect
              key={m.id}
              x={pt(m.position[0], m.position[2])[0] - 2}
              y={pt(m.position[0], m.position[2])[1] - 2}
              width="4"
              height="4"
              fill={
                (save.tasks.steps[m.task] ?? []).includes(m.id)
                  ? "#e8a82f"
                  : "#0067bc"
              }
            />
          ))}
        <circle
          cx={pt(status.x, status.z)[0]}
          cy={pt(status.x, status.z)[1]}
          r="3.5"
          fill="#fff"
          stroke="#3a6d61"
          strokeWidth="1.5"
        />
      </svg>
      <small>N ↑ · 青色矿点可用镐采集</small>
    </div>
  );
}
const initialStatus: Status = {
  x: 0,
  y: 1,
  z: 14,
  near: "",
  grounded: false,
  draws: 0,
  nearbyAnimals: [],
};
function ForestApp({
  save,
  dispatch,
  onLevels,
  externalPaused,
  storageError,
}: {
  save: Save;
  dispatch: (a: Action) => void;
  onLevels: () => void;
  externalPaused: boolean;
  storageError: boolean;
}) {
  const [started, setStarted] = useState(false),
    [ready, setReady] = useState(false),
    [rendererReady, setRendererReady] = useState(false),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [status, setStatus] = useState(initialStatus),
    [panel, setPanel] = useState<
      | "none"
      | "bag"
      | "avatar"
      | "quiz"
      | "help"
      | "pause"
      | "parent"
      | "tasks"
      | "dialogue"
    >("none"),
    [talkingAnimal, setTalkingAnimal] = useState<(typeof animals)[number]>(
      animals[0],
    ),
    [hint, setHint] = useState(""),
    [notice, setNotice] = useState(""),
    [hidden, setHidden] = useState(document.hidden),
    [taskOpen, setTaskOpen] = useState(false),
    [opening, setOpening] = useState(false),
    [restartConfirm, setRestartConfirm] = useState(false),
    [earnedReward, setEarnedReward] = useState(false);
  const controller = useRef<Controller | null>(null),
    noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    openingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useRef({ save, status, panel, started });
  live.current = { save, status, panel, started: started && !externalPaused };
  const paused =
    !started || panel !== "none" || hidden || !!error || externalPaused;
  const music = useLevelMusic("audio/forest/meadow-dance.mp3", paused, save);
  function notify(message: string) {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 4000);
  }
  useEffect(
    () => () => {
      clearTimeout(noticeTimer.current);
      clearTimeout(openingTimer.current);
    },
    [],
  );
  useEffect(() => {
    const visible = () => {
      setHidden(document.hidden);
      clearInput();
      if (document.hidden) stopVoice();
    };
    const blur = () => {
      clearInput();
      stopVoice();
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("blur", blur);
    };
  }, []);
  useEffect(() => {
    if (panel !== "dialogue") stopVoice();
    clearInput();
  }, [panel]);
  useEffect(() => {
    setEffectsVolume(save.effectsVolume);
  }, [save.effectsVolume]);
  function interact(requested?: string) {
    const {
      save: s,
      status: p,
      panel: currentPanel,
      started: playing,
    } = live.current;
    if (!playing || currentPanel !== "none") return;
    const id = requested ?? p.near;
    if (id.startsWith("marker:")) {
      const marker = taskMarkers.find((m) => m.id === id.slice(7));
      if (
        !marker ||
        marker.task !== s.tasks.active ||
        distance(p, marker.position) > 2
      )
        return;
      const before = s.tasks.steps[marker.task] ?? [];
      if (marker.id === "finish" && before.length < 3) {
        notify("先依次跳上三块木桩，再来终点。");
        return;
      }
      dispatch({ type: "task-step", task: marker.task, step: marker.id });
      notify(`发现 ${marker.name}！打开任务板查看进度。`);
      playTone("correct", s.muted);
      return;
    }
    if (id === "chest") {
      if (distance(p, chestPosition) > 2.8) {
        notify("靠近宝箱，再按互动。");
        return;
      }
      if (s.completed) {
        notify("这个宝箱已经领取过了，10 个木头方块在背包里。");
        return;
      }
      if (!readyForChest(s)) {
        notify(
          `宝箱需要 3 块木头和 5 块琥珀。还差 ${3 - s.wood.length} 块木头、${5 - s.amber.length} 块琥珀。`,
        );
        return;
      }
      setHint("");
      setPanel("quiz");
      clearInput();
      return;
    }
    const animal = animals.find((a) => a.id === id);
    if (animal) {
      if (!p.nearbyAnimals.includes(animal.id)) {
        notify("再靠近小动物一点，就可以交流了。");
        return;
      }
      setTalkingAnimal(animal);
      setPanel("dialogue");
      clearInput();
      notify(`${animal.name}：你好，小探险家！`);
      playTone("animal", s.muted);
      return;
    }
    const ore = oreDeposits.find((o) => o.id === id);
    if (ore) {
      if (distance(p, ore.position) > 2.65 || s.mined.includes(id)) return;
      if (!s.equipment.pickaxe) {
        notify("先打开背包装备工具镐，再来采矿。");
        return;
      }
      controller.current?.swing();
      dispatch({ type: "mine", id });
      playTone("collect", s.muted);
      notify("采到林间石英 ×1！已存入背包。");
      return;
    }
    const item = collectibles.find((c) => c.id === id);
    if (!item) {
      notify("靠近发光琥珀、木头或宝箱，再按互动。");
      return;
    }
    if (distance(p, item.position) > 2.65) {
      notify("再靠近一点，就可以收集了。");
      return;
    }
    if (s[item.kind].includes(item.id)) return;
    if (item.kind === "amber") {
      if (!s.equipment.pickaxe) {
        notify("先打开背包装备工具镐，再来采集琥珀。");
        return;
      }
      controller.current?.swing();
    }
    dispatch({ type: "collect", kind: item.kind, id: item.id });
    playTone("collect", s.muted);
    notify(item.kind === "wood" ? "收集到一块木头！" : "收集到一块森林琥珀！");
  }
  const lastSwing = useRef(0);
  function usePickaxe() {
    const current = live.current;
    if (!current.started || current.panel !== "none" || document.hidden) return;
    if (!current.save.equipment.pickaxe) {
      notify("先打开背包装备工具镐。");
      return;
    }
    if (performance.now() - lastSwing.current < 450) return;
    lastSwing.current = performance.now();
    if (
      current.status.near.startsWith("amber") ||
      current.status.near.startsWith("quartz")
    )
      interact(current.status.near);
    else {
      controller.current?.swing();
      notify("靠近金色琥珀或青白色石英矿，再挥镐。");
    }
  }
  const toolRef = useRef(usePickaxe);
  toolRef.current = usePickaxe;
  const interactRef = useRef(interact);
  interactRef.current = interact;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        setPanel((p) =>
          p === "none" && live.current.started ? "pause" : "none",
        );
        clearInput();
        return;
      }
      if (
        !live.current.started ||
        live.current.panel !== "none" ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "Space",
          "KeyE",
          "KeyF",
          "KeyB",
        ].includes(e.code)
      ) {
        e.preventDefault();
        input.keys.add(e.code);
        if (e.code === "Space" && !e.repeat) input.jump = true;
        if (e.code === "KeyE" && !e.repeat) interactRef.current();
        if (e.code === "KeyF" && !e.repeat) toolRef.current();
        if (e.code === "KeyB" && !e.repeat) setPanel("bag");
      }
    };
    const up = (e: KeyboardEvent) => input.keys.delete(e.code);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);
  function fail(message: string) {
    setError(message);
    setReady(false);
    clearInput();
    console.error("[Forest initialization]", message);
  }
  function retry() {
    setError("");
    setReady(false);
    setRendererReady(false);
    setAttempt((a) => a + 1);
  }
  useEffect(() => setAudioMuted(save.muted), [save.muted]);
  useEffect(() => voiceVolume(save.voiceVolume), [save.voiceVolume]);
  function toggleSound() {
    const muted = !save.muted;
    setAudioMuted(muted);
    if (muted) stopVoice();
    dispatch({ type: "mute" });
    if (!muted) playTone("collect", false);
  }
  function restartLevel() {
    clearTimeout(openingTimer.current);
    setOpening(false);
    dispatch({ type: "restart" });
    setPanel("none");
    setRestartConfirm(false);
    setHint("");
    clearInput();
    input.yaw = 0;
    input.pitch = 0.48;
    setReady(false);
    setRendererReady(false);
    setAttempt((a) => a + 1);
    notify("已重新开始。永久奖励和学习记录仍然保留。");
  }
  function openChest() {
    const earned = !save.rewardClaims.includes(REWARD_ID);
    setEarnedReward(earned);
    playTone("reward", save.muted);
    dispatch({ type: "open" });
    setPanel("none");
    setOpening(true);
    openingTimer.current = setTimeout(() => {
      setOpening(false);
      notify(
        earned
          ? "第一关完成！10 个木头方块已放入背包。"
          : "再次通关！永久奖励已领取，不重复发放。",
      );
    }, 1600);
  }
  const q = save.questionSet.questions[save.solved.length];
  const selectedTask = tasks.find((t) => t.id === save.tasks.active);
  const nearLabel = status.near.startsWith("quartz")
    ? "挥镐采集石英"
    : status.near.startsWith("marker:")
      ? "发现这里 · 互动"
      : status.near === "chest"
        ? save.completed
          ? "查看宝箱"
          : "打开宝箱"
        : status.near.startsWith("wood")
          ? "收集木头"
          : status.near.startsWith("amber")
            ? "挥镐采集琥珀"
            : status.near.startsWith("animal-")
              ? "和小动物交流"
              : "靠近物品互动";
  const all = readyForChest(save);
  const questionProgress = q
    ? (save.questionStats[q.id] ?? emptyProgress())
    : emptyProgress();
  return (
    <main className="game-shell forest-shell">
      {music.element}
      <div
        className="viewport"
        data-testid="world"
        data-x={status.x.toFixed(2)}
        data-y={status.y.toFixed(2)}
        data-z={status.z.toFixed(2)}
        data-grounded={status.grounded}
        data-drawcalls={status.draws}
        data-map-width={WORLD.maxX - WORLD.minX}
        data-pickaxe={save.equipment.pickaxe}
        data-backpack={save.equipment.backpack}
      >
        <GameBoundary key={attempt} onError={fail}>
          <Suspense fallback={null}>
            <GameCanvas
              save={save}
              paused={paused}
              onStatus={setStatus}
              onInteract={(id) => interactRef.current(id)}
              onCheckpoint={(index) => {
                dispatch({ type: "checkpoint", index });
                notify("已到达新的安全点。");
              }}
              onTaskStep={(task, step) =>
                dispatch({ type: "task-step", task, step })
              }
              onParkourReset={() => {
                dispatch({ type: "parkour-reset" });
                notify("回到木桩起点，再跳一次！主线收集物还在。");
              }}
              onBump={() =>
                notify("没关系！回到安全点，再试一次。收集物还在。")
              }
              controller={controller}
              onReady={() => setReady(true)}
              onRendererReady={() => setRendererReady(true)}
              onError={fail}
            />
          </Suspense>
        </GameBoundary>
      </div>
      <header className="topbar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            if (started) setPanel("help");
          }}
        >
          <span className="brand-icon">▦</span>
          <div>
            骞骞的学习方块世界<small>QIANQIAN’S VOXEL ADVENTURE</small>
          </div>
        </a>
        <div className="level-pill">
          <i /> LEVEL 01 <span>森林琥珀保卫战</span>
        </div>
        <div className="header-actions">
          <button onClick={onLevels}>关卡</button>
          {started && (
            <button aria-label="选择任务" onClick={() => setPanel("tasks")}>
              🧭 <span>任务</span>
            </button>
          )}
          <button
            aria-label={save.muted ? "开启音效" : "静音音效"}
            aria-pressed={save.muted}
            onClick={toggleSound}
          >
            {save.muted ? "♪̸" : "♫"}
          </button>
          <button
            aria-label="暂停游戏"
            onClick={() => {
              setPanel("pause");
              setRestartConfirm(false);
              clearInput();
            }}
          >
            Ⅱ
          </button>
          <button
            onClick={() => {
              setPanel("avatar");
              clearInput();
            }}
            aria-label="自定义角色"
          >
            ♙ <span>角色</span>
          </button>
          <button
            onClick={() => {
              setPanel("bag");
              clearInput();
            }}
            aria-label="打开背包"
          >
            ▣ <span>背包</span>
            <b>{save.woodBlocks}</b>
          </button>
          <button
            onClick={() => {
              setPanel("help");
              clearInput();
            }}
            aria-label="操作帮助"
          >
            ?
          </button>
        </div>
      </header>
      {!ready && !error && <Loading rendererReady={rendererReady} />}
      {started && (
        <>
          <aside className={`mission-card ${taskOpen ? "expanded" : ""}`}>
            <button
              className="mission-heading"
              onClick={() => setTaskOpen(!taskOpen)}
            >
              <span className="eyebrow">第一关 · 自由探索</span>
              <span className="mobile-expand">{taskOpen ? "−" : "＋"}</span>
            </button>
            <h1>
              森林琥珀<span>保卫战</span>
            </h1>
            <div className="mission-body">
              <p>沿着小路，寻找琥珀与藏起来的宝箱。</p>
              <div className={`task ${save.wood.length === 3 ? "done" : ""}`}>
                <span className="task-icon">▰</span>
                <div>
                  寻找木头<small>森林散落的建造材料</small>
                </div>
                <strong data-testid="wood-count">
                  {save.wood.length}
                  <em>/ 3</em>
                </strong>
              </div>
              <div className={`task ${save.amber.length === 5 ? "done" : ""}`}>
                <span className="task-icon amber">◆</span>
                <div>
                  收集琥珀<small>寻找金色的光芒</small>
                </div>
                <strong data-testid="amber-count">
                  {save.amber.length}
                  <em>/ 5</em>
                </strong>
              </div>
              <div className={`task ${save.completed ? "done" : ""}`}>
                <span className="task-icon">▣</span>
                <div>
                  解开数学宝箱
                  <small>
                    {save.completed
                      ? "宝藏已经收入背包"
                      : all
                        ? "宝箱准备好了，前往森林深处"
                        : "过桥后，继续向北探索"}
                  </small>
                </div>
                <strong>
                  {save.completed ? "✓" : `${save.solved.length}/3`}
                </strong>
              </div>
              <div className="reward-line">
                <span>第一关奖励</span>
                <strong>▰ 10 个木头方块</strong>
              </div>
            </div>
            <div className="safe-note">
              <i />
              {save.completed
                ? "森林守护者 · 已通关"
                : `安全点 ${save.checkpoint + 1} · 进度自动保存`}
            </div>
          </aside>
          {selectedTask && (
            <button className="tracked-task" onClick={() => setPanel("tasks")}>
              <span>
                {selectedTask.icon} {selectedTask.name}
              </span>
              <strong>
                {(save.tasks.steps[selectedTask.id] ?? []).length}/
                {selectedTask.steps.length}
              </strong>
              <small>
                {selectedTask.labels[
                  selectedTask.steps.findIndex(
                    (step) =>
                      !(save.tasks.steps[selectedTask.id] ?? []).includes(step),
                  )
                ] ?? "✓ 本轮完成 · 徽章已保存"}
              </small>
            </button>
          )}
          <Map status={status} save={save} />
          <div className="location-label">
            <span>THE AMBER WOODS</span>
            <strong>
              {status.x > 20
                ? status.z < -8
                  ? "河畔小屋"
                  : status.z > 18
                    ? "晴光花甸"
                    : "东岸石径"
                : status.x < -20
                  ? status.z < -20
                    ? "琥珀山径"
                    : "白桦林地"
                  : status.z > -1
                    ? "向阳林地"
                    : status.z > -8
                      ? "溪流木桥"
                      : "琥珀秘林"}
            </strong>
          </div>
          <div className="desktop-controls">
            <span>
              <kbd>W A S D</kbd> 移动
            </span>
            <span>
              <kbd>SPACE</kbd> 跳跃
            </span>
            <span>
              <kbd>E</kbd> 互动
            </span>
            <span>拖动鼠标转动视角</span>
          </div>
          {!paused && (
            <div className="tool-shortcut">
              <button aria-label="挥动工具镐" onClick={usePickaxe}>
                <ItemIcon kind="pickaxe" />
                <span>
                  <kbd>F</kbd> 挥镐
                </span>
              </button>
              <button aria-label="快捷背包" onClick={() => setPanel("bag")}>
                <ItemIcon kind="backpack" />
                <span>
                  <kbd>B</kbd> 背包
                </span>
              </button>
            </div>
          )}
          <div className="interact-prompt">
            <button onClick={() => interact()} disabled={!status.near}>
              <kbd>E</kbd> {nearLabel}
            </button>
          </div>
          {!paused && (
            <div className="touch-controls">
              <Joystick />
              <div className="touch-actions">
                <button
                  aria-label="跳跃"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    input.jump = true;
                  }}
                >
                  ↑<small>跳跃</small>
                </button>
                <button
                  className="touch-interact"
                  aria-label="互动"
                  onClick={() => interact()}
                >
                  ✦
                  <small>
                    {status.near.startsWith("animal-")
                      ? "交流"
                      : status.near.startsWith("amber") ||
                          status.near.startsWith("quartz")
                        ? "采矿"
                        : status.near === "chest"
                          ? "宝箱"
                          : "互动"}
                  </small>
                </button>
              </div>
              <span className="touch-look">滑动场景转动视角</span>
            </div>
          )}
        </>
      )}
      {!started && !error && (
        <section className="welcome">
          <div className="welcome-medallion" aria-hidden="true">✦</div>
          <div className="chapter-tag">CHAPTER 01 / THE AMBER WOODS</div>
          <h1>
            小小探险家，
            <br />
            <span>大大的冒险！</span>
          </h1>
          <p>
            穿过溪流，遇见小动物，寻找闪闪发光的琥珀。
            <br />
            用智慧打开宝箱，让想象力慢慢长大。
          </p>
          <div className="welcome-tags">
            <span>原创 3D 世界</span>
            <span>探索 × 数学</span>
            <span>适合亲子同行</span>
          </div>
          <button
            className="primary start"
            onClick={() => {
              setPanel("avatar");
            }}
            disabled={!ready}
          >
            {ready ? "创建角色，开始冒险 →" : "正在唤醒森林…"}
          </button>
          <small>
            {ready
              ? "电脑键鼠 / 手机触屏 · 无需账号"
              : "首次加载包含本地物理引擎，请稍候"}
          </small>
          <button className="loading-retry" hidden={ready} onClick={retry}>
            加载卡住了？重试
          </button>
        </section>
      )}
      {!started && !error && <div className="welcome-postcard"><WorldPostcard level={1} /><span>森林琥珀保卫战</span><small>你的第一站 · 找到闪亮的宝藏</small></div>}
      {opening && (
        <div className="celebration" role="status">
          <span>✦</span>
          <h2>你守护了森林！</h2>
          <p>
            {earnedReward
              ? "＋10 木头方块 · 已放入背包"
              : "再次通关 · 永久奖励已保留，不重复发放"}
          </p>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          ✦ {notice}
        </div>
      )}
      {storageError && (
        <div className="storage-warning" role="alert">
          浏览器无法保存进度。请允许网站存储；关闭页面后本次进度可能丢失。
        </div>
      )}
      {hidden && started && <div className="paused-label">游戏已暂停</div>}
      {error && (
        <div className="overlay">
          <section className="panel error-panel" role="alert">
            <span className="eyebrow">LET’S TRY AGAIN</span>
            <h2>森林暂时没能打开</h2>
            <p>
              请通过 HTTPS 网站在 Safari / Chrome 中打开游戏。不要在聊天软件或
              HTML 文件预览中运行。
            </p>
            <details>
              <summary>错误详情</summary>
              <pre>{error}</pre>
            </details>
            <button className="primary" onClick={retry}>
              重新加载 3D 世界
            </button>
          </section>
        </div>
      )}
      {panel !== "none" && !error && (
        <div className="overlay">
          <section
            className={`panel ${panel === "bag" ? "bag-panel" : ""} ${panel === "avatar" ? "avatar-panel" : ""} ${panel === "tasks" ? "tasks-panel" : ""} ${panel === "quiz" ? "quiz-panel" : ""} ${panel === "parent" ? "parent-panel" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label={
              panel === "avatar"
                ? "创建角色"
                : panel === "bag"
                  ? "背包"
                  : panel === "quiz"
                    ? "数学宝箱"
                    : panel === "tasks"
                      ? "选择任务"
                      : panel === "dialogue"
                        ? "动物对话"
                        : panel === "pause"
                          ? "暂停游戏"
                          : panel === "parent"
                            ? "家长视图"
                            : "操作帮助"
            }
          >
            <button
              className="close"
              aria-label="关闭"
              onClick={() => setPanel("none")}
            >
              ×
            </button>
            {panel === "tasks" && <TaskBoard save={save} dispatch={dispatch} />}
            {panel === "dialogue" && (
              <Dialogue
                animal={talkingAnimal}
                save={save}
                hidden={hidden}
                onMute={toggleSound}
                onResponse={() => {
                  if (talkingAnimal.kind === 0)
                    dispatch({
                      type: "task-step",
                      task: "friends",
                      step: "rabbit",
                    });
                  if (talkingAnimal.kind === 2)
                    dispatch({
                      type: "task-step",
                      task: "friends",
                      step: "squirrel",
                    });
                }}
              />
            )}
            {panel === "parent" && (
              <LearningReport save={save} dispatch={dispatch} />
            )}
            {panel === "pause" && (
              <>
                <span className="eyebrow">TAKE YOUR TIME</span>
                <h2>森林等你回来。</h2>
                <p>游戏已暂停。休息一下，也是一种冒险。</p>
                <div className="pause-actions">
                  <button className="primary" onClick={() => setPanel("none")}>
                    继续游戏 →
                  </button>
                  <button onClick={() => setPanel("parent")}>
                    家长视图与学习记录
                  </button>
                  <button onClick={toggleSound}>
                    {save.muted ? "开启音效" : "静音音效"}
                  </button>
                  <button onClick={() => setRestartConfirm(true)}>
                    重新开始第一关
                  </button>
                </div>
                <MusicSetting save={save} dispatch={dispatch} />
                <div className="audio-settings">
                  <label>
                    对白音量{" "}
                    <input
                      aria-label="对白音量"
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={save.voiceVolume}
                      onChange={(e) =>
                        dispatch({
                          type: "volume",
                          channel: "voiceVolume",
                          value: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label>
                    音效音量{" "}
                    <input
                      aria-label="音效音量"
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={save.effectsVolume}
                      onChange={(e) =>
                        dispatch({
                          type: "volume",
                          channel: "effectsVolume",
                          value: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <button
                    onClick={() => {
                      if (save.muted) {
                        notify("请先开启声音，再试听。");
                        return;
                      }
                      playVoice(
                        "audio/forest/hero-hello.mp3",
                        save.voiceVolume,
                        () => {},
                        () => notify("声音没能播放，请点试听重试。"),
                      );
                    }}
                  >
                    试听对白
                  </button>
                  <button
                    aria-pressed={save.lowQuality}
                    onClick={() => dispatch({ type: "quality" })}
                  >
                    {save.lowQuality
                      ? "低画质 · 已开启"
                      : "开启低画质（更流畅）"}
                  </button>
                </div>
                {restartConfirm && (
                  <div className="restart-confirm" role="alert">
                    <p>
                      将重新收集木头、琥珀并解答宝箱题。外观、永久木头方块奖励和累计学习记录都保留。
                    </p>
                    <button onClick={restartLevel}>确认重新开始</button>
                    <button onClick={() => setRestartConfirm(false)}>
                      取消
                    </button>
                  </div>
                )}
              </>
            )}
            {panel === "avatar" && (
              <>
                <span className="eyebrow">MAKE IT YOUR ADVENTURE</span>
                <h2>你好，小小探险家。</h2>
                <p>选一个属于你的样子。角色外观会自动保存。</p>
                <Suspense fallback={<p>正在准备 3D 换装镜…</p>}>
                  <AvatarPreview
                    appearance={save.appearance}
                    equipment={save.equipment}
                  />
                </Suspense>
                <fieldset>
                  <legend>肤色</legend>
                  <div className="swatches">
                    {skins.map((c, i) => (
                      <button
                        key={c}
                        style={{ background: c }}
                        aria-label={`肤色 ${i + 1}`}
                        aria-pressed={save.appearance.skin === c}
                        onClick={() =>
                          dispatch({
                            type: "appearance",
                            value: { ...save.appearance, skin: c },
                          })
                        }
                      />
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend>衣服颜色</legend>
                  <div className="swatches">
                    {shirts.map((c, i) => (
                      <button
                        key={c}
                        style={{ background: c }}
                        title={shirtNames[i]}
                        aria-label={`衣服颜色 ${i + 1}`}
                        aria-pressed={save.appearance.shirt === c}
                        onClick={() =>
                          dispatch({
                            type: "appearance",
                            value: { ...save.appearance, shirt: c },
                          })
                        }
                      />
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend>服装款式 · 6 种原创造型</legend>
                  <div className="outfits">
                    {outfits.map((v, i) => (
                      <button
                        key={v}
                        aria-pressed={save.appearance.outfit === v}
                        onClick={() =>
                          dispatch({
                            type: "appearance",
                            value: { ...save.appearance, outfit: v },
                          })
                        }
                      >
                        <span>{["🧭", "🧥", "🌿", "🌦️", "🐰", "🛠️"][i]}</span>
                        {outfitNames[i]}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend>一键搭配</legend>
                  <div className="palette-options">
                    {palettes.map((p) => (
                      <button
                        key={p.name}
                        onClick={() =>
                          dispatch({
                            type: "appearance",
                            value: {
                              ...save.appearance,
                              shirt: p.shirt,
                              pants: p.pants,
                              accent: p.accent,
                            },
                          })
                        }
                      >
                        <i style={{ background: p.shirt }} />
                        <i style={{ background: p.pants }} />
                        {p.name}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <button
                  className="primary"
                  disabled={!ready}
                  onClick={() => {
                    music.begin();
                    setStarted(true);
                    setPanel("none");
                    notify("欢迎来到森林！先寻找 3 块木头。");
                  }}
                >
                  {started ? "保存，返回森林 →" : "准备好了，出发 →"}
                </button>
              </>
            )}
            {panel === "bag" && (
              <>
                <span className="eyebrow">
                  LITTLE THINGS, BIG POSSIBILITIES
                </span>
                <h2>我的冒险背包</h2>
                <p>每一次发现，都成为你世界的一部分。</p>
                <div className="badge-shelf">
                  {save.tasks.badges.length ? (
                    tasks
                      .filter((t) => save.tasks.badges.includes(t.id))
                      .map((t) => (
                        <span key={t.id}>
                          {t.icon} {t.badge}
                        </span>
                      ))
                  ) : (
                    <span>完成可选任务，收集森林徽章。</span>
                  )}
                </div>
                <Inventory save={save} dispatch={dispatch} />
                <p>
                  {save.completed
                    ? "第一关已通关。奖励只能领取一次，刷新后仍保留。"
                    : save.rewardClaims.includes(REWARD_ID)
                      ? "当前正在重玩。已领取的 10 个永久木头方块仍保留，不重复发放。"
                      : "收集齐材料，再解答 3 道数学题，获得 10 个木头方块。"}
                </p>
                <button className="primary" onClick={() => setPanel("none")}>
                  继续探索 →
                </button>
              </>
            )}
            {panel === "quiz" && (
              <>
                <span className="eyebrow">THE FOREST’S LITTLE RIDDLE</span>
                <h2>{q ? "智慧打开宝箱" : "宝箱里的礼物"}</h2>
                <div className="quiz-steps">
                  {save.questionSet.questions.map((item, i) => (
                    <span
                      className={i < save.solved.length ? "answered" : ""}
                      key={item.id}
                    >
                      {i < save.solved.length ? "✓" : i + 1}
                    </span>
                  ))}
                </div>
                {q ? (
                  <>
                    <p>
                      第 {save.solved.length + 1} / 3 题 · 想一想，点选答案。
                    </p>
                    <div className="equation">{q.text}</div>
                    {questionProgress.runErrors >= 2 && (
                      <>
                        <p className="visual-hint">{q.visualHint}</p>
                        <div className="math-dots" aria-label="琥珀计数提示">
                          <span>
                            {Array.from({ length: q.dots[0] }, (_, i) => (
                              <i
                                key={i}
                                className={
                                  q.operation === "−" &&
                                  i >= q.dots[0] - q.dots[1]
                                    ? "taken-away"
                                    : ""
                                }
                              />
                            ))}
                          </span>
                          {q.operation !== "−" && (
                            <>
                              <b>＋</b>
                              <span>
                                {Array.from({ length: q.dots[1] }, (_, i) => (
                                  <i key={i} />
                                ))}
                              </span>
                            </>
                          )}
                        </div>
                      </>
                    )}
                    <div className="answers">
                      {q.options.map((answer) => (
                        <button
                          key={answer}
                          onClick={() => {
                            dispatch({ type: "answer", id: q.id, answer });
                            if (answer !== q.answer) {
                              setHint(q.hint);
                              return;
                            }
                            playTone("correct", save.muted);
                            setHint("");
                          }}
                        >
                          {answer}
                        </button>
                      ))}
                    </div>
                    <p className="hint" role="status">
                      {questionProgress.runErrors > 0
                        ? q.hint
                        : hint || "答错也没关系，可以慢慢尝试。"}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="big-chest">▣ ✦</div>
                    <p>
                      三道题全部答对了！
                      <br />
                      {save.rewardClaims.includes(REWARD_ID)
                        ? "再次开箱，完成本次冒险；已领取的奖励不会重复发放。"
                        : "打开宝箱，领取 10 个木头方块。"}
                    </p>
                    <button className="primary" onClick={openChest}>
                      {save.rewardClaims.includes(REWARD_ID)
                        ? "开启宝箱 · 完成本次冒险"
                        : "开启宝箱 · ＋10 木头方块"}
                    </button>
                  </>
                )}
              </>
            )}
            {panel === "help" && (
              <>
                <span className="eyebrow">
                  A LITTLE GUIDE FOR BIG ADVENTURES
                </span>
                <h2>一起探索森林</h2>
                <ul className="help-list">
                  <li>
                    <strong>电脑</strong> WASD / 方向键移动，空格跳跃，E
                    互动。拖动场景转动镜头。
                  </li>
                  <li>
                    <strong>手机</strong>{" "}
                    左下摇杆移动；右下按钮跳跃、互动；在场景空白处滑动转镜头。
                  </li>
                  <li>
                    <strong>任务</strong> 找齐 3 块木头和 5
                    块琥珀，沿地图小路过桥，到北面的宝箱解答 3 道数学题。
                  </li>
                  <li>
                    <strong>安全</strong>{" "}
                    碰到怪物或落水，会回到最近的金色旗帜。不会损失收集物。
                  </li>
                  <li>
                    <strong>存档</strong>{" "}
                    外观与进度保存在本浏览器，不会跨设备同步。奖励只领取一次。
                  </li>
                </ul>
                <button className="primary" onClick={() => setPanel("none")}>
                  知道了 →
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default function App() {
  const [save, setSave] = useState<Save>(() => {
    try {
      return parseSave(localStorage.getItem(SAVE_KEY));
    } catch {
      return initialSave();
    }
  });
  const [levels, setLevels] = useState(
      () => ["2", "3"].includes(new URLSearchParams(location.search).get("level") ?? ""),
    ),
    [storageError, setStorageError] = useState(false),
    [conflict, setConflict] = useState(false),
    [parentEntry, setParentEntry] = useState<2 | 3 | null>(null);
  const dispatch = (a: Action) => setSave((s) => transition(s, a));
  useEffect(() => {
    if (conflict) return;
    try {
      const raw = localStorage.getItem(SAVE_KEY),
        merged = raw ? mergePermanent(save, parseSave(raw)) : save;
      const serialized = JSON.stringify(merged);
      localStorage.setItem(SAVE_KEY, serialized);
      if (serialized !== JSON.stringify(save)) setSave(merged);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [save, conflict]);
  useEffect(() => {
    const change = (e: StorageEvent) => {
      if (e.key === SAVE_KEY && e.newValue) {
        clearInput();
        stopVoice();
        setConflict(true);
      }
    };
    window.addEventListener("storage", change);
    return () => window.removeEventListener("storage", change);
  }, []);
  useEffect(() => {
    if (levels || conflict) {
      clearInput();
      stopVoice();
    }
  }, [levels, conflict]);
  useEffect(() => {
    setAudioMuted(save.muted);
    setEffectsVolume(save.effectsVolume);
    voiceVolume(save.voiceVolume);
  }, [save.muted, save.effectsVolume, save.voiceVolume]);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const button = event.target instanceof Element ? event.target.closest("button") : null;
      if (!button || button.disabled || document.hidden || /静音|开启音效/.test(button.getAttribute("aria-label") || button.textContent || "")) return;
      playTone("tap", save.muted);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, [save.muted]);
  const choose = (level: Save["activeLevel"], parentUAT = false) => {
    clearInput();
    stopVoice();
    input.yaw = 0;
    input.pitch = level === 2 ? 0.4 : 0.48;
    dispatch({ type: "level", level, parentUAT });
    setLevels(false);
    setParentEntry(null);
  };
  return (
    <>
      {save.activeLevel === 1 ? (
        <ForestApp
          save={save}
          dispatch={dispatch}
          onLevels={() => setLevels(true)}
          externalPaused={levels || conflict}
          storageError={storageError}
        />
      ) : save.activeLevel === 3 ? (
        <Suspense fallback={<Loading rendererReady={false} />}>
          <SkyApp save={save} dispatch={dispatch} onLevels={() => setLevels(true)}
            externalPaused={levels || conflict} storageError={storageError} />
        </Suspense>
      ) : (
        <Suspense fallback={<Loading rendererReady={false} />}>
          <DesertApp
            save={save}
            dispatch={dispatch}
            onLevels={() => setLevels(true)}
            externalPaused={levels || conflict}
            storageError={storageError}
          />
        </Suspense>
      )}
      {levels && (
        <div className="level-selection">
          <section className="adventure-atlas" role="dialog" aria-modal="true" aria-label="选择冒险关卡">
            <span className="atlas-eyebrow">QIANQIAN’S LITTLE BIG ADVENTURE</span>
            <h2>下一站去哪里？</h2>
            <p>带上好奇心，出发去发现！你的装扮和宝藏会一路相伴。</p>
            <div className="atlas-worlds">
            <button className="world-ticket ticket-forest" onClick={() => choose(1)}>
              <WorldPostcard level={1} /><span className="ticket-number">01 / FOREST</span>
              <strong>第一关 · 森林琥珀保卫战</strong><span>穿过森林，寻找闪亮的琥珀</span>
              <b>{save.everCompleted ? "✓ 已通关 · 再去逛逛" : "开启森林冒险 →"}</b>
            </button>
            <button className="world-ticket ticket-desert"
              disabled={!save.everCompleted && !save.desertAccess}
              onClick={() => choose(2)}
            >
              <WorldPostcard level={2} /><span className="ticket-number">02 / DESERT</span>
              <strong>第二关 · 沙漠神殿大迷宫</strong><span>跟着骆驼，解开神殿的秘密</span>
              <b>{save.desert.claims.length ? "✓ 已通关 · 再去逛逛" : save.everCompleted || save.desertAccess ? "探索沙漠神殿 →" : "🔒 通关森林后开启"}</b>
            </button>
            <button className="world-ticket ticket-sky" disabled={!save.desert.claims.length && !save.skyAccess} onClick={() => choose(3)}>
              <WorldPostcard level={3} /><span className="ticket-number">03 / SKY</span>
              <strong>第三关 · 天空方块岛</strong><span>跳上彩虹，在云朵间旅行</span>
              <b>{save.sky.claimed ? "✓ 已通关 · 再去逛逛" : save.desert.claims.length || save.skyAccess ? "向天空出发 →" : "🔒 通关沙漠后开启"}</b>
            </button>
            </div>
            <div className="atlas-parent-tools">
            {!save.everCompleted && !save.desertAccess && (
              <>
                <p>第二关正常入口在第一关通关后解锁。</p>
                <button onClick={() => setParentEntry(2)}>
                  家长 UAT：直接体验第二关
                </button>
                {parentEntry === 2 && (
                  <div>
                    <p>
                      这是家长测试入口。不会把第一关标记为通关，也不会代领第一关奖励。
                    </p>
                    <button onClick={() => choose(2, true)}>
                      我是家长，进入第二关测试
                    </button>
                  </div>
                )}
              </>
            )}

            {!save.desert.claims.length && !save.skyAccess && (
              <>
                <p>通关第二关后解锁天空方块岛。</p>
                <button onClick={() => setParentEntry(3)}>家长 UAT：直接体验第三关</button>
                {parentEntry === 3 && (
                  <div>
                    <p>进入第三关试玩保留森林和沙漠的原有进度。</p>
                    <button onClick={() => choose(3, true)}>我是家长，进入第三关测试</button>
                  </div>
                )}
              </>
            )}
            </div>
            <p className="atlas-footer">更多旅程正在酝酿 · 第四至六关尚未开放</p>
            <button onClick={() => setLevels(false)}>返回当前关卡</button>
          </section>
        </div>
      )}
      {conflict && (
        <div className="level-selection">
          <section role="alertdialog" aria-label="其他标签页更新了存档">
            <h2>另一个页面正在冒险</h2>
            <p>
              其他标签页更新了存档。这里已暂停，避免覆盖另一页的任务进度。请保留一个游戏页面，然后载入最新存档。
            </p>
            <button onClick={() => location.reload()}>载入最新存档</button>
          </section>
        </div>
      )}
    </>
  );
}
