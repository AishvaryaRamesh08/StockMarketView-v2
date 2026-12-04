import { useRef } from 'react';

export const SIDE_DEFAULT = 320;
export const SIDE_MIN = 280;
export const SIDE_MAX = 640;

/**
 * The grip on the left edge of the side panel (Details / Trade / Ask AI with the watchlist).
 * Drag it, or use the arrow keys when it has focus, to make the panel wider or narrower;
 * double-click or Home goes back to the default width. The width is kept between visits.
 */
export function SideResizer({ width, onChange }: { width: number | null; onChange: (w: number | null) => void }) {
  const drag = useRef<{ x: number; w: number } | null>(null);
  const current = width ?? SIDE_DEFAULT;
  // Never take more than half the window, so the chart always keeps most of it.
  const clamp = (w: number) => Math.round(Math.min(SIDE_MAX, window.innerWidth * 0.5, Math.max(SIDE_MIN, w)));
  const body = () => document.querySelector<HTMLElement>('.body');

  return (
    <div
      className="side-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize side panel"
      aria-valuemin={SIDE_MIN}
      aria-valuemax={SIDE_MAX}
      aria-valuenow={current}
      tabIndex={0}
      title="Drag to make the panel wider or narrower · double-click to reset"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, w: current };
        document.documentElement.classList.add('resizing-side');
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        // Live while dragging (the panel's left edge follows the pointer); saved on release.
        body()?.style.setProperty('--side-w', `${clamp(drag.current.w + drag.current.x - e.clientX)}px`);
      }}
      onPointerUp={(e) => {
        if (!drag.current) return;
        const w = clamp(drag.current.w + drag.current.x - e.clientX);
        const moved = Math.abs(e.clientX - drag.current.x) > 2;
        drag.current = null;
        document.documentElement.classList.remove('resizing-side');
        if (moved) onChange(w);
      }}
      onPointerCancel={() => {
        drag.current = null;
        document.documentElement.classList.remove('resizing-side');
        body()?.style.setProperty('--side-w', `${current}px`);
      }}
      onDoubleClick={() => onChange(null)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 60 : 20;
        if (e.key === 'ArrowLeft') onChange(clamp(current + step));
        else if (e.key === 'ArrowRight') onChange(clamp(current - step));
        else if (e.key === 'Home') onChange(null);
        else return;
        e.preventDefault();
      }}
    >
      <span className="side-resizer-bar" aria-hidden />
    </div>
  );
}
