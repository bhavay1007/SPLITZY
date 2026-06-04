"use client"

import type React from "react"

import { signIn, getProviders } from "next-auth/react"
import { useState, useEffect, Suspense } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Github, Mail, AlertCircle, CheckCircle, Sparkles, Eye, EyeOff } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { validatePassword } from "@/lib/password-validation"

function SignInPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [providers, setProviders] = useState<any>(null)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [errors, setErrors] = useState<{ [key: string]: string }>({})
  const [showPassword, setShowPassword] = useState(false)
  const [banNotice, setBanNotice] = useState<{
    reason: string
    bannedAt?: string | Date | null
    groups?: Array<{ id?: string; name: string }>
  } | null>(null)
  const [passwordValidation, setPasswordValidation] = useState<{
    isValid: boolean;
    errors: string[];
    requirements: {
      minLength: boolean;
      hasUppercase: boolean;
      hasLowercase: boolean;
      hasNumber: boolean;
      hasSpecialChar: boolean;
    };
  }>({
    isValid: false,
    errors: [],
    requirements: {
      minLength: false,
      hasUppercase: false,
      hasLowercase: false,
      hasNumber: false,
      hasSpecialChar: false,
    }
  })

  useEffect(() => {
    const setUpProviders = async () => {
      const response = await getProviders()
      setProviders(response)
    }
    setUpProviders()

    // Check for registration success
    if (searchParams.get("registered") === "true") {
      setSuccess("Account created successfully! Please sign in.")
    }

    // Check for auth errors
    const authError = searchParams.get("error")
    if (authError) {
      setError("Authentication failed. Please try again.")
    }
  }, [searchParams])

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {}

    // Username validation
    if (!username || username.trim().length < 3) {
      newErrors.username = "Username must be at least 3 characters"
    }

    // Password validation
    if (!password || password.length < 1) {
      newErrors.password = "Password is required"
    } else {
      // Check if password meets requirements for existing users
      const passwordValidationResult = validatePassword(password)
      if (!passwordValidationResult.isValid) {
        newErrors.password = "Password does not meet requirements"
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    setSuccess("")
    setBanNotice(null)

    // Client-side validation
    if (!validateForm()) {
      setIsLoading(false)
      return
    }

    try {
      const banCheckResponse = await fetch("/api/auth/check-ban", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: username.trim() }),
      })

      if (banCheckResponse.ok) {
        const banData = await banCheckResponse.json()
        if (banData.banned) {
          setBanNotice(banData.notice)
          setIsLoading(false)
          return
        }
      }

      const result = await signIn("credentials", {
        username,
        password,
        redirect: false,
      })

      if (result?.error) {
        setBanNotice(null)
        setError("Invalid username or password")
      } else if (result?.ok) {
        setBanNotice(null)
        router.push("/dashboard")
        router.refresh()
      }
    } catch (error) {
      console.error("Sign in error:", error)
      setError("An unexpected error occurred. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleSocialSignIn = (providerId: string) => {
    signIn(providerId, { callbackUrl: "/dashboard" })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-purple-950/20 dark:to-pink-950/20 px-4 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute top-20 left-10 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob" />
      <div className="absolute bottom-20 right-10 w-72 h-72 bg-pink-300 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-2000" />
      
      <Card className="w-full max-w-md relative z-10 shadow-2xl border-violet-200 dark:border-violet-800">
        <CardHeader className="space-y-1 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center">
            <Sparkles className="h-8 w-8 text-white" />
          </div>
          <CardTitle className="text-3xl font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">
            Welcome Back
          </CardTitle>
          <CardDescription className="text-center text-base">Sign in to continue to Splitzy</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Success Alert */}
          {success && (
            <Alert className="border-green-500 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-600">{success}</AlertDescription>
            </Alert>
          )}

          {/* Error Alert */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {banNotice && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>You are banned</AlertTitle>
              <AlertDescription className="space-y-2">
                <div>
                  <p className="font-semibold">Reason</p>
                  <p>{banNotice.reason || "No reason provided."}</p>
                </div>
                {banNotice.groups && banNotice.groups.length > 0 && (
                  <div>
                    <p className="font-semibold">Affected group{banNotice.groups.length === 1 ? "" : "s"}</p>
                    <ul className="list-disc list-inside text-sm">
                      {banNotice.groups.map((group) => (
                        <li key={group.id ?? group.name}>{group.name}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {banNotice.bannedAt && (
                  <p className="text-xs text-muted-foreground">
                    Issued on {new Date(banNotice.bannedAt).toLocaleString()}
                  </p>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* Social Sign In Buttons */}
          <div className="space-y-2">
            {providers?.github && (
              <Button variant="outline" className="w-full bg-transparent" onClick={() => handleSocialSignIn("github")}>
                <Github className="mr-2 h-4 w-4" />
                Continue with GitHub
              </Button>
            )}
            {providers?.google && (
              <Button variant="outline" className="w-full bg-transparent" onClick={() => handleSocialSignIn("google")}>
                <Mail className="mr-2 h-4 w-4" />
                Continue with Google
              </Button>
            )}
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <Separator className="w-full" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or continue with username</span>
            </div>
          </div>

          {/* Username Sign In Form */}
          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value)
                  setError("")
                  if (errors.username) {
                    setErrors((prev) => ({ ...prev, username: "" }))
                  }
                }}
                className={errors.username ? "border-red-500" : ""}
                required
              />
              {errors.username && <p className="text-sm text-red-500">{errors.username}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    const newPassword = e.target.value
                    setPassword(newPassword)
                    setError("")
                    if (errors.password) {
                      setErrors((prev) => ({ ...prev, password: "" }))
                    }
                    
                    // Validate password in real-time
                    if (newPassword) {
                      const validation = validatePassword(newPassword)
                      setPasswordValidation(validation)
                    }
                  }}
                  className={`${errors.password ? "border-red-500" : ""} pr-10 [&::-ms-reveal]:hidden [&::-webkit-credentials-auto-fill-button]:hidden`}
                  required
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 cursor-pointer text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 focus:outline-none"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              
              {/* Password Requirements Display for Sign In */}
              {password && !passwordValidation.isValid && (
                <div className="mt-2 space-y-1">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Password Requirements:</p>
                  <div className="grid grid-cols-1 gap-1 text-xs">
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.minLength ? 'text-green-600' : 'text-red-500'}`}>
                      <span>{passwordValidation.requirements.minLength ? '✓' : '✗'}</span>
                      <span>At least 6 characters</span>
                    </div>
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.hasUppercase ? 'text-green-600' : 'text-red-500'}`}>
                      <span>{passwordValidation.requirements.hasUppercase ? '✓' : '✗'}</span>
                      <span>One uppercase letter (A-Z)</span>
                    </div>
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.hasLowercase ? 'text-green-600' : 'text-red-500'}`}>
                      <span>{passwordValidation.requirements.hasLowercase ? '✓' : '✗'}</span>
                      <span>One lowercase letter (a-z)</span>
                    </div>
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.hasNumber ? 'text-green-600' : 'text-red-500'}`}>
                      <span>{passwordValidation.requirements.hasNumber ? '✓' : '✗'}</span>
                      <span>One number (0-9)</span>
                    </div>
                    <div className={`flex items-center gap-2 ${passwordValidation.requirements.hasSpecialChar ? 'text-green-600' : 'text-red-500'}`}>
                      <span>{passwordValidation.requirements.hasSpecialChar ? '✓' : '✗'}</span>
                      <span>One special character (!@#$%^&*)</span>
                    </div>
                  </div>
                </div>
              )}
              
              {errors.password && <p className="text-sm text-red-500">{errors.password}</p>}
            </div>
            <Button 
              type="submit" 
              className="w-full bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700" 
              disabled={isLoading}
            >
              {isLoading ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <div className="text-center text-sm">
            <Link href="/auth/forgot-password" className="text-violet-600 hover:text-violet-700 font-medium hover:underline">
              Forgot your password?
            </Link>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                New to Splitzy?
              </span>
            </div>
          </div>

          <Link href="/auth/signup">
            <Button variant="outline" className="w-full border-violet-200 hover:bg-violet-50 dark:border-violet-800 dark:hover:bg-violet-950/20">
              Create an account
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
export default function SignInPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignInPageContent />
    </Suspense>
  )
}