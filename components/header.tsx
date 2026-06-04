"use client"
import { Button } from "@/components/ui/button"
import { Users, Menu, LogOut, X, Shield, User, Moon, Sun } from "lucide-react"
import { useSession, signOut } from "next-auth/react"
import Link from "next/link"
import { useState, useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function Header() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const { theme, setTheme } = useTheme()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [userImage, setUserImage] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  // Fetch user image from database (not from session to avoid cookie size issues)
  useEffect(() => {
    if (session?.user) {
      const fetchUserImage = () => {
        fetch('/api/profile')
          .then(res => res.json())
          .then(data => {
            if (data.user?.image) {
              setUserImage(data.user.image)
            }
          })
          .catch(() => {
            // Silently fail - will fallback to session image or initials
          })
      }
      
      fetchUserImage()
      
      // Also listen for storage events to update avatar when profile changes
      const handleStorageChange = () => {
        fetchUserImage()
      }
      
      window.addEventListener('profile-updated', handleStorageChange)
      
      return () => {
        window.removeEventListener('profile-updated', handleStorageChange)
      }
    }
  }, [session])

  const handleSignIn = () => {
    router.push("/auth/signin")
  }

  const handleSignOut = () => {
    signOut({ callbackUrl: "/" })
  }

  const handleJoinNow = () => {
    router.push("/auth/signup")
  }

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen)
  }

  // Handle navigation to sections on home page
  const handleSectionClick = (sectionId: string, e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    
    // If we're not on the home page, navigate to home first, then scroll
    if (pathname !== "/") {
      router.push(`/#${sectionId}`)
    } else {
      // If already on home page, just scroll to section
      const element = document.getElementById(sectionId)
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" })
      }
    }
  }

  // Handle scroll after navigation (when coming from another page)
  useEffect(() => {
    if (pathname === "/" && typeof window !== "undefined") {
      const hash = window.location.hash.substring(1)
      if (hash) {
        setTimeout(() => {
          const element = document.getElementById(hash)
          if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "start" })
          }
        }, 100)
      }
    }
  }, [pathname])

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 glass">
      <div className="container flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-2 group">
          <div className="p-2 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
            <Users className="h-6 w-6 text-white" />
          </div>
          <Link href="/" className="text-xl font-bold font-serif hover:text-primary transition-colors text-gradient-primary">
            Splitzy
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-6">
          <a 
            href="#plans" 
            onClick={(e) => handleSectionClick("plans", e)}
            className="text-sm font-medium hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/20 hover-lift cursor-pointer"
          >
            Plans
          </a>
          <a 
            href="#how-it-works" 
            onClick={(e) => handleSectionClick("how-it-works", e)}
            className="text-sm font-medium hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/20 hover-lift cursor-pointer"
          >
            How it Works
          </a>
          <a 
            href="#calculator" 
            onClick={(e) => handleSectionClick("calculator", e)}
            className="text-sm font-medium hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/20 hover-lift cursor-pointer"
          >
            Calculator
          </a>
          <a 
            href="#support" 
            onClick={(e) => handleSectionClick("support", e)}
            className="text-sm font-medium hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/20 hover-lift cursor-pointer"
          >
            Support
          </a>
        </nav>

        <div className="flex items-center gap-4">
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
          
          {status === "loading" ? (
            <Button variant="ghost" size="sm" disabled>
              Loading...
            </Button>
          ) : session ? (
            <div className="flex items-center gap-2">
              {session.user?.role === "admin" && (
                <Link href="/admin/dashboard">
                  <Button size="sm" variant="outline" className="border-red-500 text-red-600 hover:bg-red-50 dark:border-red-600 dark:text-red-400 hover-glow transition-smooth">
                    <Shield className="h-4 w-4 mr-2" />
                    <span className="hidden md:inline">Admin</span>
                  </Button>
                </Link>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="focus:outline-none focus:ring-2 focus:ring-primary rounded-full transition-all hover:ring-2 hover:ring-primary/50">
                    <Avatar className="h-9 w-9 border-2 border-background hover:border-primary transition-colors">
                      <AvatarImage src={userImage || session.user?.image || ""} alt={session.user?.name || "User"} />
                      <AvatarFallback className="bg-gradient-to-br from-sky-500 to-cyan-500 text-white">
                        {session.user?.name?.charAt(0) || "U"}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <div className="px-2 py-1.5 text-sm">
                    <div className="font-medium">{session.user?.name || "User"}</div>
                    <div className="text-xs text-muted-foreground truncate">{session.user?.email}</div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => router.push("/profile")} className="cursor-pointer">
                    <User className="h-4 w-4 mr-2" />
                    View Profile
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut} variant="destructive" className="cursor-pointer">
                    <LogOut className="h-4 w-4 mr-2" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={handleSignIn} className="hidden md:inline-flex hover-lift transition-smooth">
                Sign In
              </Button>
              <Button size="sm" className="bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 hover-glow transition-smooth" onClick={handleJoinNow}>
                Join Now
              </Button>
            </>
          )}
          <Button 
            variant="ghost" 
            size="sm" 
            className="md:hidden"
            onClick={toggleMobileMenu}
            aria-label="Toggle mobile menu"
          >
            {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Mobile Navigation Menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 glass">
          <div className="container px-4 py-4 space-y-4">
            {/* Navigation Links */}
            <nav className="space-y-2">
              <a 
                href="#plans" 
                onClick={(e) => {
                  handleSectionClick("plans", e)
                  setIsMobileMenuOpen(false)
                }}
                className="block text-sm font-medium hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/20 cursor-pointer"
              >
                Plans
              </a>
              <a 
                href="#how-it-works" 
                onClick={(e) => {
                  handleSectionClick("how-it-works", e)
                  setIsMobileMenuOpen(false)
                }}
                className="block text-sm font-medium hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/20 cursor-pointer"
              >
                How it Works
              </a>
              <a 
                href="#calculator" 
                onClick={(e) => {
                  handleSectionClick("calculator", e)
                  setIsMobileMenuOpen(false)
                }}
                className="block text-sm font-medium hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/20 cursor-pointer"
              >
                Calculator
              </a>
              <a 
                href="#support" 
                onClick={(e) => {
                  handleSectionClick("support", e)
                  setIsMobileMenuOpen(false)
                }}
                className="block text-sm font-medium hover:text-primary transition-colors px-3 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/20 cursor-pointer"
              >
                Support
              </a>
            </nav>

            {/* User Actions */}
            <div className="pt-4 border-t space-y-2">
              {/* Theme Toggle for Mobile */}
              {mounted && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setTheme(theme === "dark" ? "light" : "dark")
                  }}
                  className="w-full hover-lift transition-smooth"
                >
                  {theme === "dark" ? (
                    <>
                      <Sun className="h-4 w-4 mr-2" />
                      Light Mode
                    </>
                  ) : (
                    <>
                      <Moon className="h-4 w-4 mr-2" />
                      Dark Mode
                    </>
                  )}
                </Button>
              )}
              
              {status === "loading" ? (
                <Button variant="ghost" size="sm" disabled className="w-full">
                  Loading...
                </Button>
              ) : session ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-3 px-3 py-2 border-b pb-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={userImage || session.user?.image || ""} alt={session.user?.name || "User"} />
                      <AvatarFallback className="bg-gradient-to-br from-sky-500 to-cyan-500 text-white">
                        {session.user?.name?.charAt(0) || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="text-sm font-medium">{session.user?.name || "User"}</div>
                      <div className="text-xs text-muted-foreground truncate">{session.user?.email}</div>
                    </div>
                  </div>
                  {session.user?.role === "admin" && (
                    <Link href="/admin/dashboard" className="block">
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="w-full border-red-500 text-red-600 hover:bg-red-50 dark:border-red-600 dark:text-red-400 hover-glow transition-smooth"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <Shield className="h-4 w-4 mr-2" />
                        Admin Dashboard
                      </Button>
                    </Link>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => {
                      router.push("/profile")
                      setIsMobileMenuOpen(false)
                    }} 
                    className="w-full hover-lift transition-smooth"
                  >
                    <User className="h-4 w-4 mr-2" />
                    View Profile
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => {
                      handleSignOut()
                      setIsMobileMenuOpen(false)
                    }} 
                    className="w-full hover-lift transition-smooth text-destructive hover:text-destructive"
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    Sign Out
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => {
                      handleSignIn()
                      setIsMobileMenuOpen(false)
                    }} 
                    className="w-full hover-lift transition-smooth"
                  >
                    Sign In
                  </Button>
                  <Button 
                    size="sm" 
                    className="w-full bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 hover-glow transition-smooth" 
                    onClick={() => {
                      handleJoinNow()
                      setIsMobileMenuOpen(false)
                    }}
                  >
                    Join Now
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
