"use client";

import type { ReactNode } from "react";
import { Cover } from "./Cover";
import { PauseIcon, PlayIcon } from "./Icons";
import { usePlayer } from "./PlayerProvider";
import { formatTime } from "~~/features/blockcgain/lib/format";
import type { PlayerTrack } from "~~/features/blockcgain/types";

export const TrackRow = ({
  track,
  queue,
  position,
  showArt = false,
  trailing,
}: {
  track: PlayerTrack;
  queue: PlayerTrack[];
  position: number;
  showArt?: boolean;
  trailing?: ReactNode;
}) => {
  const { current, isPlaying, playTrack } = usePlayer();
  const isCurrent = current?.id === track.id;
  const active = isCurrent && isPlaying;

  const columns = ["32px", showArt && "44px", "minmax(0,1fr)", track.duration > 0 && "auto", trailing && "auto"]
    .filter(Boolean)
    .join(" ");

  return (
    <li
      className={`m-track${isCurrent ? " is-current" : ""}`}
      style={{ gridTemplateColumns: columns }}
      onDoubleClick={() => playTrack(track, queue)}
    >
      <button
        type="button"
        className="m-track-btn"
        aria-label={`${active ? "Pause" : "Play"} ${track.title}`}
        onClick={() => playTrack(track, queue)}
      >
        <span className="m-track-num">
          {active ? (
            <span className="m-eq" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          ) : (
            position
          )}
        </span>
        <span className="m-track-icon">{active ? <PauseIcon /> : <PlayIcon />}</span>
      </button>
      {showArt && <Cover seed={track.artSeed} cover={track.cover} className="m-track-art" />}
      <div className="m-track-text">
        <p className="m-track-title">{track.title}</p>
        <p className="m-track-artist">{track.artist}</p>
      </div>
      {track.duration > 0 && <span className="m-track-dur">{formatTime(track.duration)}</span>}
      {trailing}
    </li>
  );
};
