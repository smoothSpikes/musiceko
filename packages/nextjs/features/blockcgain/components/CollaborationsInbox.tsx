
"use client";

import { useAccount } from "wagmi";
import type { Address } from "viem";
import { useTracks } from "~~/features/blockcgain/components/CatalogueProvider";
import {
  useScaffoldEventHistory,
  useScaffoldReadContract,
  useScaffoldWriteContract,
} from "~~/hooks/scaffold-eth";

const ProposalCard = ({
  trackId,
  publisher,
  address,
  title,
}: {
  trackId: bigint;
  publisher: Address;
  address: Address;
  title: string;
}) => {
  const {
    data: details,
    isLoading,
    refetch: refetchDetails,
  } = useScaffoldReadContract({
    contractName: "MusicRegistry",
    functionName: "getContributorDetails",
    args: [trackId],
  });

  const {
    data: status,
    refetch: refetchStatus,
  } = useScaffoldReadContract({
    contractName: "MusicRegistry",
    functionName: "proposalStatus",
    args: [trackId],
  });

  const { writeContractAsync, isPending } = useScaffoldWriteContract({
    contractName: "MusicRegistry",
  });

  if (isLoading || !details || status === undefined) return null;
  if (Number(status) !== 1) return null;

  const [wallets, shares, responded, accepted] = details;

  const isPublisher = publisher.toLowerCase() === address.toLowerCase();

  const myIndex = wallets.findIndex(
    wallet => wallet.toLowerCase() === address.toLowerCase(),
  );

  const refresh = async () => {
    await Promise.all([refetchDetails(), refetchStatus()]);
  };

  const respond = async (decision: boolean) => {
    try {
      await writeContractAsync({
        functionName: "respondToProposal",
        args: [trackId, decision],
      });
      await refresh();
    } catch {
      // Scaffold-ETH displays the transaction error.
    }
  };

  const finalize = async () => {
    try {
      await writeContractAsync({
        functionName: "finalizeTrack",
        args: [trackId],
      });
      await refresh();
    } catch {
      // Scaffold-ETH displays the transaction error.
    }
  };

  // Publisher view
  if (isPublisher) {
    const allResponded = responded.length > 0 && responded.every(Boolean);
    const allAccepted = allResponded && accepted.every(Boolean);
    const hasRejected = responded.some((r, i) => r && !accepted[i]);
    const waiting = responded.filter(r => !r).length;

    return (
      <li className="m-row">
        <div className="m-row-main">
          <p className="m-row-title">{title}</p>
          <p className="m-row-sub">
            Track #{trackId.toString()} · {wallets.length} collaborators
          </p>
          <p className="m-note">
            {hasRejected
              ? "A collaborator rejected this proposal."
              : waiting > 0
                ? `Waiting for ${waiting} response(s).`
                : "All collaborators accepted."}
          </p>
        </div>

        <button
          type="button"
          className="m-btn m-btn-primary m-btn-sm"
          disabled={!allAccepted || isPending}
          onClick={finalize}
        >
          {isPending ? "Confirm in wallet…" : "Finalize agreement"}
        </button>
      </li>
    );
  }

  // Collaborator view
  if (myIndex === -1 || responded[myIndex]) return null;

  const share = Number(shares[myIndex]) / 100;

  return (
    <li className="m-row">
      <div className="m-row-main">
        <p className="m-row-title">{title}</p>
        <p className="m-row-sub">
          Track #{trackId.toString()} · Your share: {share}%
        </p>
      </div>

      <button
        type="button"
        className="m-btn m-btn-primary m-btn-sm"
        disabled={isPending}
        onClick={() => respond(true)}
      >
        Accept
      </button>

      <button
        type="button"
        className="m-btn m-btn-ghost m-btn-sm"
        disabled={isPending}
        onClick={() => respond(false)}
      >
        Reject
      </button>
    </li>
  );
};

export const CollaborationsInbox = () => {
  const { address } = useAccount();
  const { tracks } = useTracks();

  const { data: events, isLoading } = useScaffoldEventHistory({
    contractName: "MusicRegistry",
    eventName: "ContributorProposalCreated",
    fromBlock: 0n,
    watch: true,
  });

  if (!address) return null;

  const proposals = (events ?? []).flatMap(event => {
    const trackId = event.args.trackId;
    const publisher = event.args.publisher;

    if (typeof trackId !== "bigint" || !publisher) return [];

    return [{ trackId, publisher }];
  });

  return (
    <section className="m-panel">
      <h3 className="m-panel-title">Collaborations</h3>

      {isLoading ? (
        <p className="m-note">Loading proposals…</p>
      ) : proposals.length === 0 ? (
        <p className="m-note">No collaboration proposals yet.</p>
      ) : (
        <ul className="m-rows">
          {proposals.map(proposal => {
            const track = tracks.find(t => BigInt(t.id) === proposal.trackId);

            return (
              <ProposalCard
                key={proposal.trackId.toString()}
                trackId={proposal.trackId}
                publisher={proposal.publisher}
                address={address}
                title={track?.title ?? `Track #${proposal.trackId}`}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
};
 
