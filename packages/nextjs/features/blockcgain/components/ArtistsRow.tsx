"use client";

import { Cover } from "./Cover";
import type { ChainTrack } from "~~/features/blockcgain/types";

/** Artists with at least one track on the registry, most tracks first. */
export const ArtistsRow = ({ tracks }: { tracks: ChainTrack[] }) => {
  const byArtist = new Map<string, { name: string; count: number; sample: ChainTrack }>();
  for (const t of tracks) {
    const entry = byArtist.get(t.artist);
    if (entry) entry.count += 1;
    else byArtist.set(t.artist, { name: t.artistName, count: 1, sample: t });
  }
  const artists = Array.from(byArtist.values()).sort((a, b) => b.count - a.count);

  if (artists.length === 0) return null;

  return (
    <section className="m-wrap m-sec" id="artists" aria-labelledby="m-artists-title">
      <div className="m-sec-head">
        <h2 id="m-artists-title">Artists</h2>
        <span className="m-sec-note">Registered on Murmur</span>
      </div>
      <ul className="m-artists">
        {artists.map(a => (
          <li key={a.sample.artist} className="m-artist">
            <div className="m-artist-av">
              <Cover seed={`${a.sample.id}-${a.sample.title}`} cover={a.sample.meta.cover} />
            </div>
            <p className="m-artist-name">{a.name}</p>
            <p className="m-artist-meta">
              {a.count} {a.count === 1 ? "track" : "tracks"}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
};
