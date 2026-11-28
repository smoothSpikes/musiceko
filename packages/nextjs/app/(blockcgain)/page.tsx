"use client";

import type { NextPage } from "next";
import { ArtistsRow } from "~~/features/blockcgain/components/ArtistsRow";
import { useTracks } from "~~/features/blockcgain/components/CatalogueProvider";
import { Hero } from "~~/features/blockcgain/components/Hero";
import { CatalogueGate, EmptyState } from "~~/features/blockcgain/components/StateNotice";
import { TrackCard } from "~~/features/blockcgain/components/TrackCard";
import { toPlayerTrack } from "~~/features/blockcgain/types";

const Discover = () => {
  const { tracks } = useTracks();
  const available = tracks.filter(t => t.available);

  if (available.length === 0) {
    return (
      <div className="m-wrap m-sec">
        <EmptyState
          title="No tracks yet"
          body="Be the first to publish. Register as an artist, add your track and set a price."
          href="/publish"
          cta="Publish a track"
        />
      </div>
    );
  }

  const featured = available[0];
  const moreFromArtist = available.filter(t => t.artist === featured.artist && t.id !== featured.id).slice(0, 4);
  const rest = available.filter(t => t.id !== featured.id);
  const queue = available.map(toPlayerTrack);

  return (
    <>
      <Hero track={featured} moreFromArtist={moreFromArtist} />

      {rest.length > 0 && (
        <section className="m-wrap m-sec" id="discover" aria-labelledby="m-discover-title">
          <div className="m-sec-head">
            <h2 id="m-discover-title">Latest tracks</h2>
            <span className="m-sec-note">Newest first</span>
          </div>
          <div className="m-grid">
            {rest.map(t => (
              <TrackCard key={t.id} track={t} queue={queue} />
            ))}
          </div>
        </section>
      )}

      <ArtistsRow tracks={tracks} />
    </>
  );
};

const Home: NextPage = () => (
  <CatalogueGate>
    <Discover />
  </CatalogueGate>
);

export default Home;
