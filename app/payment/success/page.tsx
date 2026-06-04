"use client"

import { Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { CheckCircle } from "lucide-react"
import { ProtectedLayout } from "@/components/protected-layout"

function PaymentSuccessContent() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const planId = searchParams.get("planId")
  const membershipId = searchParams.get("membershipId")

  return (
    <ProtectedLayout>
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <Card className="border-green-200 bg-green-50 dark:bg-green-950/20">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center">
                  <CheckCircle className="h-10 w-10 text-white" />
                </div>

                <div>
                  <CardTitle className="text-2xl mb-2 text-green-900 dark:text-green-100">
                    Payment Received!
                  </CardTitle>

                  <p className="text-green-800 dark:text-green-200">
                    Thank you for your payment. Your subscription group membership is now active.
                  </p>
                </div>

                <div className="flex gap-4 pt-4">
                  <Button onClick={() => router.push("/dashboard")} variant="outline">
                    Go to Dashboard
                  </Button>

                  <Button onClick={() => router.push("/")}>
                    Back to Home
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ProtectedLayout>
  )
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <PaymentSuccessContent />
    </Suspense>
  )
}