import { useRef } from 'react';

interface HoldCoords {
  x: number;
  y: number;
}

/**
 * Fires `onHold` when a card/row is pressed and held (~420ms) without scrolling,
 * and falls back to normal click activation when released quickly.
 */
export function useHoldPress(delayMs = 420) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startRef = useRef<HoldCoords | null>(null);
  const heldRef = useRef(false);

  function cancel() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startRef.current = null;
  }

  return {
    getHandlers(onActivate: () => void) {
      return {
        onPointerDown(e: React.PointerEvent<HTMLElement>) {
          heldRef.current = false;
          startRef.current = { x: e.clientX, y: e.clientY };
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => {
            heldRef.current = true;
            timerRef.current = null;
            onActivate();
          }, delayMs);
        },
        onPointerMove(e: React.PointerEvent<HTMLElement>) {
          if (!startRef.current) return;
          const dx = Math.abs(e.clientX - startRef.current.x);
          const dy = Math.abs(e.clientY - startRef.current.y);
          if (dx > 8 || dy > 8) cancel();
        },
        onPointerUp() {
          cancel();
        },
        onPointerLeave() {
          cancel();
        },
        onPointerCancel() {
          cancel();
        },
        onClick() {
          if (heldRef.current) {
            heldRef.current = false;
            return;
          }
          onActivate();
        },
        onContextMenu(e: React.MouseEvent<HTMLElement>) {
          e.preventDefault();
        }
      };
    }
  };
}
