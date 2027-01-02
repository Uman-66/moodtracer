"use client";

import { useEffect, useState } from "react";

/**
 * Boot splash screen. Rendered by React and unmounted by React after mount.
 *
 * It must never be removed from the DOM by an external script: removing a
 * React-owned node breaks React's view of the tree, and every later
 * client-side route change crashes with insertBefore/removeChild errors.
 */
export function Splash() {
  const [visible, setVisible] = useState(true);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(true);
    const timer = setTimeout(() => setVisible(false), 240);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      id="moodtracer-splash"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#080e1c",
        opacity: hidden ? 0 : 1,
        pointerEvents: hidden ? "none" : "auto",
        transition: "opacity 200ms ease",
      }}
    >
      <div style={{ textAlign: "center", color: "#c8dce8" }}>
        <svg viewBox="0 0 28 18" width="56" height="36" fill="none" aria-hidden="true">
          <path d="M3 13.5 C 7.5 12.6, 9 5.4, 14 6.2 S 19.5 11.6, 25 4.4" stroke="#7FC0C4" strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="3" cy="13.5" r="2" fill="#7FC0C4" />
          <circle cx="14" cy="6.2" r="2" fill="#91C8E3" />
          <circle cx="25" cy="4.4" r="2" fill="#C1E3F2" />
        </svg>
        <div style={{ marginTop: 12, fontFamily: "serif", fontSize: 22 }}>Moodtracer</div>
        <div style={{ marginTop: 4, fontSize: 12, opacity: 0.7 }}>A year in pixels</div>
      </div>
    </div>
  );
}
