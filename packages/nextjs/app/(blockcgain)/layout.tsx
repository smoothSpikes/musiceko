import type { ReactNode } from "react";
import { BlockcgainShell } from "~~/features/blockcgain/components/BlockcgainShell";
import "~~/styles/blockcgain.css";

export default function MurmurLayout({ children }: { children: ReactNode }) {
  return <BlockcgainShell>{children}</BlockcgainShell>;
}
