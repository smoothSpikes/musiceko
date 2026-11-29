"use client";
import { CollaborationsInbox } from "~~/features/blockcgain/components/CollaborationsInbox";
import Link from "next/link";
import type { NextPage } from "next";
import { formatEther, isAddress, type Address} from "viem";
import { useAccount } from "wagmi";
import { useTracks } from "~~/features/blockcgain/components/CatalogueProvider";
import { Cover } from "~~/features/blockcgain/components/Cover";
import { CatalogueGate, ConnectPrompt, EmptyState } from "~~/features/blockcgain/components/StateNotice";
import { useScaffoldEventHistory, useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { shortAddress } from "~~/features/blockcgain/lib/format";

const RecentSales = ({ artist }: { artist: Address }) => {
  const { tracks } = useTracks();
  const { data: events, isLoading } = useScaffoldEventHistory({
    contractName: "MusicMarketplace",
    eventName: "TrackPurchased",
    fromBlock: 0n,
    filters: { artist },
    watch: true,
  });

  const titleFor = (id: bigint | undefined) => tracks.find(t => BigInt(t.id) === id)?.title ?? `Track #${id}`;
  const sales = (events ?? []).slice(0, 8);

  return (
    <section className="m-panel">
      <h3 className="m-panel-title">Recent sales</h3>
      {isLoading ? (
        <p className="m-note">Loading…</p>
      ) : sales.length === 0 ? (
        <p className="m-note">No sales yet.</p>
      ) : (
        <ul className="m-rows">
          {sales.map((e, i) => (
            <li key={`${e.transactionHash}-${i}`} className="m-row">
              <div className="m-row-main">
                <p className="m-row-title">{titleFor(e.args.trackId)}</p>
                <p className="m-row-sub m-mono">Bought by {shortAddress(String(e.args.buyer))}</p>
              </div>
              <span className="m-price">{formatEther(e.args.amount ?? 0n)} ETH</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const Studio = () => {
  const { address, isConnected } = useAccount();
  const { tracks, refetch } = useTracks();

  const { data: isRegistered } = useScaffoldReadContract({
    contractName: "MusicRegistry",
    functionName: "isRegisteredArtist",
    args: [address],
  });
  const { data: pending, refetch: refetchPending } = useScaffoldReadContract({
    contractName: "MusicMarketplace",
    functionName: "pendingEarnings",
    args: [address],
  });
  const { writeContractAsync: writeMarket, isPending: withdrawing } = useScaffoldWriteContract({
    contractName: "MusicMarketplace",
  });
  const { writeContractAsync: writeRegistry, isPending: updating } = useScaffoldWriteContract({
    contractName: "MusicRegistry",
  });

  if (!isConnected || !address) {
    return <ConnectPrompt title="Connect your wallet" body="Studio shows your tracks, sales and earnings." />;
  }
  if (!isRegistered) {
    return (
      <EmptyState
        title="You are not registered as an artist"
        body="Register with an artist name, then publish your first track."
        href="/publish"
        cta="Register and publish"
      />
    );
  }

  const mine = tracks.filter(t => t.isMine);
  const earnings = pending ?? 0n;

  const handleWithdraw = async () => {
    try {
      await writeMarket({ functionName: "withdrawEarnings" });
      await refetchPending();
    } catch {
      // Error notification is shown by the hook.
    }
  };

  const handleToggle = async (id: number, available: boolean) => {
    try {
      await writeRegistry({ functionName: "setAvailability", args: [BigInt(id), !available] });
      await refetch();
    } catch {
      // Error notification is shown by the hook.
    }
  };

  return (
    <>
      <div className="m-sec-head">
        <h2>Studio</h2>
        <Link className="m-sec-link" href="/publish">
          Publish a track
        </Link>
      </div>

      <div className="m-stats">
        <div className="m-stat">
          <span className="m-meta-label">Available to withdraw</span>
          <span className="m-stat-value">{formatEther(earnings)} ETH</span>
          <button
            type="button"
            className="m-btn m-btn-primary m-btn-sm"
            disabled={earnings === 0n || withdrawing}
            onClick={handleWithdraw}
          >
            {withdrawing ? "Confirm in wallet…" : "Withdraw"}
          </button>
        </div>
        <div className="m-stat">
          <span className="m-meta-label">Published tracks</span>
          <span className="m-stat-value">{mine.length}</span>
        </div>
      </div>

      <div className="m-studio-grid">
        <section className="m-panel">
          <h3 className="m-panel-title">Your tracks</h3>
          {mine.length === 0 ? (
            <p className="m-note">You have not published anything yet.</p>
          ) : (
            <ul className="m-rows">
              {mine.map(t => (
                <li key={t.id} className="m-row">
                  <div className="m-row-art">
                    <Cover seed={`${t.id}-${t.title}`} cover={t.meta.cover} />
                  </div>
                  <div className="m-row-main">
                    <p className="m-row-title">{t.title}</p>
                    <p className="m-row-sub m-mono">
                      #{t.id} · {formatEther(t.price)} ETH
                    </p>
                  </div>
                  <span className={`m-tag${t.available ? " m-tag-on" : ""}`}>{t.available ? "On sale" : "Paused"}</span>
                  <button
                    type="button"
                    className="m-btn m-btn-ghost m-btn-sm"
                    disabled={updating}
                    onClick={() => handleToggle(t.id, t.available)}
                  >
                    {t.available ? "Pause sales" : "Resume sales"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
{address && isAddress(address) && (
  <>
    <CollaborationsInbox />
    <RecentSales artist={address as Address} />
  </>
)}	
	</div>
    </>
  );
};

const StudioPage: NextPage = () => (
  <div className="m-wrap m-page">
    <CatalogueGate>
      <Studio />
    </CatalogueGate>
  </div>
);

export default StudioPage;
