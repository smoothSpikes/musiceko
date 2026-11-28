"use client";

import { useState } from "react";
import { AlbumArt } from "./AlbumArt";
import { ipfsUrl } from "~~/features/blockcgain/infrastructure/storage/ipfs";

/** Uploaded cover when there is one and it loads; generated art otherwise. */
export const Cover = ({ seed, cover, className = "" }: { seed: string; cover?: string; className?: string }) => {
  const [failed, setFailed] = useState(false);

  if (!cover || failed) return <AlbumArt seed={seed} className={className} />;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={ipfsUrl(cover)}
      alt=""
      loading="lazy"
      className={`m-art ${className}`.trim()}
      onError={() => setFailed(true)}
    />
  );
};
