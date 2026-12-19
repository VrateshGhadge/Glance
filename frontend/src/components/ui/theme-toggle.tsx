import { motion, useReducedMotion } from "motion/react";
import { useId, useRef } from "react";
import { flushSync } from "react-dom";
import { Button } from "./button";

export type Theme = "light" | "dark";

const easeOut = [0.16, 1, 0.3, 1] as const;
const rayAngles = [0, 45, 90, 135, 180, 225, 270, 315];

// Adapted from Prestige UI's theme-toggle registry component.
function EclipseIcon({ moon, reduced }: { moon: boolean; reduced: boolean }) {
  const maskId = useId();
  const timing = (duration: number, delay = 0) => ({
    duration: reduced ? 0 : duration,
    delay: reduced ? 0 : delay,
    ease: easeOut,
  });

  return (
    <motion.svg viewBox="0 0 24 24" className="size-[18px]" fill="none" aria-hidden="true"
      initial={false} animate={{ rotate: moon ? 0 : 90 }} transition={timing(0.5)}>
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="white" />
        <motion.circle initial={false} animate={{ cx: moon ? 16.5 : 30, cy: moon ? 7.5 : -6 }}
          r={7.5} fill="black" transition={timing(0.5, moon ? 0.05 : 0)} />
        <motion.circle cx={12} cy={12} initial={false} animate={{ r: moon ? 0 : 3 }}
          fill="black" transition={timing(0.3)} />
      </mask>
      <motion.circle cx={12} cy={12} initial={false} animate={{ r: moon ? 8.5 : 5 }}
        fill="currentColor" mask={`url(#${maskId})`} transition={timing(0.5)} />
      {rayAngles.map((angle, index) => (
        <g key={angle} transform={`rotate(${angle} 12 12)`}>
          <motion.line x1={12} y1={2} x2={12} y2={4.25} stroke="currentColor" strokeWidth={2}
            strokeLinecap="round" style={{ originX: 0.5, originY: 1 }} initial={false}
            animate={{ opacity: moon ? 0 : 1, scale: moon ? 0.4 : 1 }}
            transition={timing(0.3, (moon ? index : rayAngles.length - index) * 0.025)} />
        </g>
      ))}
    </motion.svg>
  );
}

export function ThemeToggle({ theme, onThemeChange }: {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
}) {
  const reduced = Boolean(useReducedMotion());
  const switching = useRef(false);
  const next = theme === "dark" ? "light" : "dark";

  function toggle() {
    if (switching.current) return;
    if (reduced || !document.startViewTransition) {
      onThemeChange(next);
      return;
    }

    const root = document.documentElement;
    root.dataset.sky = next === "dark" ? "dusk" : "dawn";
    switching.current = true;
    const transition = document.startViewTransition(() => {
      flushSync(() => onThemeChange(next));
    });
    const finish = () => {
      delete root.dataset.sky;
      switching.current = false;
    };
    void transition.finished.then(finish, finish);
  }

  return (
    <Button aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}
      onClick={toggle} className="size-8 px-0 transition-transform motion-safe:active:scale-95">
      <EclipseIcon moon={next === "dark"} reduced={reduced} />
    </Button>
  );
}
