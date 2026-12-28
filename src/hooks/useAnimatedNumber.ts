import { useEffect, useRef, useState } from 'react';

/**
 * Smoothly interpolates displayed KPI numbers when values change.
 * Respects prefers-reduced-motion and renders instantly on initial mount.
 */
export function useAnimatedNumber(target: number, durationMs = 320): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    const from = prevRef.current;
    if (from === target || !Number.isFinite(target)) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Smooth cubic ease-out settling
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = from + (target - from) * eased;
      setDisplay(progress >= 1 ? target : nextValue);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
      prevRef.current = target;
    };
  }, [target, durationMs]);

  return display;
}
