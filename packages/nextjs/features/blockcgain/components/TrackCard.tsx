"use client";

import { formatEther } from "viem";
import { Cover } from "./Cover";
import { EthIcon, PauseIcon, PlayIcon } from "./Icons";
import { usePlayer } from "./PlayerProvider";
import { usePurchase } from "./PurchaseModal";
import { toPlayerTrack } from "~~/features/blockcgain/types";
import type { ChainTrack, PlayerTrack } from "~~/features/blockcgain/types";

export const TrackCard = ({ track, queue }: { track: ChainTrack; queue: PlayerTrack[] }) => {
  const { current, isPlaying, playTrack } = usePlayer();
  const { openPurchase } = usePurchase();
  const pt = toPlayerTrack(track);
  const isThis = current?.id === pt.id;
  const playing = isThis && isPlaying;

  return (
    <article className={`m-card${isThis ? " is-current" : ""}`}>
      <div className="m-card-art">
        <Cover seed={pt.artSeed} cover={pt.cover} />
        {track.meta.genre && <span className="m-badge">{track.meta.genre}</span>}
        <button
          type="button"
          className="m-card-play"
          aria-label={`${playing ? "Pause" : "Play"} ${track.title}`}
          onClick={() => playTrack(pt, queue)}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
      </div>
      <h3 className="m-card-title">{track.title}</h3>
      <p className="m-card-artist">{track.artistName}</p>
      <div className="m-card-foot">
        <span className="m-price">
          <EthIcon />
          {formatEther(track.price)}
        </span>
        {track.isMine ? (
          <span className="m-tag">Your track</span>
        ) : track.owned ? (
          <span className="m-tag m-tag-on">Owned</span>
        ) : (
          <button type="button" className="m-link" onClick={() => openPurchase(track)}>
            Buy
          </button>
        )}
      </div>
    </article>
  );
};
