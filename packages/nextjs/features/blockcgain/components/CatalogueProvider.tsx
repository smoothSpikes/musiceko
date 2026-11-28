"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { useCatalogue } from "~~/features/blockcgain/hooks/useCatalogue";

type CatalogueValue = ReturnType<typeof useCatalogue>;

const CatalogueContext = createContext<CatalogueValue | null>(null);

/** Reads the chain once for the whole app; pages and modals consume it. */
export const CatalogueProvider = ({ children }: { children: ReactNode }) => {
  const value = useCatalogue();
  return <CatalogueContext.Provider value={value}>{children}</CatalogueContext.Provider>;
};

export const useTracks = () => {
  const ctx = useContext(CatalogueContext);
  if (!ctx) throw new Error("useTracks must be used inside <CatalogueProvider>");
  return ctx;
};
