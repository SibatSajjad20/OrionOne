"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const OrionCursor = dynamic(() => import("./OrionCursor"), { ssr: false });
const MagneticEffects = dynamic(() => import("./MagneticEffects"), { ssr: false });

const INTERACTION_EVENTS = [
  "pointermove",
  "wheel",
  "scroll",
  "touchstart",
  "keydown",
] as const;

export default function ClientChrome() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const arm = (event: Event) => {
      if (event.type === "scroll" && window.scrollY <= 2) return;
      setReady(true);
      INTERACTION_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, arm);
      });
    };
    INTERACTION_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, arm, { passive: true });
    });
    return () => {
      INTERACTION_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, arm);
      });
    };
  }, []);

  if (!ready) return null;

  return (
    <>
      <OrionCursor />
      <MagneticEffects />
    </>
  );
}
