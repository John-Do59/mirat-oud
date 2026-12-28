"use client";

import React, { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  Compass,
  Crown,
  FlaskConical,
  Heart,
  LogIn,
  LogOut,
  Menu,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { OLFACTORY_FAMILY_LIST, getFamilyLabel } from "@/lib/olfactory";
import { getFamilySlug } from "@/lib/seo";
import { DEFAULT_DROPDOWN_HOUSES, type DropdownHouseItem } from "@/lib/showcaseSignatures";
import { BrandTitle } from "./BrandTitle";
import { ThemeToggle } from "./ThemeToggle";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { ScrollProgressBar } from "@/components/motion/ScrollProgressBar";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

interface NavItem {
  href: string;
  labelKey: "home" | "explorer" | "studio" | "wardrobe";
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  matchPrefixes?: string[];
  hasDropdown?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", labelKey: "home", icon: Sparkles },
  {
    href: "/explorer",
    labelKey: "explorer",
    icon: Compass,
    matchPrefixes: ["/explorer", "/parfum", "/maisons", "/familles"],
    hasDropdown: true,
  },
  { href: "/predicteur", labelKey: "studio", icon: FlaskConical },
  { href: "/garde-robe", labelKey: "wardrobe", icon: Heart },
];

interface LiquidGlassNavbarProps {
  topHouses?: DropdownHouseItem[];
}

function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (item.href === "/") {
    return pathname === "/";
  }
  if (item.matchPrefixes) {
    return item.matchPrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function LiquidGlassNavbar({ topHouses }: LiquidGlassNavbarProps = {}) {
  const dropdownHouses = topHouses && topHouses.length > 0 ? topHouses : DEFAULT_DROPDOWN_HOUSES;
  const pathname = usePathname();
  const locale = useLocale() as AppLocale;
  const isEn = locale === "en";
  const t = useTranslations("nav");
  const prefersReducedMotion = useReducedMotion();
  const railRef = useRef<HTMLUListElement | null>(null);
  const dropdownContainerRef = useRef<HTMLLIElement | null>(null);
  const hoverTimeoutRef = useRef<number | null>(null);
  const openedViaHoverAtRef = useRef<number>(0);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Subtle sticky navbar shadow elevation on scroll (zero layout shift)
  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 24;
      setIsScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileOpen(false);
    setDiscoverOpen(false);
  }, [pathname]);

  // Close mobile sheet or desktop dropdown on Escape / outside click
  useEffect(() => {
    if (!mobileOpen && !discoverOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
        setDiscoverOpen(false);
      }
    }

    function handlePointerDown(event: MouseEvent) {
      if (
        discoverOpen &&
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target as Node)
      ) {
        setDiscoverOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [mobileOpen, discoverOpen]);

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        window.clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  function openDiscoverWithDelay() {
    if (hoverTimeoutRef.current) window.clearTimeout(hoverTimeoutRef.current);
    setDiscoverOpen((prev) => {
      if (!prev) {
        openedViaHoverAtRef.current = Date.now();
      }
      return true;
    });
  }

  function handleToggleDiscover() {
    if (hoverTimeoutRef.current) window.clearTimeout(hoverTimeoutRef.current);
    if (discoverOpen && Date.now() - openedViaHoverAtRef.current < 450) {
      openedViaHoverAtRef.current = 0;
      return;
    }
    openedViaHoverAtRef.current = 0;
    setDiscoverOpen((prev) => !prev);
  }

  function closeDiscoverWithDelay() {
    if (hoverTimeoutRef.current) window.clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = window.setTimeout(() => {
      setDiscoverOpen(false);
    }, 140);
  }

  function handleRailPointerMove(event: React.PointerEvent<HTMLUListElement>) {
    const el = railRef.current;
    if (!el || event.pointerType === "touch") return;
    const rect = el.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty("--rail-mx", `${x.toFixed(1)}%`);
    el.style.setProperty("--rail-my", `${y.toFixed(1)}%`);
    el.style.setProperty("--rail-sheen", "0.14");
  }

  function handleRailPointerLeave() {
    const el = railRef.current;
    if (!el) return;
    el.style.setProperty("--rail-sheen", "0");
  }

  async function handleSignOut() {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserEmail(null);
    setMobileOpen(false);
    // Cleanly leave protected pages (/predicteur, /garde-robe) after sign-out
    if (pathname.startsWith("/garde-robe") || pathname.startsWith("/predicteur")) {
      window.location.assign(locale === "en" ? "/en" : "/");
    } else {
      window.location.reload();
    }
  }

  const pillTransition = prefersReducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.78 };

  return (
    <header className="sticky top-0 z-50 w-full">
      <nav
        aria-label={t("ariaLabel")}
        className={`liquid-navbar relative w-full ${isScrolled ? "is-scrolled" : ""}`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3">
          <div className="flex items-center justify-between gap-3 sm:gap-4">
            {/* Bilingual Brand Identity */}
            <Link
              href="/"
              className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent rounded-full pr-1"
            >
              <BrandTitle size="nav" />
            </Link>

            {/* Desktop Center iOS 26 Liquid Glass Pill Rail + Accessible Mega-Dropdown */}
            <ul
              ref={railRef}
              onPointerMove={handleRailPointerMove}
              onPointerLeave={handleRailPointerLeave}
              className="liquid-tab-rail hidden md:flex items-center gap-1 rounded-full p-1.5 list-none m-0"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = isNavItemActive(item, pathname);

                if (item.hasDropdown) {
                  return (
                    <li
                      key={item.href}
                      ref={dropdownContainerRef}
                      onMouseEnter={openDiscoverWithDelay}
                      onMouseLeave={closeDiscoverWithDelay}
                      className="relative"
                    >
                      <div className="relative flex items-center">
                        {isActive && (
                          <motion.span
                            layoutId="ios26-liquid-glass-pill"
                            transition={pillTransition}
                            aria-hidden="true"
                            className="liquid-tab-pill absolute inset-0 rounded-full"
                          />
                        )}
                        <Link
                          href={item.href}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => setDiscoverOpen(false)}
                          className="liquid-tab-item relative z-10 flex items-center gap-2 rounded-l-full pl-4 pr-1.5 py-1.5 text-sm font-medium tracking-[0.012em] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80"
                        >
                          <Icon
                            aria-hidden={true}
                            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                              isActive ? "text-amber-300 scale-105" : "opacity-80"
                            }`}
                          />
                          <span>{t(item.labelKey)}</span>
                        </Link>
                        <button
                          type="button"
                          onClick={handleToggleDiscover}
                          aria-expanded={discoverOpen}
                          aria-haspopup="true"
                          aria-controls="nav-discover-dropdown"
                          aria-label={t("discoverAria")}
                          className="liquid-tab-item relative z-10 flex items-center justify-center rounded-r-full pl-1 pr-2.5 py-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80"
                        >
                          <ChevronDown
                            aria-hidden={true}
                            className={`h-3.5 w-3.5 transition-transform duration-200 ${
                              discoverOpen ? "rotate-180 text-amber-300" : "opacity-75"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Accessible Liquid Glass Mega-Dropdown Panel */}
                      <AnimatePresence>
                        {discoverOpen && (
                          <motion.div
                            id="nav-discover-dropdown"
                            initial={
                              prefersReducedMotion
                                ? { opacity: 1 }
                                : { opacity: 0, y: 8, scale: 0.97 }
                            }
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={
                              prefersReducedMotion
                                ? { opacity: 0 }
                                : { opacity: 0, y: 6, scale: 0.98 }
                            }
                            transition={{
                              duration: prefersReducedMotion ? 0 : 0.2,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            style={{ transformOrigin: "top center" }}
                            className="liquid-dropdown-panel absolute left-1/2 top-full mt-3.5 w-[540px] -translate-x-1/2 rounded-3xl p-4 z-50"
                          >
                            <div className="grid grid-cols-12 gap-4">
                              {/* Column 1: 5 Olfactory Families */}
                              <div className="col-span-6 space-y-1">
                                <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
                                  {t("dropdownFamilies")}
                                </p>
                                {OLFACTORY_FAMILY_LIST.map((fam) => (
                                  <Link
                                    key={fam.id}
                                    href={`/familles/${getFamilySlug(fam.id)}`}
                                    onClick={() => setDiscoverOpen(false)}
                                    className="group flex items-center justify-between gap-2.5 rounded-2xl px-2.5 py-2 transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
                                  >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={fam.iconAsset}
                                        alt=""
                                        aria-hidden="true"
                                        width={22}
                                        height={22}
                                        className="h-5 w-5 shrink-0 object-contain transition-transform duration-200 group-hover:scale-110"
                                      />
                                      <span className="truncate text-xs font-medium text-slate-100 group-hover:text-amber-200">
                                        {getFamilyLabel(fam, locale)}
                                      </span>
                                    </span>
                                    <span
                                      lang="ar"
                                      dir="rtl"
                                      className="font-arabic text-arabic-gold shrink-0 text-xs opacity-80"
                                    >
                                      {fam.arabicAccent}
                                    </span>
                                  </Link>
                                ))}
                              </div>

                              {/* Column 2: 6 Flagship Oriental Houses */}
                              <div className="col-span-6 flex flex-col justify-between border-l border-white/[0.09] pl-4">
                                <div className="space-y-1">
                                  <p className="inline-flex items-center gap-1.5 px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300/90">
                                    <Crown aria-hidden={true} className="h-3 w-3" />
                                    {t("dropdownHouses")}
                                  </p>
                                  <div className="grid grid-cols-1 gap-0.5">
                                    {dropdownHouses.map((house) => (
                                      <Link
                                        key={house.slug}
                                        href={`/maisons/${house.slug}`}
                                        onClick={() => setDiscoverOpen(false)}
                                        className="group flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/75"
                                      >
                                        <span className="font-medium text-slate-200 group-hover:text-amber-200 truncate">
                                          {house.name}
                                        </span>
                                        <span className="tabular-nums text-[10px] text-slate-400">
                                          {house.refs} {isEn ? "refs" : "réf."}
                                        </span>
                                      </Link>
                                    ))}
                                  </div>
                                </div>

                                <Link
                                  href="/explorer"
                                  onClick={() => setDiscoverOpen(false)}
                                  className="luxury-btn-feedback mt-3 flex items-center justify-between rounded-2xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-[11px] font-semibold text-amber-200 hover:border-amber-300/55 hover:bg-amber-400/18"
                                >
                                  <span>{t("dropdownAllCatalog")}</span>
                                  <ArrowRight aria-hidden={true} className="h-3.5 w-3.5 shrink-0" />
                                </Link>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </li>
                  );
                }

                return (
                  <li key={item.href} className="relative">
                    <Link
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className="liquid-tab-item relative flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium tracking-[0.012em] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80"
                    >
                      {isActive && (
                        <motion.span
                          layoutId="ios26-liquid-glass-pill"
                          transition={pillTransition}
                          aria-hidden="true"
                          className="liquid-tab-pill absolute inset-0 rounded-full"
                        />
                      )}
                      <Icon
                        aria-hidden={true}
                        className={`relative z-10 h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                          isActive ? "text-amber-300 scale-105" : "opacity-80"
                        }`}
                      />
                      <span className="relative z-10">{t(item.labelKey)}</span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="relative z-10 h-1 w-1 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(245,190,66,0.9)]"
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Desktop Right Language Switcher + Theme Toggle + Auth Glass Controls */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <LocaleSwitcher />
              <ThemeToggle />
              {userEmail ? (
                <>
                  <Link
                    href="/garde-robe"
                    className="liquid-glass-btn luxury-btn-feedback flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:text-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80"
                  >
                    <User aria-hidden={true} className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    <span className="max-w-[144px] truncate">{userEmail}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="liquid-glass-btn luxury-btn-feedback flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-rose-400/45 hover:text-rose-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                    aria-label={t("logoutAria")}
                  >
                    <LogOut aria-hidden={true} className="h-3.5 w-3.5 shrink-0" />
                    <span>{t("logout")}</span>
                  </button>
                </>
              ) : (
                <Link
                  href="/connexion"
                  aria-current={pathname === "/connexion" ? "page" : undefined}
                  className="liquid-glass-cta luxury-btn-feedback flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80"
                >
                  <LogIn aria-hidden={true} className="h-3.5 w-3.5 shrink-0" />
                  <span>{t("login")}</span>
                </Link>
              )}
            </div>

            {/* Mobile Language Switcher + Theme Toggle + Liquid Glass Menu Button */}
            <div className="md:hidden flex items-center gap-1.5">
              <LocaleSwitcher compact />
              <ThemeToggle compact />
              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-expanded={mobileOpen}
                aria-controls="mobile-nav-panel"
                aria-label={mobileOpen ? t("closeMenu") : t("openMenu")}
                className="liquid-glass-btn flex h-9 w-9 items-center justify-center rounded-full text-slate-200 hover:text-amber-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80 active:scale-95 transition-transform"
              >
                {mobileOpen ? (
                  <X aria-hidden={true} className="h-4 w-4" />
                ) : (
                  <Menu aria-hidden={true} className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile iOS 26 Liquid Glass Sheet */}
          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                id="mobile-nav-panel"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="liquid-mobile-sheet md:hidden mt-3 rounded-3xl p-2.5"
              >
                <ul className="flex flex-col gap-1 list-none m-0 p-0">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = isNavItemActive(item, pathname);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={`relative flex items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80 ${
                            isActive
                              ? "liquid-tab-pill text-amber-100"
                              : "text-slate-300 hover:bg-white/[0.06]"
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon
                              aria-hidden={true}
                              className={`h-4 w-4 ${isActive ? "text-amber-300" : "opacity-80"}`}
                            />
                            <span>{t(item.labelKey)}</span>
                          </span>
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(245,190,66,0.9)]"
                            />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {/* Quick Mobile Family Shortcuts */}
                <div className="mt-2.5 pt-2.5 border-t border-white/[0.10] px-1">
                  <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300/85">
                    {t("dropdownFamilies")}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {OLFACTORY_FAMILY_LIST.map((fam) => (
                      <Link
                        key={fam.id}
                        href={`/familles/${getFamilySlug(fam.id)}`}
                        onClick={() => setMobileOpen(false)}
                        className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-300/40 hover:text-amber-100"
                      >
                        {getFamilyLabel(fam, locale)}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5 pt-2.5 border-t border-white/[0.10]">
                  {userEmail ? (
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="liquid-glass-btn flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-medium text-rose-200 cursor-pointer"
                    >
                      <LogOut aria-hidden={true} className="h-4 w-4" />
                      <span>
                        {t("logoutFull")} ({userEmail})
                      </span>
                    </button>
                  ) : (
                    <Link
                      href="/connexion"
                      onClick={() => setMobileOpen(false)}
                      className="liquid-glass-cta flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-semibold"
                    >
                      <LogIn aria-hidden={true} className="h-4 w-4" />
                      <span>{t("loginFull")}</span>
                    </Link>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Native CSS Scroll-Driven Golden Reading Progress Hairline */}
        <ScrollProgressBar />
      </nav>
    </header>
  );
}
