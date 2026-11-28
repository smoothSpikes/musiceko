"use client";

import type { NextPage } from "next";
import { useAccount } from "wagmi";
import { useTracks } from "~~/features/blockcgain/components/CatalogueProvider";
import { CatalogueGate, ConnectPrompt, EmptyState } from "~~/features/blockcgain/components/StateNotice";
import { TrackRow } from "~~/features/blockcgain/components/TrackRow";
import { toPlayerTrack } from "~~/features/blockcgain/types";

const Library = () => {
  const { isConnected } = useAccount();
  const { tracks } = useTracks();

  if (!isConnected) {
    return (
      <ConnectPrompt title="Connect your wallet" body="Your library is the set of tracks your wallet has bought." />
    );
  }

  const owned = tracks.filter(t => t.owned);
  const queue = owned.map(toPlayerTrack);

  if (owned.length === 0) {
    return (
      <EmptyState
        title="Nothing here yet"
        body="Tracks you buy show up here and stay tied to your wallet."
        href="/"
        cta="Discover music"
      />
    );
  }

  return (
    <>
      <div className="m-sec-head">
        <h2>Your library</h2>
        <span className="m-sec-note">
          {owned.length} {owned.length === 1 ? "track" : "tracks"}
        </span>
      </div>
      <ol className="m-tracklist">
        {owned.map((t, i) => (
          <TrackRow key={t.id} track={toPlayerTrack(t)} queue={queue} position={i + 1} showArt />
        ))}
      </ol>
    </>
  );
};

const LibraryPage: NextPage = () => (
  <div className="m-wrap m-page">
    <CatalogueGate>
      <Library />
    </CatalogueGate>
  </div>
);

export default LibraryPage;
