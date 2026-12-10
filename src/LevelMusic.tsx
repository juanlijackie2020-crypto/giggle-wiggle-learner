import { useCallback, useEffect, useRef, useState } from "react";
import type { Save, Action } from "./game/state";

/** One local music element per mounted level. Explicit begin() keeps Safari's gesture. */
export function useLevelMusic(source: string, paused: boolean, save: Save) {
  const audio = useRef<HTMLAudioElement>(null);
  const generation = useRef(0);
  const [blocked, setBlocked] = useState(false);
  const latest = useRef({
    paused,
    muted: save.muted,
    volume: save.musicVolume,
  });
  latest.current = { paused, muted: save.muted, volume: save.musicVolume };
  const begin = useCallback(() => {
    const track = audio.current;
    const s = latest.current;
    if (!track || s.muted || s.volume === 0 || document.hidden) return;
    const request = ++generation.current;
    track.volume = s.volume;
    void track
      .play()
      .then(() => {
        if (request === generation.current) setBlocked(false);
      })
      .catch(() => {
        if (
          request === generation.current &&
          !latest.current.paused &&
          !latest.current.muted
        )
          setBlocked(true);
      });
  }, []);
  useEffect(() => {
    const track = audio.current;
    if (!track) return;
    if (paused || save.muted || save.musicVolume === 0 || document.hidden) {
      generation.current++;
      track.pause();
      setBlocked(false);
    } else begin();
    return () => {
      generation.current++;
      track.pause();
    };
  }, [paused, save.muted, save.musicVolume, begin]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        generation.current++;
        audio.current?.pause();
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  return {
    begin,
    element: (
      <>
        <audio
          ref={audio}
          data-testid="level-music"
          src={`${import.meta.env.BASE_URL}${source}`}
          preload="none"
          loop
        />
        {blocked && !paused && !save.muted && (
          <button className="music-retry" onClick={begin}>
            ♫ 背景音乐未播放，点此重试
          </button>
        )}
      </>
    ),
  };
}

export function MusicSetting({
  save,
  dispatch,
}: {
  save: Save;
  dispatch: (a: Action) => void;
}) {
  return (
    <label className="music-setting">
      <span>
        ♫ 背景音乐 <small>{Math.round(save.musicVolume * 100)}%</small>
      </span>
      <input
        aria-label="背景音乐音量"
        type="range"
        min="0"
        max="0.6"
        step="0.05"
        value={save.musicVolume}
        onChange={(e) =>
          dispatch({
            type: "volume",
            channel: "musicVolume",
            value: Number(e.target.value),
          })
        }
      />
      <small>调到 0 可关闭配乐；暂停时音乐也会休息。</small>
    </label>
  );
}
