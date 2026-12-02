import { useEffect, useId, useRef } from "react";

const DEFAULT_UNMUTE_LEVEL = 0.8;

interface VolumeControlProps {
  level: number;
  disabled?: boolean;
  onChange: (level: number) => void;
}

export function VolumeControl({
  level,
  disabled = false,
  onChange,
}: VolumeControlProps) {
  const sliderId = useId();
  const lastAudibleLevelRef = useRef(
    level > 0 ? level : DEFAULT_UNMUTE_LEVEL,
  );
  const muted = level <= 0;

  useEffect(() => {
    if (level > 0) {
      lastAudibleLevelRef.current = level;
    }
  }, [level]);

  const toggleMute = () => {
    if (muted) {
      const restore =
        lastAudibleLevelRef.current > 0
          ? lastAudibleLevelRef.current
          : DEFAULT_UNMUTE_LEVEL;
      onChange(restore);
      return;
    }
    if (level > 0) {
      lastAudibleLevelRef.current = level;
    }
    onChange(0);
  };

  return (
    <div className="volume-control">
      <label htmlFor={sliderId}>Volume</label>
      <button
        type="button"
        className={
          muted
            ? "volume-control__mute is-muted"
            : "volume-control__mute"
        }
        aria-pressed={muted}
        aria-label={muted ? "Unmute volume" : "Mute volume"}
        disabled={disabled}
        onClick={toggleMute}
      >
        {muted ? "Unmute" : "Mute"}
      </button>
      <input
        id={sliderId}
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={level}
        disabled={disabled}
        aria-valuetext={`${Math.round(level * 100)} percent`}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (next > 0) {
            lastAudibleLevelRef.current = next;
          }
          onChange(next);
        }}
      />
    </div>
  );
}
