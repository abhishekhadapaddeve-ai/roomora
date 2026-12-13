// Motion helpers — everything degrades gracefully for reduced-motion / touch users.

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function canHoverTilt() {
  if (typeof window === 'undefined') return false;
  return (
    !prefersReducedMotion() &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
}
