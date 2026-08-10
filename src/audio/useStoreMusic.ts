"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StoreMusic, moodFor } from "./storeMusic";

const STORAGE_KEY = "aisle:muted";

/**
 * Store music, tied to the moment the shopper walks in.
 *
 * Entry is a click, which is exactly the gesture browsers require before they
 * will let a page make a sound, so the door doubles as the unlock. Anyone who
 * mutes stays muted on their next visit, because asking someone to mute the
 * same site twice is how they stop coming back.
 */
export function useStoreMusic(templateId: string, entered: boolean) {
  const [muted, setMuted] = useState(false);
  const music = useRef<StoreMusic | null>(null);

  useEffect(() => {
    setMuted(window.localStorage.getItem(STORAGE_KEY) === "1");
  }, []);

  useEffect(() => {
    if (!entered) return;
    if (!music.current) {
      music.current = new StoreMusic(moodFor(templateId));
      if (process.env.NODE_ENV !== "production") {
        (window as unknown as { __music?: StoreMusic }).__music = music.current;
      }
    }
    const player = music.current;

    if (muted) {
      player.stop();
      return;
    }
    void player.start();

    // Nobody wants a shop playing out of a tab they switched away from.
    const onVisibility = () => {
      if (document.hidden) player.stop();
      else void player.start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [entered, muted, templateId]);

  useEffect(
    () => () => {
      music.current?.dispose();
      music.current = null;
    },
    []
  );

  const toggleMute = useCallback(() => {
    setMuted((was) => {
      const next = !was;
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      return next;
    });
  }, []);

  return { muted, toggleMute };
}
