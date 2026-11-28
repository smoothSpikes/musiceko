"use client";

import { formatEther } from "viem";
import { Cover } from "./Cover";
import { EthIcon, PauseIcon, PlayIcon } from "./Icons";
import { usePlayer } from "./PlayerProvider";
import { usePurchase } from "./PurchaseModal";
import { TrackRow } from "./TrackRow";
import { formatDate } from "~~/features/blockcgain/lib/format";
import { toPlayerTrack } from "~~/features/blockcgain/types";
import type { ChainTrack } from "~~/features/blockcgain/types";

export const Hero = ({ track, moreFromArtist }: { track: ChainTrack; moreFromArtist: ChainTrack[] }) => {
  const { current, isPlaying, playTrack } = usePlayer();
  const { openPurchase } = usePurchase();

  const pt = toPlayerTrack(track);
  const queue = [pt, ...moreFromArtist.map(toPlayerTrack)];
  const isThis = current?.id === pt.id;
  const playing = isThis && isPlaying;

  return (
    <section className="m-wrap m-hero" id="top" aria-labelledby="m-hero-title">
      <div className="m-hero-art">
        <div className={`m-disc${playing ? " is-spinning" : ""}`} aria-hidden="true" />
        <div className="m-hero-cover">
          <Cover seed={pt.artSeed} cover={pt.cover} />
        </div>
      </div>

      <div className="m-hero-copy">
        <p className="m-eyebrow">Newest release{track.meta.genre ? ` · ${track.meta.genre}` : ""}</p>
        <h1 className="m-title" id="m-hero-title">
          {track.title}
        </h1>
        <p className="m-by">{track.artistName}</p>
        {track.meta.description && <p className="m-blurb">{track.meta.description}</p>}

        <div className="m-meta">
          <div className="m-meta-item">
            <span className="m-meta-label">Price</span>
            <span className="m-meta-value">
              <EthIcon />
              {formatEther(track.price)} ETH
            </span>
          </div>
          <div className="m-meta-item">
            <span className="m-meta-label">Published</span>
            <span className="m-meta-value m-meta-small">{formatDate(track.publishedAt)}</span>
          </div>
        </div>

        <div className="m-actions">
          <button type="button" className="m-btn m-btn-primary" onClick={() => playTrack(pt, queue)}>
            {playing ? <PauseIcon /> : <PlayIcon />}
            {playing ? "Pause" : "Play"}
          </button>
          {track.isMine ? (
            <button type="button" className="m-btn m-btn-ghost" disabled>
              Your track
            </button>
          ) : track.owned ? (
            <button type="button" className="m-btn m-btn-ghost" disabled>
              Owned
            </button>
          ) : (
            <button type="button" className="m-btn m-btn-ghost" onClick={() => openPurchase(track)}>
              Buy · {formatEther(track.price)} ETH
            </button>
          )}
        </div>

        {moreFromArtist.length > 0 && (
          <>
            <p className="m-subhead">More from {track.artistName}</p>
            <ol className="m-tracklist" aria-label={`More from ${track.artistName}`}>
              {moreFromArtist.map((t, i) => (
                <TrackRow key={t.id} track={toPlayerTrack(t)} queue={queue} position={i + 1} />
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  );
};
