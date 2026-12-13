import { useRef } from 'react';
import { canHoverTilt } from '../lib/motion';

/**
 * Pointer-driven 3D tilt wrapper.
 * - Only activates on fine-pointer hover devices without reduced motion.
 * - Writes CSS vars --rx/--ry/--mx/--my consumed by `.tilt` in theme.css.
 * - rAF-throttled; resets smoothly on leave. Children keep full accessibility
 *   (buttons/links remain focusable; tilt is purely visual transform).
 */
export default function Tilt({ children, className = '', maxTilt = 6, lift = 6, style }) {
  const ref = useRef(null);
  const rafRef = useRef(null);

  const handleMove = (e) => {
    if (!canHoverTilt() || !ref.current) return;
    const el = ref.current;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.setProperty('--ry', `${((px - 0.5) * 2 * maxTilt).toFixed(2)}deg`);
      el.style.setProperty('--rx', `${((0.5 - py) * 2 * maxTilt).toFixed(2)}deg`);
      el.style.setProperty('--ty', `${-lift}px`);
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      el.classList.add('is-tilting');
    });
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--ty', '0px');
    el.classList.remove('is-tilting');
  };

  return (
    <div
      ref={ref}
      className={`tilt ${className}`}
      style={style}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {children}
    </div>
  );
}
