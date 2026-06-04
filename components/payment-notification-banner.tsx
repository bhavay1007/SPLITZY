"use client"
import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CreditCard, Bell, X } from "lucide-react"

interface Notification {
  id: string
  planId: string
  service: string
  type: string
  notificationStatus: string
  notifiedAt: string | null
  paymentUrl: string | null
}

export function PaymentNotificationBanner() {
  const { data: session } = useSession()
  const router = useRouter()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (session?.user) {
      fetchNotifications()
      // Poll for new notifications every 30 seconds
      const interval = setInterval(fetchNotifications, 30000)
      return () => clearInterval(interval)
    } else {
      setLoading(false)
    }
  }, [session])

  const fetchNotifications = async () => {
    try {
      const response = await fetch("/api/notifications")
      const data = await response.json()

      if (response.ok && data.success) {
        setNotifications(data.notifications || [])
      }
    } catch (error) {
      console.error("Error fetching notifications:", error)
    } finally {
      setLoading(false)
    }
  }

  // Get pending payment notifications
  const pendingNotifications = notifications.filter(
    (n) => n.notificationStatus === "notified" || n.notificationStatus === "payment_pending"
  )

  if (loading || !session?.user || dismissed || pendingNotifications.length === 0) {
    return null
  }

  // Get the first pending notification (most urgent)
  const firstNotification = pendingNotifications[0]

  const handlePayment = () => {
    if (firstNotification.paymentUrl) {
      router.push(firstNotification.paymentUrl)
    } else {
      router.push(`/payment?planId=${firstNotification.planId}&membershipId=${firstNotification.id}`)
    }
  }

  return (
    <div className="sticky top-20 z-50 px-4 sm:px-6 md:px-8">
      <Alert className="relative mx-auto flex w-full max-w-4xl flex-col gap-4 overflow-hidden border border-green-200 bg-white/90 px-5 py-4 text-left shadow-lg backdrop-blur-sm transition-all duration-300 dark:border-green-900/60 dark:bg-emerald-950/80 sm:flex-row sm:items-center sm:justify-between">
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-emerald-400 via-green-500 to-emerald-600"
        />
        <div className="flex flex-1 items-start gap-3">
          <div className="rounded-full bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-300">
            <Bell className="h-5 w-5" />
          </div>
          <div className="flex-1 space-y-1">
            <AlertTitle className="text-base font-semibold text-emerald-900 dark:text-emerald-100 md:text-lg">
              {pendingNotifications.length === 1
                ? `Payment required for ${firstNotification.service}`
                : "Multiple groups ready for payment"}
            </AlertTitle>
            <AlertDescription className="text-sm text-emerald-800 dark:text-emerald-200 md:text-base">
              {pendingNotifications.length === 1 ? (
                <>
                  Your group is full and ready for payment. Complete checkout within
                  <span className="font-medium text-emerald-700 dark:text-emerald-200">
                    {" "}
                    24 hours
                  </span>{" "}
                  to secure your spot.
                </>
              ) : (
                <>
                  You have{" "}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-200">
                    {pendingNotifications.length} groups
                  </span>{" "}
                  ready for payment. Settle them now to lock in everyone’s seat.
                </>
              )}
            </AlertDescription>
            {firstNotification.notifiedAt && (
              <p className="text-xs uppercase tracking-wide text-emerald-600/80 dark:text-emerald-200/80">
                Notified {new Date(firstNotification.notifiedAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
        <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
          {pendingNotifications.length > 1 && (
            <Badge
              variant="secondary"
              className="bg-emerald-500/10 text-emerald-700 ring-1 ring-inset ring-emerald-500/40 dark:bg-emerald-400/10 dark:text-emerald-200"
            >
              {pendingNotifications.length} due
            </Badge>
          )}
          <Button
            onClick={handlePayment}
            size="sm"
            className="bg-emerald-600 px-5 text-white shadow-md shadow-emerald-500/25 transition hover:-translate-y-0.5 hover:bg-emerald-700 hover:shadow-lg dark:bg-emerald-500 dark:hover:bg-emerald-400"
          >
            <CreditCard className="mr-2 h-4 w-4" />
            Pay Now
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDismissed(true)}
            className="text-emerald-600 transition hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-200 dark:hover:bg-emerald-900/40"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </Alert>
    </div>
  )
}

