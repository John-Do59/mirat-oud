"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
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
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Accueil", icon: Sparkles },
  { href: "/explorer", label: "Explorer", icon: Compass },
  { href: "/predicteur", label: "Studio IA", icon: FlaskConical },
  { href: "/garde-robe", label: "Garde-Robe", icon: Heart },
];

export function LiquidGlassNavbar() {
  const pathname = usePathname();
  const router = useRouter();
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

  async function handleSignOut() {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserEmail(null);
    setMobileOpen(false);
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 w-full">
      <nav
        aria-label="Navigation principale"
        className="liquid-navbar w-full"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between gap-4">
          {/* Bilingual Brand Identity */}
          <Link
            href="/"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 rounded-full pr-1"
          >
            <BrandTitle size="nav" />
          </Link>

          {/* Desktop Center Glass Nav Pills */}
          <div className="hidden md:flex items-center gap-1 rounded-full border border-white/[0.09] bg-white/[0.03] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-medium tracking-wide transition-colors ${
                    isActive ? "text-amber-100" : "text-slate-300/90 hover:text-white"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="liquid-glass-nav-pill"
                      transition={{ type: "spring", stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full border border-amber-300/35 bg-gradient-to-b from-amber-300/22 via-amber-500/12 to-amber-700/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_4px_14px_-4px_rgba(245,158,11,0.45)]"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Desktop Right Theme Toggle + Auth Area */}
          <div className="hidden md:flex items-center gap-2">
            <ThemeToggle />
            {userEmail ? (
              <>
                <Link
                  href="/garde-robe"
                  className="flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-300/40 hover:text-amber-100 transition-colors"
                >
                  <User className="h-3.5 w-3.5 text-amber-300" />
                  <span className="max-w-[140px] truncate">{userEmail}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex items-center gap-1.5 rounded-full border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-rose-400/40 hover:text-rose-200 transition-colors cursor-pointer"
                  aria-label="Se déconnecter"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sortir</span>
                </button>
              </>
            ) : (
              <Link
                href="/connexion"
                className="flex items-center gap-1.5 rounded-full border border-amber-300/38 bg-gradient-to-b from-amber-300/22 to-amber-600/14 px-4 py-1.5 text-xs font-semibold text-amber-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_18px_-6px_rgba(245,158,11,0.4)] hover:from-amber-300/32 hover:to-amber-600/22 transition-all"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Connexion</span>
              </Link>
            )}
          </div>

          {/* Mobile Theme Toggle + Menu Button */}
          <div className="md:hidden flex items-center gap-2">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label="Ouvrir le menu"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.15] bg-white/[0.06] text-slate-200 hover:text-amber-200 cursor-pointer"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Glass Dropdown */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden overflow-hidden border-t border-white/[0.1] mt-3 pt-3"
            >
              <div className="flex flex-col gap-1.5">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium ${
                        isActive
                          ? "border border-amber-300/30 bg-amber-400/15 text-amber-100"
                          : "text-slate-300 hover:bg-white/[0.06]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
                <div className="mt-2 pt-2 border-t border-white/[0.1]">
                  {userEmail ? (
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.05] py-2 text-sm text-rose-200 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Déconnexion ({userEmail})</span>
                    </button>
                  ) : (
                    <Link
                      href="/connexion"
                      onClick={() => setMobileOpen(false)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-amber-400/20 py-2 text-sm font-medium text-amber-100"
                    >
                      <LogIn className="h-4 w-4" />
                      <span>Connexion / Inscription</span>
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        </div>
      </nav>
    </header>
  );
}
