"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

// "Settings" above a section on phones, to get back to the list
export function BackLink({ children }: { children: ReactNode }) {
  if (usePathname() === "/settings") return null;
  return <p className="pb-4 text-base text-ink2 sm:hidden">{children}</p>;
}
