"use client";

import type { ReactNode } from "react";

interface TopAppBarProps {
  title: string;
  subtitle?: string;
  rightAction?: ReactNode;
}

export function TopAppBar({ title, subtitle, rightAction }: TopAppBarProps) {
  return (
    <header className="sticky top-0 z-20 bg-canvas/90 backdrop-blur-md border-b border-subtle">
      <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="min-w-0">
          {subtitle && (
            <p className="font-mono text-xs uppercase tracking-wider text-text-muted truncate">
              {subtitle}
            </p>
          )}
          <h1 className="font-display font-extrabold text-xl text-text-primary truncate">
            {title}
          </h1>
        </div>
        {rightAction && <div className="shrink-0">{rightAction}</div>}
      </div>
    </header>
  );
}
