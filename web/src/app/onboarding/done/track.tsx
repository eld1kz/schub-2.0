"use client";

import { useEffect, type ReactNode } from "react";
import { trackOnboarding } from "@/app/actions";

// "You're in" counts as reached when it opens, and finished at the first button or link used on it
export function TrackPayoff({ children }: { children: ReactNode }) {
  useEffect(() => {
    trackOnboarding(4, false);
  }, []);
  return (
    <div
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest("a, button")) trackOnboarding(4, true);
      }}
    >
      {children}
    </div>
  );
}
