"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useAccount, useSignMessage } from "wagmi";
import { resolveAudioUrl } from "~~/features/blockcgain/infrastructure/encryption/audio";
import type { PlayerTrack as Track } from "~~/features/blockcgain/types";
import { notification } from "~~/utils/scaffold-eth";
import { getAudioExtension, sanitizeFilename } from "~~/features/blockcgain/lib/audioFilename";

type PlayerContextValue = {
  current: Track | null;
  queue: Track[];
  index: number;
  isPlaying: boolean;
  loading: boolean;
  time: number;
  duration: number;
  volume: number;
  playTrack: (track: Track, queue?: Track[]) => void;
  downloadTrack: (track: Track) => Promise<void>; // ADD THIS
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (value: number) => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export const usePlayer = () => {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside <PlayerProvider>");
  return ctx;
};

const keyOf = (t: Track) => `${t.id}:${t.access}`;

export const PlayerProvider = ({ children }: { children: ReactNode }) => {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<Track[]>([]);
  const indexRef = useRef(-1);
  const loadedKeyRef = useRef<string | null>(null);
  const seqRef = useRef(0); // bumps on every load so a slow, older load cannot overwrite a newer one
  const walletRef = useRef({ address, sign: (message: string) => signMessageAsync({ message }) });
  walletRef.current = { address, sign: (message: string) => signMessageAsync({ message }) };

  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);

  const loadAndPlay = useCallback(async (q: Track[], i: number) => {
    const audio = audioRef.current;
    const track = q[i];
    if (!audio || !track) return;

    const seq = ++seqRef.current;
    queueRef.current = q;
    indexRef.current = i;
    loadedKeyRef.current = null;
    setQueue(q);
    setIndex(i);
    setTime(0);
    setDuration(track.duration);
    setLoading(true);
    audio.pause();

    try {
      const url = await resolveAudioUrl(track, walletRef.current);
      if (seq !== seqRef.current) return;
      loadedKeyRef.current = keyOf(track);
      audio.src = url;
      audio.currentTime = 0;
      await audio.play();
    } catch (e) {
      if (seq !== seqRef.current || (e instanceof DOMException && e.name === "AbortError")) return;
      setIsPlaying(false);
      notification.error(e instanceof Error ? e.message : "Could not play this track.");
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, []);

  const downloadTrack = useCallback(async (track: Track) => {
  if (track.access !== "full") {
    notification.error("Purchase this track before downloading it.");
    return;
  }

  if (!walletRef.current.address) {
    notification.error("Connect your wallet to download this track.");
    return;
  }

  try {
    notification.info("Preparing your download...");

    const url = await resolveAudioUrl(track, walletRef.current);

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Could not retrieve the audio file.");
    }

    const blob = await response.blob();

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");

    const filename = sanitizeFilename(track.title);
    const extension = getAudioExtension(track.mime);

    link.href = objectUrl;
    link.download = `${filename}.${extension}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    // Give the browser time to start the download before revoking.
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);

    notification.success("Download started.");
  } catch (error) {
    notification.error(
      error instanceof Error ? error.message : "Download failed.",
    );
  }
}, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";
    audio.volume = 0.8;
    audioRef.current = audio;

    const onTime = () => setTime(audio.currentTime);
    const onMeta = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      const q = queueRef.current;
      const i = indexRef.current;
      if (i < q.length - 1) {
        void loadAndPlay(q, i + 1);
      } else {
        setIsPlaying(false);
        setTime(0);
      }
    };

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audioRef.current = null;
    };
  }, [loadAndPlay]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    const track = queueRef.current[indexRef.current];
    if (!audio || !track) return;
    if (loadedKeyRef.current !== keyOf(track)) {
      void loadAndPlay(queueRef.current, indexRef.current);
      return;
    }
    if (audio.paused) audio.play().catch(() => setIsPlaying(false));
    else audio.pause();
  }, [loadAndPlay]);


  const playTrack = useCallback(
    (track: Track, q: Track[] = [track]) => {
      if (loadedKeyRef.current === keyOf(track)) {
        toggle();
        return;
      }
      const i = q.findIndex(t => t.id === track.id);
      void loadAndPlay(q, i < 0 ? 0 : i);
    },
    [loadAndPlay, toggle],
  );

  downloadTrack: (track: Track) => Promise<void>;

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || loadedKeyRef.current === null) return;
    audio.currentTime = seconds;
    setTime(seconds);
  }, []);

  const next = useCallback(() => {
    const q = queueRef.current;
    if (!q.length) return;
    void loadAndPlay(q, (indexRef.current + 1) % q.length);
  }, [loadAndPlay]);

  const prev = useCallback(() => {
    const audio = audioRef.current;
    const q = queueRef.current;
    if (!audio || !q.length) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      setTime(0);
      return;
    }
    void loadAndPlay(q, Math.max(0, indexRef.current - 1));
  }, [loadAndPlay]);

  const setVolume = useCallback((value: number) => {
    setVolumeState(value);
    if (audioRef.current) audioRef.current.volume = value;
  }, []);

  // Space toggles playback unless the user is typing or on a focusable control.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const el = e.target as HTMLElement | null;
      if (el && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(el.tagName) || el.isContentEditable)) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  const value = useMemo<PlayerContextValue>(
    () => ({
      current: queue[index] ?? null,
      queue,
      index,
      isPlaying,
      loading,
      time,
      duration,
      volume,
      playTrack,
      toggle,
      next,
      prev,
      seek,
      setVolume,
      downloadTrack,
    }),
    [queue, index, isPlaying, loading, time, duration, volume, playTrack, toggle, next, prev, seek, setVolume, downloadTrack],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
};
