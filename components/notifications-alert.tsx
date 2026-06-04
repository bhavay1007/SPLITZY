"use client"
import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Bell, CreditCard, X, Loader2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface Notification {
  id: string
  planId: string
  service: string
  type: string
  notificationStatus: string
  notifiedAt: string | null
  paymentUrl: string | null
}

export function NotificationsAlert() {
  const { data: session } = useSession()
  const router = useRouter()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [showDialog, setShowDialog] = useState(false)

  useEffect(() => {
    if (session?.user) {
      fetchNotifications()
      // Poll for new notifications every 30 seconds
      const interval = setInterval(fetchNotifications, 30000)
      return () => clearInterval(interval)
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

  if (loading || !session?.user || pendingNotifications.length === 0) {
    return null
  }

  return (
    <>
      {/* Notification Badge/Button */}
      <Button
        variant="outline"
        className="relative"
        onClick={() => setShowDialog(true)}
      >
        <Bell className="h-4 w-4 mr-2" />
        Payments Due
        <Badge
          variant="destructive"
          className="ml-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
        >
          {pendingNotifications.length}
        </Badge>
      </Button>

      {/* Inline Alert for Payment Notifications */}
      {pendingNotifications.length > 0 && (
        <Alert className="border-amber-500 bg-amber-50 dark:bg-amber-950/20 mb-4">
          <Bell className="h-4 w-4 text-amber-600" />
          <AlertTitle className="text-amber-900 dark:text-amber-100">
            Payment Required
          </AlertTitle>
          <AlertDescription className="text-amber-800 dark:text-amber-200">
            <div className="space-y-2">
              <p>
                You have {pendingNotifications.length} group{pendingNotifications.length > 1 ? "s" : ""} ready for payment.
              </p>
              <Button
                size="sm"
                onClick={() => setShowDialog(true)}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                <CreditCard className="h-4 w-4 mr-2" />
                View Payments
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Notification Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Payment Notifications
            </DialogTitle>
            <DialogDescription>
              Your groups are ready for payment. Complete payment within 24 hours to secure your spot.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 max-h-[60vh] overflow-y-auto">
            {pendingNotifications.map((notification) => (
              <Alert
                key={notification.id}
                className="border-green-200 bg-green-50 dark:bg-green-950/20"
              >
                <CreditCard className="h-4 w-4 text-green-600" />
                <AlertTitle className="text-green-900 dark:text-green-100">
                  {notification.service} - {notification.type}
                </AlertTitle>
                <AlertDescription className="text-green-800 dark:text-green-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-2">
                    <div className="space-y-1">
                      <p className="text-sm">
                        Payment required to activate your subscription.
                      </p>
                      {notification.notifiedAt && (
                        <p className="text-xs text-muted-foreground">
                          Notified: {new Date(notification.notifiedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                    <Button
                      onClick={() => {
                        if (notification.paymentUrl) {
                          router.push(notification.paymentUrl)
                        } else {
                          router.push(`/payment?planId=${notification.planId}&membershipId=${notification.id}`)
                        }
                      }}
                      className="bg-green-600 hover:bg-green-700 text-white w-full sm:w-auto"
                    >
                      <CreditCard className="h-4 w-4 mr-2" />
                      Pay Now
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

