
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { NextPage } from "next";
import { parseEther } from "viem";
import { useAccount, useSignMessage, usePublicClient } from "wagmi";

import { useTracks } from "~~/features/blockcgain/components/CatalogueProvider";
import { ConnectPrompt } from "~~/features/blockcgain/components/StateNotice";
import { PUBLISH_STEPS, prepareRelease } from "~~/features/blockcgain/application/publish-track";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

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
      // Submit the registration transaction.
      const txHash = await writeContractAsync({
        functionName: "registerArtist",
        args: [name.trim()],
      });

      // Ensure we received a valid transaction hash.
      if (!txHash) {
        throw new Error("Registration transaction hash was not returned.");
      }

      if (!publicClient) {
        throw new Error("Unable to connect to the blockchain.");
      }

      // Wait until the transaction is mined.
      const receipt = await publicClient.waitForTransactionReceipt({
        hash: txHash,
      });

      if (receipt.status !== "success") {
        throw new Error("Artist registration transaction failed.");
      }

      // Refresh the artist registration state.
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

  const { writeContractAsync } = useScaffoldWriteContract({
    contractName: "MusicRegistry",
  });

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [genre, setGenre] = useState("");
  const [description, setDescription] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);

  const [step, setStep] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = step !== null;
  const ready = !!file && title.trim() !== "" && price.trim() !== "";

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!file || !address) return;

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

      // Publish the track on-chain.
      setStep(4);

      const txHash = await writeContractAsync({
        functionName: "publishTrack",
        args: [
          title.trim(),
          prepared.metadataCID,
          prepared.audioCID,
          prepared.fileHash,
          wei,
        ],
      });

      if (!txHash) {
        throw new Error("Publishing transaction hash was not returned.");
      }

      if (!publicClient) {
        throw new Error("Unable to connect to the blockchain.");
      }

      const receipt = await publicClient.waitForTransactionReceipt({
        hash: txHash,
      });

      if (receipt.status !== "success") {
        throw new Error("Track publishing transaction failed.");
      }

      await refetch();

      router.push("/studio");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Publishing failed.",
      );

      setStep(null);
    }
  };

  return (
    <form className="m-form" onSubmit={submit}>
      <h2>Publish a track</h2>

      <p className="m-help">
        Your audio is encrypted in this browser before it is uploaded.
        Listeners hear a free 30 second preview; the full track unlocks for
        wallets that buy it.
      </p>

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

      {error && (
        <p className="m-error" role="alert">
          {error}
        </p>
      )}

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
  
