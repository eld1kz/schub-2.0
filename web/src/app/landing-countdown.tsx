"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

// The sample deadline in the Build scene, counting down. With reduced motion it stays as it is.
const START = 2 * 86_400 + 14 * 3600 + 6 * 60 + 40;

const two = (n: number) => String(n).padStart(2, "0");
const clock = (s: number) => `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;

export function LandingCountdown() {
  const t = useTranslations("landing");
  const [left, setLeft] = useState(START);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  return <>{t("countdown", { days: Math.floor(left / 86_400), clock: clock(left) })}</>;
}
