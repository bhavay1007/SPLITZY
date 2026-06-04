"use client"
import { Suspense } from "react"
import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, CreditCard, CheckCircle, AlertCircle, Shield, Clock } from "lucide-react"
import { ProtectedLayout } from "@/components/protected-layout"

declare global {
  interface Window {
    Razorpay?: any
  }
}

async function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return false

  if (window.Razorpay) {
    return true
  }

  return new Promise((resolve) => {
    const script = document.createElement("script")
    script.src = "https://checkout.razorpay.com/v1/checkout.js"
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

interface PlanData {
  id: string
  service: string
  type: string
  originalPrice: number
  groupPrice: number
  maxMembers: number
  currentMembers: number
}

interface MembershipData {
  id: string
  notificationStatus: "pending" | "notified" | "payment_pending" | "completed"
  paymentStatus?: "pending" | "created" | "paid" | "failed"
  paymentOrderId?: string | null
  paymentId?: string | null
  paidAt?: string | null
}

function PaymentPageContent() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const planId = searchParams.get("planId")
  const membershipId = searchParams.get("membershipId")

  const [loading, setLoading] = useState(true)
  const [plan, setPlan] = useState<PlanData | null>(null)
  const [membership, setMembership] = useState<MembershipData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)

  const isPaid = membership?.paymentStatus === "paid"
  const paidDate = membership?.paidAt ? new Date(membership.paidAt).toLocaleString() : null

  useEffect(() => {
    if (status === "loading") return

    if (!session) {
      router.push("/auth/signin")
      return
    }

    if (!planId || !membershipId) {
      setError("Invalid payment link. Please check your notification or contact support.")
      setLoading(false)
      return
    }

    fetchPaymentData()
  }, [session, status, planId, membershipId])

  const fetchPaymentData = async () => {
    try {
      setLoading(true)
      setError(null)

      // Fetch plan and membership data
      const response = await fetch(`/api/payment/verify?planId=${planId}&membershipId=${membershipId}`)
      const data = await response.json()

      if (response.ok && data.success) {
        setPlan(data.plan)
        setMembership(data.membership)
      } else {
        setError(data.error || "Failed to load payment information")
      }
    } catch (error) {
      console.error("Error fetching payment data:", error)
      setError("An error occurred while loading payment information")
    } finally {
      setLoading(false)
    }
  }

  const handlePayment = useCallback(async () => {
    if (!membershipId || !plan || !membership) {
      setError("Payment cannot be initiated. Please refresh the page and try again.")
      return
    }

    if (isPaid) {
      router.push(`/payment/success?planId=${planId}&membershipId=${membershipId}`)
      return
    }

    setProcessing(true)
    setError(null)

    try {
      const orderResponse = await fetch("/api/payment/order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ membershipId }),
      })

      const orderData = await orderResponse.json()

      if (!orderResponse.ok || !orderData.success) {
        setError(orderData.error || "Unable to initialize payment. Please try again.")
        setProcessing(false)
        return
      }

      const scriptLoaded = await loadRazorpayScript()

      if (!scriptLoaded || !window.Razorpay) {
        setError("Unable to load Razorpay checkout. Please check your connection and try again.")
        setProcessing(false)
        return
      }

      const { order, razorpayKey, user: userInfo } = orderData
      const checkout = new window.Razorpay({
        key: razorpayKey,
        amount: order.amount,
        currency: order.currency,
        name: "Splitzy",
        description: `${plan.service} group subscription`,
        order_id: order.id,
        prefill: {
          name: userInfo?.name || session?.user?.name || "",
          email: userInfo?.email || session?.user?.email || "",
          contact: userInfo?.contact || "",
        },
        notes: {
          membershipId,
          planId: plan.id,
        },
        theme: {
          color: "#10b981",
        },
        handler: async (response: any) => {
          try {
            const confirmRes = await fetch("/api/payment/confirm", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                membershipId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            })

            const confirmData = await confirmRes.json()

            if (!confirmRes.ok || !confirmData.success) {
              setError(confirmData.error || "Unable to confirm payment. Please contact support.")
              setProcessing(false)
              return
            }

            setMembership((prev) =>
              prev
                ? {
                    ...prev,
                    paymentStatus: "paid",
                    paymentId: response.razorpay_payment_id,
                    paidAt: confirmData.membership?.paidAt ?? prev.paidAt,
                    notificationStatus: "completed",
                  }
                : prev
            )

            setProcessing(false)
            router.push(`/payment/success?planId=${planId}&membershipId=${membershipId}`)
          } catch (err) {
            console.error("Payment confirmation error:", err)
            setError("Payment was received, but confirmation failed. Please contact support with your payment ID.")
            setProcessing(false)
          }
        },
        modal: {
          ondismiss: () => {
            setProcessing(false)
          },
        },
      })

      checkout.on("payment.failed", (response: any) => {
        setError(response?.error?.description || "Payment failed. Please try again.")
        setProcessing(false)
      })

      checkout.open()
    } catch (err) {
      console.error("Payment initialization error:", err)
      setError("Unable to start payment. Please try again.")
      setProcessing(false)
    }
  }, [membershipId, plan, membership, isPaid, router, planId, session?.user])

  if (status === "loading" || loading) {
    return (
      <ProtectedLayout>
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </ProtectedLayout>
    )
  }

  if (error && !plan) {
    return (
      <ProtectedLayout>
        <div className="container mx-auto px-4 py-8">
          <Card className="max-w-2xl mx-auto">
            <CardContent className="pt-6">
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
              <div className="mt-4">
                <Button onClick={() => router.push("/dashboard")} variant="outline">
                  Go to Dashboard
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </ProtectedLayout>
    )
  }

  return (
    <ProtectedLayout>
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto">
          <div className="mb-6">
            <h1 className="text-3xl font-bold mb-2">Complete Payment</h1>
            <p className="text-muted-foreground">
              Your group is ready! Complete payment to activate your subscription.
            </p>
          </div>

          {plan && (
            <div className="grid gap-6">
              {/* Plan Summary Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Plan Details</span>
                    <Badge variant="secondary">{plan.service}</Badge>
                  </CardTitle>
                  <CardDescription>{plan.type}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center py-3 border-b">
                    <span className="text-muted-foreground">Original Price</span>
                    <span className="text-lg font-medium line-through text-muted-foreground">
                      ₹{plan.originalPrice.toFixed(2)}/month
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-3 border-b">
                    <span className="text-muted-foreground">Your Share</span>
                    <span className="text-2xl font-bold text-green-600">
                      ₹{plan.groupPrice.toFixed(2)}/month
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-3">
                    <span className="text-muted-foreground">Savings</span>
                    <span className="text-lg font-semibold text-green-600">
                      {Math.round(((plan.originalPrice - plan.groupPrice) / plan.originalPrice) * 100)}%
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* Payment Information Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5" />
                    Payment Information
                  </CardTitle>
                  <CardDescription>
                    Pay securely using Razorpay. You can use UPI, debit/credit cards, or netbanking.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Alert>
                    <Shield className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Secure Checkout:</strong> We use Razorpay to process your payment. Your card and UPI
                      details are handled directly by Razorpay&apos;s PCI-DSS compliant systems.
                    </AlertDescription>
                  </Alert>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">Amount Due</p>
                      <p className="mt-2 text-2xl font-semibold text-foreground">
                        ₹{plan.groupPrice.toFixed(2)}
                      </p>
                      <p className="text-xs text-muted-foreground">Includes all applicable fees</p>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">Payment Status</p>
                      <div className="mt-2">
                        <Badge variant={isPaid ? "default" : "secondary"}>
                          {isPaid ? "Paid" : membership?.paymentStatus === "failed" ? "Failed" : "Pending"}
                        </Badge>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {isPaid
                          ? `Paid on ${paidDate}`
                          : "Complete payment within 24 hours to secure your spot."}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg border border-dashed p-4 bg-muted/40 text-sm text-muted-foreground space-y-2">
                    <p className="font-medium text-foreground">How checkout works</p>
                    <ol className="list-decimal list-inside space-y-1">
                      <li>Click <strong>Complete Payment</strong> to open Razorpay checkout.</li>
                      <li>Select UPI, card, or netbanking and complete the transaction.</li>
                      <li>On success you will be redirected here automatically and we&apos;ll activate your group.</li>
                    </ol>
                  </div>
                </CardContent>
              </Card>

              {/* Important Notice */}
              <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/20">
                <CardContent className="pt-6">
                  <div className="flex gap-3">
                    <Clock className="h-5 w-5 text-amber-600 mt-0.5" />
                    <div className="space-y-2">
                      <p className="font-medium text-amber-900 dark:text-amber-200">
                        Payment Deadline
                      </p>
                      <p className="text-sm text-amber-800 dark:text-amber-300">
                        You have 24 hours from the time of notification to complete payment. 
                        If payment is not completed, your spot may be given to the next person in line.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="flex gap-4">
                <Button
                  onClick={handlePayment}
                  disabled={processing || isPaid}
                  className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                  size="lg"
                >
                  {processing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : isPaid ? (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      View Receipt
                    </>
                  ) : (
                    <>
                      <CreditCard className="mr-2 h-4 w-4" />
                      Complete Payment
                    </>
                  )}
                </Button>
                <Button
                  onClick={() => router.push("/dashboard")}
                  variant="outline"
                  size="lg"
                  disabled={processing}
                >
                  Cancel
                </Button>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </div>
      </div>
    </ProtectedLayout>
  )
}

export default function PaymentPage() {
  return (
    <Suspense
      fallback={
        <ProtectedLayout>
          <div className="min-h-screen flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </ProtectedLayout>
      }
    >
      <PaymentPageContent />
    </Suspense>
  )
}