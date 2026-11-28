"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import { Cover } from "./Cover";
import { HeartIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, VolumeIcon } from "./Icons";
import { usePlayer } from "./PlayerProvider";
import { formatTime } from "~~/features/blockcgain/lib/format";

export const PlayerBar = () => {
  const { current, queue, index, isPlaying, loading, time, duration, volume, toggle, next, prev, seek, setVolume } =
    usePlayer();
  const [liked, setLiked] = useState<Record<string, boolean>>({});

  if (!current) return null;

  const total = duration || current.duration;
  const progress = total ? Math.min(100, (time / total) * 100) : 0;
  const isLiked = !!liked[current.id];

  return (
    <div className="m-player" role="region" aria-label="Audio player">
      <div className="m-player-now">
        <Cover seed={current.artSeed} cover={current.cover} className="m-player-art" />
        <div className="m-player-meta">
          <p className="m-player-title">{current.title}</p>
          <p className="m-player-artist">{current.artist}</p>
        </div>
        <button
          type="button"
          className={`m-icon-btn m-like${isLiked ? " is-on" : ""}`}
          aria-label={isLiked ? "Remove from favourites" : "Add to favourites"}
          aria-pressed={isLiked}
          onClick={() => setLiked(l => ({ ...l, [current.id]: !l[current.id] }))}
        >
          <HeartIcon filled={isLiked} />
        </button>
      </div>

      <div className="m-player-center">
        <div className="m-player-btns">
          <button type="button" className="m-icon-btn m-prev" aria-label="Previous track" onClick={prev}>
            <PrevIcon />
          </button>
          <button
            type="button"
            className="m-play-btn"
            aria-label={isPlaying ? "Pause" : "Play"}
            aria-busy={loading}
            onClick={toggle}
          >
            {isPlaying ? <PauseIcon /> : <PlayIcon />}
          </button>
          <button type="button" className="m-icon-btn" aria-label="Next track" onClick={next}>
            <NextIcon />
          </button>
        </div>
        <div className="m-player-scrub">
          <span className="m-time">{formatTime(time)}</span>
          <input
            id="m-seek"
            type="range"
            className="m-range"
            min={0}
            max={total}
            step={0.1}
            value={Math.min(time, total)}
            aria-label="Seek"
            style={{ "--m-p": `${progress}%` } as CSSProperties}
            onChange={e => seek(Number(e.target.value))}
          />
          <span className="m-time">{formatTime(total)}</span>
        </div>
      </div>

      <div className="m-player-right">
        <span className="m-chip">{loading ? "Loading…" : current.access === "preview" ? "Preview" : "Full track"}</span>
        <span className="m-chip">
          {index + 1} / {queue.length}
        </span>
        <div className="m-volume">
          <VolumeIcon />
          <input
            id="m-volume"
            type="range"
            className="m-range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            aria-label="Volume"
            style={{ "--m-p": `${volume * 100}%` } as CSSProperties}
            onChange={e => setVolume(Number(e.target.value))}
          />
        </div>
      </div>
    </div>
  );
};
