"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import type { Abi } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { useDeployedContractInfo, useScaffoldReadContract } from "~~/hooks/scaffold-eth";
import { shortAddress } from "~~/features/blockcgain/lib/format";
import { fetchTrackMeta } from "~~/features/blockcgain/infrastructure/storage/ipfs";
import type { ChainTrack } from "~~/features/blockcgain/types";

type RawTrack = {
  artist: `0x${string}`;
  title: string;
  metadataCID: string;
  encryptedAudioCID: string;
  originalFileHash: `0x${string}`;
  price: bigint;
  publishedAt: bigint;
  available: boolean;
};

/**
 * Reads every track from MusicRegistry (ids 1..nextTrackId-1), then the artist
 * names, the connected wallet's purchases, and each track's IPFS metadata.
 * Fine for a few hundred tracks; past that, switch to an indexer / subgraph.
 */
export function useCatalogue() {
  const { address } = useAccount();
  const { data: registry } = useDeployedContractInfo({ contractName: "MusicRegistry" });
  const { data: market } = useDeployedContractInfo({ contractName: "MusicMarketplace" });

  const { data: nextId, isLoading: loadingNext, refetch: refetchNext } = useScaffoldReadContract({
    contractName: "MusicRegistry",
    functionName: "nextTrackId",
  });

  const count = nextId ? Number(nextId) - 1 : 0;
  const ids = useMemo(() => Array.from({ length: count }, (_, i) => BigInt(i + 1)), [count]);

  const trackCalls = useMemo(
    () =>
      registry
        ? ids.map(id => ({
            address: registry.address,
            abi: registry.abi as Abi,
            functionName: "getTrack" as const,
            args: [id] as const,
          }))
        : [],
    [registry, ids],
  );
  const tracksQ = useReadContracts({ contracts: trackCalls, query: { enabled: trackCalls.length > 0 } });

  const raw = useMemo(() => {
    const out: { id: number; track: RawTrack }[] = [];
    ids.forEach((id, i) => {
      const r = tracksQ.data?.[i];
      if (r?.status === "success") out.push({ id: Number(id), track: r.result as unknown as RawTrack });
    });
    return out;
  }, [ids, tracksQ.data]);

  const artists = useMemo(() => Array.from(new Set(raw.map(r => r.track.artist))), [raw]);

  const namesQ = useReadContracts({
    contracts: registry
      ? artists.map(a => ({
          address: registry.address,
          abi: registry.abi as Abi,
          functionName: "artistName" as const,
          args: [a] as const,
        }))
      : [],
    query: { enabled: !!registry && artists.length > 0 },
  });

  const ownedQ = useReadContracts({
    contracts:
      market && address
        ? raw.map(r => ({
            address: market.address,
            abi: market.abi as Abi,
            functionName: "hasPurchased" as const,
            args: [BigInt(r.id), address] as const,
          }))
        : [],
    query: { enabled: !!market && !!address && raw.length > 0 },
  });

  const metaQs = useQueries({
    queries: raw.map(r => ({
      queryKey: ["blockcgain-meta", r.track.metadataCID],
      queryFn: ({ signal }: { signal?: AbortSignal }) => fetchTrackMeta(r.track.metadataCID, signal),
      staleTime: Infinity,
    })),
  });

  const names = new Map<string, string>();
  artists.forEach((a, i) => {
    const r = namesQ.data?.[i];
    if (r?.status === "success" && typeof r.result === "string" && r.result) names.set(a, r.result);
  });

  const tracks: ChainTrack[] = raw
    .map((r, i) => ({
      id: r.id,
      artist: r.track.artist,
      artistName: names.get(r.track.artist) ?? shortAddress(r.track.artist),
      title: r.track.title,
      metadataCID: r.track.metadataCID,
      encryptedAudioCID: r.track.encryptedAudioCID,
      fileHash: r.track.originalFileHash,
      price: r.track.price,
      publishedAt: Number(r.track.publishedAt),
      available: r.track.available,
      meta: metaQs[i]?.data ?? {},
      owned: ownedQ.data?.[i]?.status === "success" && ownedQ.data[i].result === true,
      isMine: !!address && r.track.artist.toLowerCase() === address.toLowerCase(),
    }))
    .reverse(); // newest first

  const refetch = async () => {
    await refetchNext();
    await tracksQ.refetch();
    await namesQ.refetch();
    await ownedQ.refetch();
  };

  return {
    tracks,
    isDeployed: !!registry && !!market,
    isLoading: loadingNext || tracksQ.isLoading,
    refetch,
  };
}
