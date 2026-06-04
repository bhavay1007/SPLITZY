"use client"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Users, Clock, Plus, Phone, ShieldAlert, Loader2 } from "lucide-react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { PhoneVerificationModal } from "@/components/phone-verification-modal"

interface Plan {
  id: string
  service: string
  type: string
  originalPrice: number
  groupPrice: number
  maxMembers: number
  currentMembers: number
  timeLeft: string
  savings: string
  logo: string
  color: string
  bgColor: string
  textColor: string
  borderColor: string
}

export function AvailablePlans() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState<string | null>(null)
  const [joinedGroups, setJoinedGroups] = useState(new Set<string>())
  const [phoneVerified, setPhoneVerified] = useState(false)
  const [userPhone, setUserPhone] = useState("")
  const [showVerificationAlert, setShowVerificationAlert] = useState(false)
  const [showSignupDialog, setShowSignupDialog] = useState(false)
  const [showVerificationModal, setShowVerificationModal] = useState(false)

  // Fetch plans from database
  useEffect(() => {
    fetchPlans()
  }, [])

  // Fetch user profile to check phone verification status
  useEffect(() => {
    if (session?.user) {
      fetchUserProfile()
      fetchUserMemberships()
    }
  }, [session])

  const fetchPlans = async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/plans")
      const data = await response.json()

      if (response.ok && data.success) {
        setPlans(data.plans || [])
      } else {
        console.error("Error fetching plans:", data.error)
        setPlans([])
      }
    } catch (error) {
      console.error("Error fetching plans:", error)
      setPlans([])
    } finally {
      setLoading(false)
    }
  }

  const fetchUserProfile = async () => {
    try {
      const response = await fetch("/api/profile")
      const data = await response.json()

      if (response.ok && data.user) {
        setPhoneVerified(data.user.phoneVerified || false)
        setUserPhone(data.user.phone || "")
      }
    } catch (error) {
      console.error("Error fetching profile:", error)
    }
  }

  const fetchUserMemberships = async () => {
    try {
      const response = await fetch("/api/plans/memberships")
      const data = await response.json()

      if (response.ok && data.success) {
        setJoinedGroups(new Set(data.planIds || []))
      }
    } catch (error) {
      console.error("Error fetching memberships:", error)
    }
  }

  const handleJoinGroup = async (planId: string) => {
    // If user is not signed in, show signup dialog instead of redirecting
    if (!session) {
      setShowSignupDialog(true)
      return
    }

    // Check if phone is verified
    if (!phoneVerified) {
      // If user has a phone number, directly open verification modal
      if (userPhone) {
        setShowVerificationModal(true)
      } else {
        // If no phone number, redirect to profile to add one
        router.push("/profile")
      }
      return
    }

    try {
      setJoining(planId)
      const response = await fetch(`/api/plans/${planId}/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()

      if (response.ok && data.success) {
        // Refresh plans to show updated member count
        await fetchPlans()
        
        // Refresh user memberships to update joined groups
        await fetchUserMemberships()
        
        // Show success message
        alert("Successfully joined the group! You will be notified when the group is full.")
      } else {
        // Handle error
        const errorMessage = data.error || 'Failed to join group'
        alert(errorMessage)
        
        // If phone verification is needed, handle it
        if (data.needsPhoneVerification) {
          if (userPhone) {
            setShowVerificationModal(true)
          } else {
            router.push("/profile")
          }
        }
      }
    } catch (error) {
      console.error("Error joining group:", error)
      alert("An error occurred while joining the group. Please try again.")
    } finally {
      setJoining(null)
    }
  }

  return (
    <section id="plans" className="py-16 md:py-20 px-4 bg-gradient-to-br from-slate-50 via-sky-50/30 to-cyan-50/30 dark:from-slate-900 dark:via-sky-950/20 dark:to-cyan-950/20">
      <div className="container mx-auto">
        <div className="text-center mb-10 md:mb-12">
          <div className="inline-flex items-center gap-2 px-3 md:px-4 py-2 mb-4 md:mb-6 rounded-full bg-gradient-to-r from-sky-500/10 to-cyan-500/10 border border-sky-200 dark:border-sky-800">
            <span className="text-xs md:text-sm font-medium text-gradient-primary">Available Now</span>
          </div>
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold font-serif mb-3 md:mb-4 text-gradient-primary">Available Groups</h2>
          <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto px-4">
            Join active groups and start saving immediately. Payment is only processed when groups are full.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {loading ? (
            <div className="col-span-full flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : plans.length === 0 ? (
            <div className="col-span-full text-center py-12">
              <p className="text-muted-foreground">No plans available at the moment.</p>
            </div>
          ) : (
            plans.map((plan) => {
              const progress = (plan.currentMembers / plan.maxMembers) * 100
              const isJoined = joinedGroups.has(plan.id)
              const isFull = plan.currentMembers >= plan.maxMembers

            return (
              <Card key={plan.id} className="relative overflow-hidden hover-lift transition-smooth card-modern dark:card-modern-dark border-sky-200/50 dark:border-sky-800/50 group">
                <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${plan.color}/10 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500`} />
                <CardHeader className="pb-3 md:pb-4 relative z-10">
                  <div className="flex items-center gap-2 md:gap-3 mb-2">
                    <div className={`w-10 md:w-12 h-10 md:h-12 rounded-xl bg-gradient-to-br ${plan.color}/20 flex items-center justify-center group-hover:scale-110 transition-transform`}>
                      <img src={plan.logo || "/placeholder.svg"} alt={plan.service} className="w-6 md:w-8 h-6 md:h-8 rounded" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base md:text-lg text-gradient-primary truncate">{plan.service}</CardTitle>
                      <CardDescription className="text-xs md:text-sm">{plan.type}</CardDescription>
                    </div>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Badge variant="secondary" className={`w-fit bg-gradient-to-r ${plan.bgColor} ${plan.textColor} ${plan.borderColor} hover:scale-105 transition-transform text-xs md:text-sm`}>
                      Save {plan.savings}
                    </Badge>
                    {!phoneVerified && session && (
                      <Badge variant="destructive" className="text-xs md:text-sm flex items-center gap-1">
                        <ShieldAlert className="h-3 w-3" />
                        Phone Required
                      </Badge>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 md:space-y-4 relative z-10">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <p className="text-xl md:text-2xl font-bold text-gradient-primary">
                        ${plan.groupPrice}
                        <span className="text-xs md:text-sm font-normal text-muted-foreground">/month</span>
                      </p>
                      <p className="text-xs md:text-sm text-muted-foreground line-through">${plan.originalPrice}/month</p>
                    </div>
                    <div className="text-right space-y-1 ml-2">
                      <div className="flex items-center gap-1 text-xs md:text-sm text-muted-foreground">
                        <Users className="h-3 md:h-4 w-3 md:w-4" />
                        {plan.currentMembers}/{plan.maxMembers}
                      </div>
                      <div className="flex items-center gap-1 text-xs md:text-sm text-muted-foreground">
                        <Clock className="h-3 md:h-4 w-3 md:w-4" />
                        {plan.timeLeft}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs md:text-sm">
                      <span className="font-medium">Group Progress</span>
                      <span className="font-bold text-gradient-primary">{Math.round(progress)}%</span>
                    </div>
                    <div className="relative">
                      <Progress value={progress} className="h-2 md:h-3 bg-sky-100 dark:bg-sky-900/30" />
                      <div className={`absolute inset-0 bg-gradient-to-r ${plan.color} rounded-full h-2 md:h-3 opacity-80`} style={{width: `${progress}%`}} />
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="relative z-10">
                  <Button
                    className={`w-full transition-smooth text-sm md:text-base py-2 md:py-3 ${
                      isJoined 
                        ? "bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-600 hover:to-green-600" 
                        : isFull 
                        ? "bg-gray-400 cursor-not-allowed" 
                        : joining === plan.id
                        ? "bg-gray-400 cursor-not-allowed"
                        : !phoneVerified && session
                        ? "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
                        : `bg-gradient-to-r ${plan.color} hover:opacity-90 hover-glow`
                    }`}
                    onClick={() => handleJoinGroup(plan.id)}
                    disabled={isJoined || isFull || joining === plan.id}
                    variant={isJoined ? "secondary" : "default"}
                  >
                    {joining === plan.id ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Joining...
                      </>
                    ) : isFull ? (
                      "Group Full"
                    ) : isJoined ? (
                      "✓ Joined!"
                    ) : !phoneVerified && session ? (
                      "Verify Phone First"
                    ) : !session ? (
                      "Sign Up to Join"
                    ) : (
                      "Join Group"
                    )}
                  </Button>
                </CardFooter>
              </Card>
            )
          })
          )}
        </div>

        <div className="text-center mt-10 md:mt-12">
          <Button variant="outline" size="lg" className="hover-lift transition-smooth glass border-sky-200 dark:border-sky-800 hover:bg-sky-50 dark:hover:bg-sky-950/20 text-sm md:text-base px-6 md:px-8 py-3 md:py-4">
            <Plus className="mr-2 h-4 md:h-5 w-4 md:w-5" />
            Request New Plan
          </Button>
        </div>
      </div>

      {/* Phone Verification Required Dialog */}
      <Dialog open={showVerificationAlert} onOpenChange={setShowVerificationAlert}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Phone className="h-5 w-5 text-amber-600" />
              Phone Verification Required
            </DialogTitle>
            <DialogDescription>
              To join a group, you must first verify your phone number. This helps ensure the security and authenticity of our community.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Alert className="border-blue-500 bg-blue-50">
              <ShieldAlert className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800">
                <strong>Why verify?</strong> Phone verification helps protect groups from spam and ensures all members are real people.
              </AlertDescription>
            </Alert>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowVerificationAlert(false)}>
              Cancel
            </Button>
            {userPhone ? (
              <Button onClick={() => {
                setShowVerificationAlert(false)
                setShowVerificationModal(true)
              }}>
                <Phone className="h-4 w-4 mr-2" />
                Verify Phone Now
              </Button>
            ) : (
              <Button onClick={() => {
                setShowVerificationAlert(false)
                router.push("/profile")
              }}>
                Add Phone Number
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sign Up Required Dialog */}
      <Dialog open={showSignupDialog} onOpenChange={setShowSignupDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Join Group to Get Started
            </DialogTitle>
            <DialogDescription>
              Create a free account to join groups and start saving on your favorite subscriptions.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Alert className="border-gradient-to-r from-sky-500 to-cyan-500 bg-gradient-to-r from-sky-50 to-cyan-50 dark:from-sky-950/20 dark:to-cyan-950/20">
              <ShieldAlert className="h-4 w-4 text-sky-600" />
              <AlertDescription className="text-sky-800 dark:text-sky-300">
                <strong>Benefits of joining:</strong>
                <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                  <li>Save up to 80% on subscription costs</li>
                  <li>Join groups instantly or wait for groups to fill</li>
                  <li>Secure payment processing</li>
                  <li>Free to create an account</li>
                </ul>
              </AlertDescription>
            </Alert>
          </div>
          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowSignupDialog(false)}
            >
              Maybe Later
            </Button>
            <Button 
              onClick={() => {
                setShowSignupDialog(false)
                router.push("/auth/signup")
              }}
              className="bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700"
            >
              <Users className="h-4 w-4 mr-2" />
              Sign Up Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Phone Verification Modal */}
      <PhoneVerificationModal
        open={showVerificationModal}
        onClose={() => setShowVerificationModal(false)}
        onVerified={() => {
          setPhoneVerified(true)
          fetchUserProfile()
          setShowVerificationModal(false)
        }}
        initialPhone={userPhone}
      />
    </section>
  )
}
