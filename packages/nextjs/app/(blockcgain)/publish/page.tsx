
"use client";
import {
  encodePacked,
  isAddress,
  keccak256,
  parseEther,
  stringToHex,
} from "viem";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { NextPage } from "next";

import type { Address } from "viem";
import { useAccount, useSignMessage, usePublicClient } from "wagmi";

import { useTracks } from "~~/features/blockcgain/components/CatalogueProvider";
import { ConnectPrompt } from "~~/features/blockcgain/components/StateNotice";
import {
  PUBLISH_STEPS,
  prepareRelease,
} from "~~/features/blockcgain/application/publish-track";
import {
  useScaffoldContract,
  useScaffoldReadContract,
  useScaffoldWriteContract,
} from "~~/hooks/scaffold-eth";

type CollaboratorInput = {
  wallet: string;
  percentage: string;
};

/**
 * Converts a percentage into basis points.
 * Supports up to two decimal places:
 * 50 = 5000, 12.5 = 1250, 0.01 = 1.
 */
const percentageToBps = (value: string): number | null => {
  const normalized = value.trim();

  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [whole, fraction = ""] = normalized.split(".");
  const bps =
    Number(whole) * 100 +
    Number((fraction + "00").slice(0, 2));

  if (!Number.isSafeInteger(bps) || bps <= 0 || bps > 10_000) {
    return null;
  }

  return bps;
};

// ============================================================
// ARTIST REGISTRATION
// ============================================================

