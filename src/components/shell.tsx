"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { MobileNav } from "./mobile-nav";
import { OptionSelect } from "./option-select";
import { ThemeToggle } from "./theme";
import { changeLocale, useLocale, type Locale } from "./locale";

export function Brand() {
  const { t } = useLocale();
  return <Link className="brand" href="/" aria-label={t("AXION bosh sahifa")}>
    <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>AXION</span>
  </Link>;
}

export function Header() {
  const { locale, t } = useLocale();
  const path = usePathname();
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const travel = useRef(0);

  // Hide while reading downwards, come back after a deliberate scroll up.
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => {
    const delta = y - (scrollY.getPrevious() ?? y);
    setScrolled(y > 24);
    if (y <= 80) {
      travel.current = 0;
      setHidden(false);
      return;
    }
    travel.current = Math.sign(delta) === Math.sign(travel.current) ? travel.current + delta : delta;
    if (travel.current > 12) setHidden(true);
    else if (travel.current < -28) setHidden(false);
  });
  useEffect(() => setHidden(false), [path]);

  const links = <>
    <Link href="/cs2" aria-current={path === "/cs2" ? "page" : undefined}>CS2</Link>
    <Link href="/#valorant">VALORANT</Link>
    <Link href="/turnirlar" aria-current={path === "/turnirlar" ? "page" : undefined}>{t("Turnirlar")}</Link>
  </>;
  return <header className="site-header" data-hidden={hidden} data-scrolled={scrolled}>
    <div className="shell header-inner">
      <Brand />
      <nav className="desktop-nav" aria-label={t("Asosiy menyu")}>{links}</nav>
      <div className="header-actions">
        <OptionSelect compact label={t("Til")} value={locale} options={[{ value: "uz", label: "UZ" }, { value: "en", label: "EN" }]}
          onValueChange={(value) => changeLocale(value as Locale)} />
        <ThemeToggle />
        <Link className="button header-panel" href="/boshqaruv" aria-current={path === "/boshqaruv" ? "page" : undefined}>{t("Boshqaruv")}</Link>
        <MobileNav>{links}<Link href="/boshqaruv">{t("Boshqaruv")}</Link></MobileNav>
      </div>
    </div>
  </header>;
}

export function Footer() {
  const { t } = useLocale();
  return <footer className="site-footer">
    <div className="shell footer-inner">
      <Brand />
      <nav aria-label={t("Sahifa oxiri")}><Link href="/cs2">CS2</Link><Link href="/#valorant">VALORANT</Link><Link href="/turnirlar">{t("Turnirlar")}</Link><Link href="/boshqaruv">{t("Boshqaruv")}</Link><a href="https://github.com/cyberuz001/AXION">GitHub</a></nav>
    </div>
    <div className="shell footer-legal">
      <span>AXION © {new Date().getUTCFullYear()}</span>
      <span>{t("Mustaqil espor platformasi.")}</span>
    </div>
  </footer>;
}
