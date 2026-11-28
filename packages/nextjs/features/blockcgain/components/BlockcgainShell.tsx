"use client";

import type { ReactNode } from "react";
import { CatalogueProvider } from "./CatalogueProvider";
import { Header } from "./Header";
import { PlayerBar } from "./PlayerBar";
import { PlayerProvider } from "./PlayerProvider";
import { PurchaseProvider } from "./PurchaseModal";
import { useTargetNetwork } from "~~/hooks/scaffold-eth";

const Footer = () => {
  const { targetNetwork } = useTargetNetwork();
  return (
    <footer className="m-wrap m-footer">
      <p>Murmur. Buy music straight from the artists. 100% of every sale goes to them.</p>
      <span className="m-chip">Network: {targetNetwork.name}</span>
    </footer>
  );
};

/**
 * Lives in the route-group layout, so the player keeps playing while you move
 * between Discover, Library, Studio and Publish.
 */
export const BlockcgainShell = ({ children }: { children: ReactNode }) => (
  <CatalogueProvider>
    <PlayerProvider>
      <div className="m-shell">
        <PurchaseProvider>
          <Header />
          <main className="m-main">
            {children}
            <Footer />
          </main>
          <PlayerBar />
        </PurchaseProvider>
      </div>
    </PlayerProvider>
  </CatalogueProvider>
);
