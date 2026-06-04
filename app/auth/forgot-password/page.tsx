"use client"

import type React from "react"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertCircle, CheckCircle, ArrowLeft, Phone, Shield } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

type Step = "username" | "otp" | "password"

export default function ForgotPasswordPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>("username")
  const [username, setUsername] = useState("")
  const [otp, setOtp] = useState("")
  const [phoneMasked, setPhoneMasked] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [devOtp, setDevOtp] = useState("")

  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    setSuccess("")

    if (!username.trim()) {
      setError("Please enter your username")
      setIsLoading(false)
      return
    }

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username: username.trim() }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || "Failed to send OTP")
        return
      }

      if (data.success) {
        setSuccess(data.message || "OTP sent successfully to your registered phone number")
        setPhoneMasked(data.phone || "")
        setStep("otp")
        if (data.devOtp) {
          setDevOtp(data.devOtp)
        }
      } else {
        setError(data.error || "Failed to send OTP")
      }
    } catch (error) {
      console.error("Send OTP error:", error)
      setError("An unexpected error occurred. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    setSuccess("")

    if (!otp.trim()) {
      setError("Please enter the OTP")
      setIsLoading(false)
      return
    }

    try {
      const response = await fetch("/api/auth/verify-forgot-password-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username: username.trim(), otp: otp.trim() }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || "Invalid OTP")
        return
      }

      if (data.success) {
        // OTP verified - redirect to reset password page with token
        if (data.resetToken) {
          router.push(`/auth/reset-password?token=${data.resetToken}`)
        } else {
          setError("Failed to generate reset token. Please try again.")
        }
      }
    } catch (error) {
      console.error("Verify OTP error:", error)
      setError("An unexpected error occurred. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }


  const handleResendOTP = () => {
    setOtp("")
    setError("")
    setSuccess("")
    handleSendOTP(new Event("submit") as any)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold text-center flex items-center justify-center gap-2">
            <Shield className="h-6 w-6" />
            Forgot Password
          </CardTitle>
          <CardDescription className="text-center">
            {step === "username" && "Enter your username to receive OTP on your registered phone"}
            {step === "otp" && "Enter the OTP sent to your phone"}
            {step === "password" && "Your password information"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Success Message */}
          {success && (
            <Alert className="border-green-500 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-600">{success}</AlertDescription>
            </Alert>
          )}

          {/* Error Message */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Step 1: Username */}
          {step === "username" && (
            <form onSubmit={handleSendOTP} className="space-y-4">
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
                  }}
                  required
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">
                  OTP will be sent to your registered phone number
                </p>
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? "Sending OTP..." : "Send OTP"}
              </Button>

              <Link href="/auth/signin">
                <Button variant="outline" className="w-full" type="button">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Sign In
                </Button>
              </Link>
            </form>
          )}

          {/* Step 2: OTP Verification */}
          {step === "otp" && (
            <form onSubmit={handleVerifyOTP} className="space-y-4">
              {devOtp && (
                <Alert className="border-orange-500 bg-orange-50">
                  <AlertCircle className="h-4 w-4 text-orange-600" />
                  <AlertDescription className="text-orange-600">
                    <strong>Development Mode:</strong> OTP: <strong>{devOtp}</strong>
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="otp">OTP Code</Label>
                <Input
                  id="otp"
                  type="text"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    setError("")
                  }}
                  maxLength={6}
                  required
                  disabled={isLoading}
                  className="text-center text-2xl tracking-widest"
                />
                <p className="text-xs text-muted-foreground">
                  OTP sent to {phoneMasked || "your registered phone number"}
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResendOTP}
                  disabled={isLoading}
                  className="flex-1"
                >
                  Resend OTP
                </Button>
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? "Verifying..." : "Verify OTP"}
                </Button>
              </div>

              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep("username")}
                disabled={isLoading}
                className="w-full"
              >
                Change Username
              </Button>
            </form>
          )}

        </CardContent>
      </Card>
    </div>
  )
}

