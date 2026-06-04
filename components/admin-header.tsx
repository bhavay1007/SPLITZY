"use client"
import { Button } from "@/components/ui/button"
import { LogOut, Shield, Moon, Sun } from "lucide-react"
import { useSession, signOut } from "next-auth/react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { useState, useEffect } from "react"

export function AdminHeader() {
  const { data: session } = useSession()
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  const handleSignOut = () => {
    signOut({ callbackUrl: "/" })
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-gradient-to-r from-red-50 to-orange-50 dark:from-gray-900 dark:to-red-950/20 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-red-500 to-orange-500 rounded-xl shadow-lg">
            <Shield className="h-6 w-6 text-white" />
          </div>
          <div>
            <Link href="/admin/dashboard" className="text-xl font-bold font-serif tracking-tight">
              Admin Panel
            </Link>
            <p className="text-xs text-muted-foreground">Splitzy Management</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Theme Toggle Button */}
          {mounted && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="hover-lift transition-smooth"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
          )}
          
          {session && (
            <>
              <div className="hidden md:flex flex-col items-end">
                <span className="text-sm font-medium">{session.user?.name || "Admin"}</span>
                <span className="text-xs text-muted-foreground">{session.user?.email}</span>
              </div>
              <Button variant="ghost" size="sm" onClick={handleSignOut} className="hover-lift transition-smooth">
                <LogOut className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">Sign Out</span>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

