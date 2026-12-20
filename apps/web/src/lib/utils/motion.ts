/** Exact cubic-bezier easing for Svelte transitions, so JS-driven motion matches the CSS --ease token. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const bx = (u: number) => 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3;
  const by = (u: number) => 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3;
  return (t: number) => {
    if (t <= 0 || t >= 1) return t;
    let lo = 0, hi = 1, u = t;
    for (let i = 0; i < 30; i++) { u = (lo + hi) / 2; bx(u) < t ? (lo = u) : (hi = u); }
    return by(u);
  };
}
/** cubic-bezier(0.2, 0, 0, 1): the one Amana easing. */
export const ease = cubicBezier(0.2, 0, 0, 1);
export const DURATION = { fast: 150, base: 250 } as const;
