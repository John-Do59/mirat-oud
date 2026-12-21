"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Compass,
  FlaskConical,
  Heart,
  LogIn,
  LogOut,
  Menu,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { BrandTitle } from "./BrandTitle";
import { ThemeToggle } from "./ThemeToggle";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  matchPrefixes?: string[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Accueil", icon: Sparkles },
  {
    href: "/explorer",
    label: "Explorer",
    icon: Compass,
    matchPrefixes: ["/explorer", "/parfum"],
  },
  { href: "/predicteur", label: "Studio IA", icon: FlaskConical },
  { href: "/garde-robe", label: "Garde-Robe", icon: Heart },
];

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

export function LiquidGlassNavbar() {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const railRef = useRef<HTMLUListElement | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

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

  // Close mobile sheet on route change or Escape key
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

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
      window.location.assign("/");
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
        aria-label="Navigation principale"
        className="liquid-navbar w-full"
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

            {/* Desktop Center iOS 26 Liquid Glass Pill Rail */}
            <ul
              ref={railRef}
              onPointerMove={handleRailPointerMove}
              onPointerLeave={handleRailPointerLeave}
              className="liquid-tab-rail hidden md:flex items-center gap-1 rounded-full p-1.5 list-none m-0"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = isNavItemActive(item, pathname);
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
                      <span className="relative z-10">{item.label}</span>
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

            {/* Desktop Right Theme Toggle + Auth Glass Controls */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <ThemeToggle />
              {userEmail ? (
                <>
                  <Link
                    href="/garde-robe?tab=profile"
                    title="Mon Profil, export & suppression des données (RGPD)"
                    aria-label="Mon Profil et paramètres RGPD"
                    className="liquid-glass-btn flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:text-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80"
                  >
                    <User aria-hidden={true} className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    <span className="max-w-[144px] truncate">{userEmail}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="liquid-glass-btn flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-rose-400/45 hover:text-rose-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                    aria-label="Se déconnecter"
                  >
                    <LogOut aria-hidden={true} className="h-3.5 w-3.5 shrink-0" />
                    <span>Sortir</span>
                  </button>
                </>
              ) : (
                <Link
                  href="/connexion"
                  aria-current={pathname === "/connexion" ? "page" : undefined}
                  className="liquid-glass-cta flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80"
                >
                  <LogIn aria-hidden={true} className="h-3.5 w-3.5 shrink-0" />
                  <span>Connexion</span>
                </Link>
              )}
            </div>

            {/* Mobile Theme Toggle + Liquid Glass Menu Button */}
            <div className="md:hidden flex items-center gap-2">
              <ThemeToggle compact />
              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-expanded={mobileOpen}
                aria-controls="mobile-nav-panel"
                aria-label={mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
                className="liquid-glass-btn flex h-9 w-9 items-center justify-center rounded-full text-slate-200 hover:text-amber-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80"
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
                            <span>{item.label}</span>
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

                <div className="mt-2.5 pt-2.5 border-t border-white/[0.10] space-y-2">
                  {userEmail ? (
                    <>
                      <Link
                        href="/garde-robe?tab=profile"
                        onClick={() => setMobileOpen(false)}
                        className="liquid-glass-btn flex w-full items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-amber-100"
                      >
                        <User aria-hidden={true} className="h-4 w-4 text-amber-300 shrink-0" />
                        <span className="truncate">Mon Profil &amp; RGPD ({userEmail})</span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="liquid-glass-btn flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-medium text-rose-200 cursor-pointer"
                      >
                        <LogOut aria-hidden={true} className="h-4 w-4 shrink-0" />
                        <span>Déconnexion</span>
                      </button>
                    </>
                  ) : (
                    <Link
                      href="/connexion"
                      onClick={() => setMobileOpen(false)}
                      className="liquid-glass-cta flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-semibold"
                    >
                      <LogIn aria-hidden={true} className="h-4 w-4" />
                      <span>Connexion / Inscription</span>
                    </Link>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </nav>
    </header>
  );
}
