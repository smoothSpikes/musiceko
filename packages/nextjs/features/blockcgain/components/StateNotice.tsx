"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useTracks } from "./CatalogueProvider";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useTargetNetwork } from "~~/hooks/scaffold-eth";

/** Shown instead of page content when the contracts are missing or the catalogue is still loading. */
export const CatalogueGate = ({ children }: { children: ReactNode }) => {
  const { isDeployed, isLoading } = useTracks();
  const { targetNetwork } = useTargetNetwork();

  if (!isDeployed && !isLoading) {
    return (
      <div className="m-wrap">
        <div className="m-empty">
          <h2>Contracts not found on {targetNetwork.name}</h2>
          <p>Deploy MusicRegistry and MusicMarketplace to this network (yarn deploy), then reload.</p>
        </div>
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="m-wrap">
        <div className="m-empty">
          <p>Loading tracks from the chain…</p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
};

export const EmptyState = ({
  title,
  body,
  href,
  cta,
}: {
  title: string;
  body: string;
  href?: string;
  cta?: string;
}) => (
  <div className="m-empty">
    <h2>{title}</h2>
    <p>{body}</p>
    {href && cta && (
      <Link href={href} className="m-btn m-btn-primary">
        {cta}
      </Link>
    )}
  </div>
);

export const ConnectPrompt = ({ title, body }: { title: string; body: string }) => (
  <div className="m-empty">
    <h2>{title}</h2>
    <p>{body}</p>
    <RainbowKitCustomConnectButton />
  </div>
);
