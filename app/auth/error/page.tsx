"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle, Home } from "lucide-react"

function AuthErrorContent() {
  const searchParams = useSearchParams()
  const error = searchParams.get("error")

  const getErrorMessage = (error: string | null) => {
    switch (error) {
      case "Configuration":
        return "There is a problem with the server configuration. Please contact support."
      case "AccessDenied":
        return "Access denied. You do not have permission to sign in."
      case "Verification":
        return "The verification token has expired or has already been used."
      case "OAuthSignin":
        return "Error in constructing an authorization URL. Please try again."
      case "OAuthCallback":
        return "Error in handling the response from the OAuth provider."
      case "OAuthCreateAccount":
        return "Could not create OAuth account. This email might already be registered."
      case "EmailCreateAccount":
        return "Could not create email account. This email might already be registered."
      case "Callback":
        return "Error in the OAuth callback handler. Please try again."
      case "OAuthAccountNotLinked":
        return "This email is already registered with a different sign-in method."
      case "EmailSignin":
        return "Error sending the email verification. Please try again."
      case "CredentialsSignin":
        return "Invalid email or password. Please check your credentials."
      case "SessionRequired":
        return "Please sign in to access this page."
      default:
        return "An unexpected error occurred. Please try again."
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      {/* Your existing JSX unchanged */}
    </div>
  )
}

export default function AuthErrorPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AuthErrorContent />
    </Suspense>
  )
}