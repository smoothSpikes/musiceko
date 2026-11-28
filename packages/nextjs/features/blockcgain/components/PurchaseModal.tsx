"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { formatEther } from "viem";
import { useAccount } from "wagmi";
import { useTracks } from "./CatalogueProvider";
import { Cover } from "./Cover";
import { CloseIcon, EthIcon } from "./Icons";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useScaffoldWriteContract, useTargetNetwork } from "~~/hooks/scaffold-eth";
import { shortAddress } from "~~/features/blockcgain/lib/format";
import type { ChainTrack } from "~~/features/blockcgain/types";

type PurchaseContextValue = { openPurchase: (track: ChainTrack) => void };

const PurchaseContext = createContext<PurchaseContextValue | null>(null);

export const usePurchase = () => {
  const ctx = useContext(PurchaseContext);
  if (!ctx) throw new Error("usePurchase must be used inside <PurchaseProvider>");
  return ctx;
};

export const PurchaseProvider = ({ children }: { children: ReactNode }) => {
  const [trackId, setTrackId] = useState<number | null>(null);
  const { tracks } = useTracks();
  const openPurchase = useCallback((track: ChainTrack) => setTrackId(track.id), []);
  const close = useCallback(() => setTrackId(null), []);

  // Look the track up again so the modal reflects a purchase as soon as it lands.
  const track = trackId === null ? null : (tracks.find(t => t.id === trackId) ?? null);

  return (
    <PurchaseContext.Provider value={{ openPurchase }}>
      {children}
      <PurchaseModal track={track} onClose={close} />
    </PurchaseContext.Provider>
  );
};

const PurchaseModal = ({ track, onClose }: { track: ChainTrack | null; onClose: () => void }) => {
  const { isConnected } = useAccount();
  const { targetNetwork } = useTargetNetwork();
  const { refetch } = useTracks();
  const { writeContractAsync, isPending } = useScaffoldWriteContract({ contractName: "MusicMarketplace" });
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!track) return;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [track, onClose]);

  if (!track) return null;

  const handleBuy = async () => {
    try {
      await writeContractAsync({
        functionName: "purchaseTrack",
        args: [BigInt(track.id)],
        value: track.price,
      });
      await refetch();
    } catch {
      // The hook already shows the wallet / contract error as a notification.
    }
  };

  const blocked = track.isMine
    ? "This is your own track."
    : track.owned
      ? "You own this track. Find it in your library."
      : !track.available
        ? "The artist has paused sales of this track."
        : null;

  return (
    <div className="m-modal-overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div ref={panelRef} className="m-modal" role="dialog" aria-modal="true" aria-labelledby="m-modal-title" tabIndex={-1}>
        <button type="button" className="m-icon-btn m-modal-close" aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>

        <div className="m-modal-art">
          <Cover seed={`${track.id}-${track.title}`} cover={track.meta.cover} />
        </div>

        <div className="m-modal-body">
          <p className="m-eyebrow">{track.meta.genre ?? "Track"}</p>
          <h2 id="m-modal-title" className="m-modal-title">
            {track.title}
          </h2>
          <p className="m-by">{track.artistName}</p>

          <dl className="m-kv">
            <div>
              <dt>Price</dt>
              <dd>
                <EthIcon />
                {formatEther(track.price)} ETH
              </dd>
            </div>
            <div>
              <dt>Goes to the artist</dt>
              <dd>100%</dd>
            </div>
            <div>
              <dt>Artist wallet</dt>
              <dd className="m-mono">{shortAddress(track.artist)}</dd>
            </div>
            <div>
              <dt>Track ID</dt>
              <dd className="m-mono">#{track.id}</dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd className="m-mono">{targetNetwork.name}</dd>
            </div>
          </dl>

          <div className="m-modal-actions">
            {!isConnected ? (
              <RainbowKitCustomConnectButton />
            ) : blocked ? (
              <button type="button" className="m-btn m-btn-ghost" disabled>
                {track.owned ? "Owned" : track.isMine ? "Your track" : "Unavailable"}
              </button>
            ) : (
              <button type="button" className="m-btn m-btn-primary" disabled={isPending} onClick={handleBuy}>
                {isPending ? "Confirm in wallet…" : `Buy for ${formatEther(track.price)} ETH`}
              </button>
            )}
          </div>
          {blocked && <p className="m-note">{blocked}</p>}
        </div>
      </div>
    </div>
  );
};
