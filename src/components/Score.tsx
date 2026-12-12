import { useEffect, useRef, useState } from 'react';

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * The animated score lives in its own component so the count-up does not
 * re-render the board. Screen readers get the final value, not every frame.
 */
export function Score({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const shown = useRef(value);

  useEffect(() => {
    const from = shown.current;
    if (from === value) return;
    if (reducedMotion() || value < from) {
      shown.current = value;
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const duration = 380;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      const next = Math.round(from + (value - from) * eased);
      shown.current = next;
      setDisplay(next);
      if (k < 1) raf = requestAnimationFrame(step);
      else {
        shown.current = value;
        setDisplay(value);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <>
      <span className="sr-only">Score {value.toLocaleString()}. </span>
      <div className="score" aria-hidden="true">
        {display.toLocaleString()}
      </div>
    </>
  );
}
