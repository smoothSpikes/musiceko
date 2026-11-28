"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "./Icons";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";

const NAV = [
  { href: "/", label: "Discover" },
  { href: "/library", label: "Library" },
  { href: "/studio", label: "Studio" },
  { href: "/publish", label: "Publish" },
];

export const Header = () => {
  const pathname = usePathname();

  return (
    <header className="m-header">
      <div className="m-wrap m-header-in">
        <Link href="/" className="m-logo" aria-label="Murmur home">
          <LogoMark className="m-logo-mark" />
          <span>Murmur</span>
        </Link>

        <nav className="m-nav" aria-label="Primary">
          {NAV.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href ? "is-active" : undefined}
              aria-current={pathname === item.href ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="m-header-end">
          <RainbowKitCustomConnectButton />
        </div>
      </div>
    </header>
  );
};
