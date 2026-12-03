"use client"

import type { ReactNode } from "react"
import { DirectionProvider } from "@radix-ui/react-direction"

// Radix menus, tabs, selects and sliders don't read `dir` from the page.
export function Providers({ dir, children }: { dir: "ltr" | "rtl"; children: ReactNode }) {
  return <DirectionProvider dir={dir}>{children}</DirectionProvider>
}
