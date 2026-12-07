import { flushSync } from "react-dom";

type Reveal = { x: number; y: number };

/**
 * Run a state change inside a View Transition so the page morphs between states.
 * A `reveal` point grows the new state out of that point as a circle; otherwise the states cross-fade.
 * Browsers without the API, and visitors who prefer less motion, get the change at once.
 */
export function transitionState(kind: "theme" | "locale", update: () => void, reveal?: Reveal) {
  const root = document.documentElement;
  if (typeof document.startViewTransition !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  root.dataset.transition = kind;
  const transition = document.startViewTransition(() => flushSync(update));
  if (reveal) {
    const radius = Math.hypot(Math.max(reveal.x, innerWidth - reveal.x), Math.max(reveal.y, innerHeight - reveal.y));
    void transition.ready.then(() => root.animate(
      { clipPath: [`circle(0px at ${reveal.x}px ${reveal.y}px)`, `circle(${radius}px at ${reveal.x}px ${reveal.y}px)`] },
      { duration: 620, easing: "cubic-bezier(.65,.05,.25,1)", pseudoElement: "::view-transition-new(root)" },
    )).catch(() => undefined);
  }
  void transition.finished.finally(() => { delete root.dataset.transition; });
}
