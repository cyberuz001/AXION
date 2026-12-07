"use client";

import { type ReactNode, useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MotionConfig, motion, useScroll, useSpring } from "motion/react";

gsap.registerPlugin(ScrollTrigger);

let instance: Lenis | null = null;
let locks = 0;

/** Pause smooth scrolling while something modal owns the page, such as a dialog. */
export function lockScroll() {
  locks += 1;
  instance?.stop();
  return () => {
    locks = Math.max(0, locks - 1);
    if (!locks) instance?.start();
  };
}

/** Scroll to an element or position with the shared smooth scroller, or natively when it is off. */
export function scrollToTarget(target: HTMLElement | number, offset = 0) {
  if (instance) {
    instance.scrollTo(target, { offset, duration: 1.4, easing: (t) => 1 - Math.pow(1 - t, 4) });
    return;
  }
  const top = typeof target === "number" ? target : target.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top });
}

// Elements that scroll on their own or belong to a popup keep native wheel handling.
const nativeScroll = (node: HTMLElement) => document.body.hasAttribute("data-scroll-locked") ||
  node.matches?.("dialog, .option-popup, .gallery-rail, .bracket-scroll, .team-roster, [data-lenis-prevent]");

export function SmoothScroll({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarse = window.matchMedia("(hover: none) and (pointer: coarse)");
    let tick: ((time: number) => void) | null = null;

    const mount = () => {
      if (instance || reduce.matches || coarse.matches) return;
      const lenis = new Lenis({
        lerp: 0.085,
        wheelMultiplier: 0.95,
        smoothWheel: true,
        stopInertiaOnNavigate: true,
        prevent: nativeScroll,
      });
      lenis.on("scroll", ScrollTrigger.update);
      tick = (time) => lenis.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      if (locks) lenis.stop();
      instance = lenis;
      document.documentElement.classList.add("smooth-scroll");
    };

    const unmount = () => {
      if (tick) gsap.ticker.remove(tick);
      tick = null;
      instance?.destroy();
      instance = null;
      document.documentElement.classList.remove("smooth-scroll");
    };

    const sync = () => (reduce.matches || coarse.matches ? unmount() : mount());

    // Glide to in-page anchors such as /#valorant instead of jumping there.
    const glide = (event: MouseEvent) => {
      if (!instance || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href*='#']") : null;
      if (!link || link.target === "_blank" || link.classList.contains("skip-link")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target) return;
      event.preventDefault();
      history.replaceState(history.state, "", url.hash);
      scrollToTarget(target);
    };

    sync();
    reduce.addEventListener("change", sync);
    coarse.addEventListener("change", sync);
    window.addEventListener("click", glide, true);
    return () => {
      reduce.removeEventListener("change", sync);
      coarse.removeEventListener("change", sync);
      window.removeEventListener("click", glide, true);
      unmount();
    };
  }, []);

  useEffect(() => {
    // The router has already placed the new page, at the top or at its #anchor; follow it from there.
    instance?.reset();
    instance?.resize();
  }, [pathname]);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 34, restDelta: 0.0005 });
  return <motion.div className="scroll-progress" aria-hidden="true" style={{ scaleX }} />;
}