const RegisterArtist = ({
  onDone,
}: {
  onDone: () => Promise<boolean>;
}) => {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const publicClient = usePublicClient();

  const { writeContractAsync, isPending } = useScaffoldWriteContract({
    contractName: "MusicRegistry",
  });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!name.trim() || checking || isPending) return;

    setError(null);
    setChecking(true);

    try {
      const txHash = await writeContractAsync({
        functionName: "registerArtist",
        args: [name.trim()],
      });

      if (!txHash) {
        throw new Error("Registration transaction hash was not returned.");
      }

      if (!publicClient) {
        throw new Error("Unable to connect to the blockchain.");
      }

      const receipt = await publicClient.waitForTransactionReceipt({
        hash: txHash,
      });

      if (receipt.status !== "success") {
        throw new Error("Artist registration transaction failed.");
      }

      const registered = await onDone();

      if (!registered) {
        throw new Error(
          "Transaction confirmed, but artist registration could not be verified. Check your wallet network and try refreshing.",
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Artist registration failed.",
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <form className="m-form" onSubmit={submit}>
      <h2>Register as an artist</h2>

      <p className="m-help">
        One-time step. Your name is stored on-chain and shown on every track
        you publish.
      </p>

      <div className="m-field">
        <label htmlFor="artist-name">Artist name</label>

        <input
          id="artist-name"
          className="m-input"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Orrin Vale"
          maxLength={60}
          required
          disabled={checking || isPending}
        />
      </div>

      {error && (
        <p className="m-error" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="m-btn m-btn-primary"
        disabled={isPending || checking || !name.trim()}
      >
        {isPending
          ? "Confirm in wallet…"
          : checking
            ? "Confirming registration…"
            : "Register"}
      </button>
    </form>
  );
};

// ============================================================
// TRACK PUBLISHING
// ============================================================

const PublishForm = () => {
  const router = useRouter();

  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const publicClient = usePublicClient();
  const { refetch } = useTracks();
  const { data: registryContract } = useScaffoldContract({
    contractName: "MusicRegistry",
  });

  const { writeContractAsync } = useScaffoldWriteContract({
    contractName: "MusicRegistry",
  });

  // Track information
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [genre, setGenre] = useState("");
  const [description, setDescription] = useState("");

  // Collaboration information
  const [collaborative, setCollaborative] = useState(false);
  const [publisherShare, setPublisherShare] = useState("50");

  const [collaborators, setCollaborators] = useState<CollaboratorInput[]>([
    { wallet: "", percentage: "50" },
  ]);

  // Uploaded files
  const [file, setFile] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);

  // Publishing state
  const [step, setStep] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = step !== null;

  // ----------------------------------------------------------
  // COLLABORATION VALIDATION
  // ----------------------------------------------------------

  const publisherBps = percentageToBps(publisherShare);

  const collaboratorBps = collaborators.map(item =>
    percentageToBps(item.percentage),
  );

  const totalBps =
    (publisherBps ?? 0) +
    collaboratorBps.reduce<number>(
      (total, share) => total + (share ?? 0),
      0,
    );

  const collaboratorAddresses = collaborators.map(item =>
    item.wallet.trim().toLowerCase(),
  );

  const validCollaboratorAddresses =
    collaborators.length > 0 &&
    collaborators.every(item =>
      isAddress(item.wallet.trim(), { strict: false }),
    ) &&
    new Set(collaboratorAddresses).size === collaborators.length &&
    !collaboratorAddresses.includes(address?.toLowerCase() ?? "");

  const collaborationError = !collaborative
    ? null
    : publisherBps === null
      ? "Enter a valid publisher percentage."
      : collaboratorBps.some(share => share === null)
        ? "Every collaborator must have a valid positive percentage."
        : !validCollaboratorAddresses
          ? "Enter unique, valid collaborator wallets. The publisher must not be added twice."
          : totalBps !== 10_000
            ? `Your allocation currently totals ${(totalBps / 100).toFixed(2)}%. It must total exactly 100%.`
            : null;

  const ready =
    !!file &&
    title.trim() !== "" &&
    price.trim() !== "" &&
    (!collaborative || collaborationError === null);

  // ----------------------------------------------------------
  // COLLABORATOR MANAGEMENT
  // ----------------------------------------------------------

  const addCollaborator = () => {
    if (collaborators.length >= 9 || busy) return;

    setCollaborators(current => [
      ...current,
      { wallet: "", percentage: "0" },
    ]);
  };

  const removeCollaborator = (index: number) => {
    setCollaborators(current =>
      current.filter((_, i) => i !== index),
    );
  };

  const updateCollaborator = (
    index: number,
    field: keyof CollaboratorInput,
    value: string,
  ) => {
    setCollaborators(current =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  // ----------------------------------------------------------
  // PUBLISH TRANSACTION
  // ----------------------------------------------------------

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!file || !address || busy) return;

    setError(null);

    let wei: bigint;

    try {
      wei = parseEther(price);
    } catch {
      setError("Enter the price as a number, for example 0.02");
      return;
    }

    if (wei <= 0n) {
      setError("Price must be greater than zero.");
      return;
    }

    try {
      // Prepare, encrypt and upload the release.
      const prepared = await prepareRelease(
        {
          file,
          cover,
          title: title.trim(),
          genre: genre.trim(),
          description: description.trim(),
        },
        {
          address,
          sign: message => signMessageAsync({ message }),
          onStep: setStep,
        },
      );

      // ----------------------------------------------------------
// FILE COMMITMENT
// ----------------------------------------------------------

if (!publicClient || !registryContract) {
  throw new Error("Unable to connect to MusicRegistry.");
}

setStep(4);

// Reproduce Solidity:
// keccak256(abi.encodePacked(msg.sender, originalFileHash))
const commitment = keccak256(
  encodePacked(
    ["address", "bytes32"],
    [address, prepared.fileHash],
  ),
);

// Check whether this wallet has already committed this file.
let commitmentBlock = await registryContract.read.commitBlock([
  commitment,
]);

// Create a commitment only if one does not already exist.
if (commitmentBlock === 0n) {
  const commitTxHash = await writeContractAsync({
    functionName: "commitToFile",
    args: [commitment],
  });

  if (!commitTxHash) {
    throw new Error("File commitment transaction was not submitted.");
  }

  const commitReceipt = await publicClient.waitForTransactionReceipt({
    hash: commitTxHash,
  });

  if (commitReceipt.status !== "success") {
    throw new Error("File commitment transaction failed.");
  }

  commitmentBlock = commitReceipt.blockNumber;
}

// Ensure the publishing transaction is mined in a later block.
const currentBlock = await publicClient.getBlockNumber();

while (
  (await publicClient.getBlockNumber()) <= commitmentBlock
) {
  await new Promise(resolve => setTimeout(resolve, 1000));
}

// ----------------------------------------------------------
// PUBLISH TRACK
// ----------------------------------------------------------

setStep(5);

let txHash: `0x${string}` | undefined;

      if (!collaborative) {
        // Preserve the original solo publishing path.
        txHash = await writeContractAsync({
          functionName: "publishTrack",
          args: [
            title.trim(),
            prepared.metadataCID,
            prepared.audioCID,
            prepared.fileHash,
            wei,
          ],
        });
      } else {
        // Revalidate the collaboration proposal.
        if (collaborationError !== null || publisherBps === null) {
          throw new Error(
            collaborationError ?? "Invalid collaboration allocation.",
          );
        }

        const contributors = [
          {
            wallet: address as Address,
            share: publisherBps,
          },
          ...collaborators.map((item, index) => ({
            wallet: item.wallet.trim() as Address,
            share: collaboratorBps[index] as number,
          })),
        ];

        // Ensure deterministic ordering for the agreement fingerprint.
        contributors.sort((a, b) =>
          a.wallet.toLowerCase().localeCompare(b.wallet.toLowerCase()),
        );

        const agreement = {
          version: 1,
          track: {
            title: title.trim(),
            metadataCID: prepared.metadataCID,
            audioCID: prepared.audioCID,
            fileHash: prepared.fileHash,
            price: wei.toString(),
          },
          publisher: address.toLowerCase(),
          contributors: contributors.map(item => ({
            wallet: item.wallet.toLowerCase(),
            shareBps: item.share,
          })),
        };

        const agreementHash = keccak256(
          stringToHex(JSON.stringify(agreement)),
        );

        // Create a pending collaboration proposal.
        txHash = await writeContractAsync({
          functionName: "publishTrackWithShares",
          args: [
            title.trim(),
            prepared.metadataCID,
            prepared.audioCID,
            prepared.fileHash,
            wei,
            contributors.map(item => item.wallet),
            contributors.map(item => item.share),
            agreementHash,
          ],
        });
      }

      // Validate the returned transaction hash.
      if (!txHash) {
        throw new Error("The publishing transaction was not submitted.");
      }

      if (!publicClient) {
        throw new Error("Unable to connect to the blockchain client.");
      }

      // Wait for blockchain confirmation.
      const receipt = await publicClient.waitForTransactionReceipt({
        hash: txHash,
      });

      if (receipt.status !== "success") {
        throw new Error("The publishing transaction failed.");
      }

      // Refresh the catalogue.
      await refetch();

      // Navigate to Studio.
      router.push("/studio");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Publishing failed.",
      );
      setStep(null);
    }
  };

  // ==========================================================
  // PUBLISH FORM
  // ==========================================================

  return (
    <form className="m-form" onSubmit={submit}>
      <h2>Publish a track</h2>

      <p className="m-help">
        Your audio is encrypted in this browser before it is uploaded.
        Listeners hear a free 30 second preview; the full track unlocks for
        wallets that buy it.
      </p>

      {/* Audio file */}
      <div className="m-field">
        <label htmlFor="track-file">Audio file</label>

        <input
          id="track-file"
          className="m-input m-file"
          type="file"
          accept="audio/*"
          disabled={busy}
          onChange={e => setFile(e.target.files?.[0] ?? null)}
          required
        />

        <p className="m-help">MP3, WAV, M4A or OGG. Up to 100 MB.</p>
      </div>

      {/* Track title */}
      <div className="m-field">
        <label htmlFor="track-title">Title</label>

        <input
          id="track-title"
          className="m-input"
          value={title}
          disabled={busy}
          onChange={e => setTitle(e.target.value)}
          required
        />
      </div>

      {/* Price */}
      <div className="m-field">
        <label htmlFor="track-price">Price (ETH)</label>

        <input
          id="track-price"
          className="m-input m-mono"
          inputMode="decimal"
          placeholder="0.02"
          value={price}
          disabled={busy}
          onChange={e => setPrice(e.target.value)}
          required
        />
      </div>

      {/* Genre */}
      <div className="m-field">
        <label htmlFor="track-genre">Genre</label>

        <input
          id="track-genre"
          className="m-input"
          value={genre}
          disabled={busy}
          onChange={e => setGenre(e.target.value)}
          placeholder="Ambient dub"
        />
      </div>

      {/* Description */}
      <div className="m-field">
        <label htmlFor="track-desc">Description</label>

        <textarea
          id="track-desc"
          className="m-input m-textarea"
          rows={3}
          value={description}
          disabled={busy}
          onChange={e => setDescription(e.target.value)}
        />
      </div>

      {/* Collaboration mode */}
      <div className="m-field">
        <label>Release ownership</label>

        <label className="m-help">
          <input
            type="checkbox"
            checked={collaborative}
            disabled={busy}
            onChange={e => setCollaborative(e.target.checked)}
          />
          {" "}This track has collaborators
        </label>

        {!collaborative && (
          <p className="m-help">
            Solo release: you retain 100% ownership and revenue.
          </p>
        )}
      </div>

      {/* Collaboration allocation */}
      {collaborative && (
        <div className="m-panel">
          <h3>Revenue and ownership allocation</h3>

          <p className="m-help">
            Define how the track's revenue is shared. The publisher is
            automatically included in the agreement.
          </p>

          {/* Publisher share */}
          <div className="m-field">
            <label htmlFor="publisher-share">
              Your share — publisher (%)
            </label>

            <input
              id="publisher-share"
              className="m-input m-mono"
              type="number"
              min="0.01"
              max="100"
              step="0.01"
              value={publisherShare}
              disabled={busy}
              onChange={e => setPublisherShare(e.target.value)}
            />
          </div>

          {/* Collaborators */}
          <div className="m-field">
            <label>Collaborators</label>

            {collaborators.map((collaborator, index) => (
              <div key={index} className="m-field">
                <label htmlFor={`collaborator-wallet-${index}`}>
                  Collaborator {index + 1} wallet
                </label>

                <input
                  id={`collaborator-wallet-${index}`}
                  className="m-input m-mono"
                  placeholder="0x..."
                  value={collaborator.wallet}
                  disabled={busy}
                  onChange={e =>
                    updateCollaborator(index, "wallet", e.target.value)
                  }
                />

                <label htmlFor={`collaborator-share-${index}`}>
                  Revenue share (%)
                </label>

                <input
                  id={`collaborator-share-${index}`}
                  className="m-input m-mono"
                  type="number"
                  min="0.01"
                  max="100"
                  step="0.01"
                  value={collaborator.percentage}
                  disabled={busy}
                  onChange={e =>
                    updateCollaborator(index, "percentage", e.target.value)
                  }
                />

                <button
                  type="button"
                  className="m-btn"
                  disabled={busy || collaborators.length <= 1}
                  onClick={() => removeCollaborator(index)}
                >
                  Remove collaborator
                </button>
              </div>
            ))}

            <button
              type="button"
              className="m-btn"
              disabled={busy || collaborators.length >= 9}
              onClick={addCollaborator}
            >
              + Add collaborator
            </button>
          </div>

          {/* Allocation status */}
          <div className="m-field">
            <strong>
              Total allocation: {(totalBps / 100).toFixed(2)}%
            </strong>

            {collaborationError ? (
              <p className="m-error" role="alert">
                {collaborationError}
              </p>
            ) : (
              <p className="m-help">
                Allocation is valid. All collaborators must accept before
                the track can be finalized.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Cover image */}
      <div className="m-field">
        <label htmlFor="track-cover">Cover image (optional)</label>

        <input
          id="track-cover"
          className="m-input m-file"
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={e => setCover(e.target.files?.[0] ?? null)}
        />

        <p className="m-help">
          Without one, Blockcgain generates artwork from the track title.
        </p>
      </div>

      {/* Publishing progress */}
      {busy && (
        <ol className="m-steps" aria-live="polite">
          {PUBLISH_STEPS.map((label, i) => (
            <li
              key={label}
              className={
                i < step
                  ? "is-done"
                  : i === step
                    ? "is-active"
                    : undefined
              }
            >
              {label}
            </li>
          ))}
        </ol>
      )}

      {/* Error message */}
      {error && (
        <p className="m-error" role="alert">
          {error}
        </p>
      )}

      {/* Submit */}
      <button
        type="submit"
        className="m-btn m-btn-primary"
        disabled={!ready || busy}
      >
        {busy ? "Publishing…" : "Publish track"}
      </button>
    </form>
  );
};

// ============================================================
// PUBLISH PAGE STATE
// ============================================================

const Publish = () => {
  const { address, isConnected } = useAccount();

  const {
    data: isRegistered,
    isLoading,
    refetch,
  } = useScaffoldReadContract({
    contractName: "MusicRegistry",
    functionName: "isRegisteredArtist",
    args: [address],
  });

  if (!isConnected) {
    return (
      <ConnectPrompt
        title="Connect your wallet"
        body="Publishing is tied to your wallet address."
      />
    );
  }

  if (isLoading || isRegistered === undefined) {
    return (
      <div className="m-form">
        <p className="m-help">
          Checking your artist registration…
        </p>
      </div>
    );
  }

  if (isRegistered !== true) {
    return (
      <RegisterArtist
        onDone={async () => {
          const result = await refetch();
          return result.data === true;
        }}
      />
    );
  }

  return <PublishForm />;
};

// ============================================================
// PAGE EXPORT
// ============================================================

const PublishPage: NextPage = () => {
  return (
    <div className="m-wrap m-page m-page-narrow">
      <Publish />
    </div>
  );
};

export default PublishPage;

