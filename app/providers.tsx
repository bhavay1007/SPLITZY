"use client"
import type React from "react"
import { SessionProvider as NextAuthSessionProvider } from "next-auth/react"
import { ThemeProvider } from "@/components/theme-provider"

export function SessionProvider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <NextAuthSessionProvider>{children}</NextAuthSessionProvider>
    </ThemeProvider>
  )
}
