"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle, CheckCircle, Phone } from "lucide-react"

interface PhoneVerificationModalProps {
  open: boolean
  onClose: () => void
  onVerified: () => void
  initialPhone?: string
}

export function PhoneVerificationModal({ open, onClose, onVerified, initialPhone = "" }: PhoneVerificationModalProps) {
  const [step, setStep] = useState<"phone" | "code">("phone")
  const [phone, setPhone] = useState(initialPhone)
  const [code, setCode] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [devCode, setDevCode] = useState("") // For development only

  const handleSendCode = async () => {
    setError("")
    setSuccess("")

    if (!phone) {
      setError("Please enter your phone number")
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch("/api/phone/send-verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone }),
      })

      // Parse response - handle both JSON and text responses
      let data;
      try {
        data = await response.json()
      } catch (parseError) {
        // If JSON parsing fails, try to get text
        const text = await response.text()
        console.error("Failed to parse JSON response:", text)
        setError("Failed to send verification code. Please try again.")
        setIsLoading(false)
        return
      }

      if (!response.ok) {
        // Show more detailed error message from API
        let errorMessage = data.error || data.message || "Failed to send verification code"
        if (data.details) {
          errorMessage = `${errorMessage}. ${data.details}`
        }
        
        // Hide technical network errors from user, show friendly message instead
        if (errorMessage.includes('ENOTFOUND') || errorMessage.includes('getaddrinfo')) {
          errorMessage = "Network error: Unable to connect to SMS service. The verification code is displayed below for testing."
        } else if (errorMessage.includes('Network error')) {
          // Keep the friendly network error message
        }
        
        setError(errorMessage)
        // Only show dev code if there's an error AND it's provided (Twilio failed)
        if (data.devCode) {
          setDevCode(data.devCode)
          setStep("code") // Still allow entering the code
        }
        setIsLoading(false)
        return
      }

      // Check if SMS was actually sent
      if (data.smsSent) {
        setSuccess("Verification code sent successfully to your phone!")
        // Clear any errors and dev codes if SMS was actually sent
        setError("")
        setDevCode("")
      } else {
        // SMS wasn't sent, but code was generated (dev mode fallback)
        if (data.devCode) {
          // Only show warning if SMS actually failed
          setError(data.error || data.message || "SMS delivery failed. Please use the code displayed below.")
          setDevCode(data.devCode)
          setSuccess("") // Clear success message
        } else {
          setSuccess("Verification code generated!")
        }
      }
      
      setStep("code")
    } catch (error: any) {
      console.error("Send code error:", error)
      // Only show generic error for network/fetch errors
      // API errors should have been handled above
      if (error instanceof TypeError && error.message?.includes('fetch')) {
        setError("Network error. Please check your connection and try again.")
      } else {
        setError(error.message || "An unexpected error occurred. Please try again.")
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyCode = async () => {
    setError("")
    setSuccess("")

    if (!code) {
      setError("Please enter the verification code")
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch("/api/phone/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || "Failed to verify code")
        return
      }

      setSuccess("Phone number verified successfully!")
      setTimeout(() => {
        onVerified()
        handleClose()
      }, 1500)
    } catch (error) {
      console.error("Verify code error:", error)
      setError("An unexpected error occurred. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    setStep("phone")
    setPhone(initialPhone)
    setCode("")
    setError("")
    setSuccess("")
    setDevCode("")
    onClose()
  }

  const handleResendCode = () => {
    setCode("")
    setError("")
    setSuccess("")
    handleSendCode()
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5" />
            Verify Phone Number
          </DialogTitle>
          <DialogDescription>
            {step === "phone"
              ? "Enter your phone number to receive a verification code"
              : "Enter the 6-digit code sent to your phone"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {/* Success Alert - Only show if SMS was successfully sent (no dev code means SMS worked) */}
          {success && !devCode && step === "code" && (
            <Alert className="border-green-500 bg-green-50 dark:bg-green-950/20 dark:border-green-800">
              <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
              <AlertDescription className="text-green-600 dark:text-green-400">{success}</AlertDescription>
            </Alert>
          )}

          {/* Error Alert - Only show if there's an error AND no dev code (meaning it's a real error, not a fallback) */}
          {error && !devCode && !success && step === "code" && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          
          {/* Warning Alert with Dev Code - Show only when SMS failed but dev code is available */}
          {devCode && step === "code" && (
            <Alert className="border-orange-500 bg-orange-50 dark:bg-orange-950/20 dark:border-orange-800">
              <AlertCircle className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              <AlertDescription className="text-orange-600 dark:text-orange-400">
                <strong>⚠️ SMS Delivery Failed:</strong> Unable to send SMS via Twilio. Your verification code is: <strong className="text-lg">{devCode}</strong>
                <br />
                <span className="text-xs mt-2 block">
                  You can still verify your number using the code above. If this is a network issue, check your internet connection and try again later.
                </span>
              </AlertDescription>
            </Alert>
          )}

          {step === "phone" ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+919876543210 or +15551234567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={isLoading}
                  className={error && error.includes("phone") ? "border-red-500" : ""}
                />
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">
                    <strong>Required:</strong> Include country code with + prefix
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Examples: <strong>+919876543210</strong> (India), <strong>+15551234567</strong> (US/Canada)
                  </p>
                </div>
              </div>

              <Button onClick={handleSendCode} disabled={isLoading} className="w-full">
                {isLoading ? "Sending..." : "Send Verification Code"}
              </Button>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="code">Verification Code</Label>
                <Input
                  id="code"
                  type="text"
                  placeholder="Enter 6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={isLoading}
                  maxLength={6}
                />
                <p className="text-xs text-muted-foreground">
                  Code sent to {phone}
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={handleResendCode}
                  disabled={isLoading}
                  className="flex-1"
                >
                  Resend Code
                </Button>
                <Button onClick={handleVerifyCode} disabled={isLoading} className="flex-1">
                  {isLoading ? "Verifying..." : "Verify"}
                </Button>
              </div>

              <Button
                variant="ghost"
                onClick={() => setStep("phone")}
                disabled={isLoading}
                className="w-full"
              >
                Change Phone Number
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

