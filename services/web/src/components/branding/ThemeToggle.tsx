"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type ThemeMode = "dark" | "light";

const STORAGE_KEY = "mirat-theme";

function applyTheme(next: ThemeMode) {
  const root = document.documentElement;
  root.dataset.theme = next;
  root.classList.toggle("dark", next === "dark");
  root.classList.toggle("light", next === "light");
  root.style.colorScheme = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage restriction in private browsing
  }
}

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const current =
      document.documentElement.dataset.theme === "light" ? "light" : "dark";
    setTheme(current);
    setMounted(true);
  }, []);

  function toggleTheme() {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
  }

  const isLight = mounted && theme === "light";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={
        isLight
          ? "Passer en mode sombre Obsidienne"
          : "Passer en mode clair Ivoire"
      }
      title={
        isLight
          ? "Mode sombre — Obsidienne & Or"
          : "Mode clair — Ivoire & Albâtre"
      }
      className={`theme-toggle-btn inline-flex items-center justify-center gap-1.5 rounded-full border transition-all cursor-pointer ${
        compact ? "h-9 w-9" : "px-3 py-1.5 text-xs font-medium"
      }`}
    >
      {isLight ? (
        <>
          <Moon className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span className="hidden lg:inline">Obsidienne</span>}
        </>
      ) : (
        <>
          <Sun className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span className="hidden lg:inline">Ivoire</span>}
        </>
      )}
    </button>
  );
}
