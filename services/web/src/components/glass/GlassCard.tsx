"use client";

import React, { useRef } from "react";

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  interactiveSheen?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const PADDING_CLASSES = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

export function GlassCard({
  children,
  className = "",
  hoverable = false,
  interactiveSheen = true,
  padding = "md",
  onMouseMove,
  onMouseLeave,
  ...rest
}: GlassCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (interactiveSheen && cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      cardRef.current.style.setProperty("--mx", `${x}px`);
      cardRef.current.style.setProperty("--my", `${y}px`);
      cardRef.current.style.setProperty("--sheen", "0.055");
    }
    onMouseMove?.(e);
  }

  function handleMouseLeave(e: React.MouseEvent<HTMLDivElement>) {
    if (interactiveSheen && cardRef.current) {
      cardRef.current.style.setProperty("--sheen", "0");
    }
    onMouseLeave?.(e);
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`glass-panel rounded-3xl ${PADDING_CLASSES[padding]} ${
        hoverable ? "glass-panel-hover" : ""
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
