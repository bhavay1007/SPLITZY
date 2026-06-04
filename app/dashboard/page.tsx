"use client"

import { ProtectedLayout } from "@/components/protected-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Users, CreditCard, TrendingUp, Plus, Shield, Activity, Sparkles, ArrowUpRight, Calendar, ShieldAlert, Phone } from "lucide-react"
import { useSession } from "next-auth/react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { PhoneVerificationModal } from "@/components/phone-verification-modal"
import { NotificationsAlert } from "@/components/notifications-alert"

export default function DashboardPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const isAdmin = session?.user?.role === "admin"
  const [phoneVerified, setPhoneVerified] = useState(false)
  const [userPhone, setUserPhone] = useState("")
  const [showVerificationAlert, setShowVerificationAlert] = useState(false)
  const [showVerificationModal, setShowVerificationModal] = useState(false)
  const [userStats, setUserStats] = useState<{
    activeGroups: number
    monthlySavings: number
    subscriptions: number
    nextPayment: { amount: number; dueDate: string | null } | null
  }>({ activeGroups: 0, monthlySavings: 0, subscriptions: 0, nextPayment: null })
  const [userGroups, setUserGroups] = useState<Array<{
    id: string
    name: string
    type?: string
    members: string
    monthlyPrice: number
    status: string
    paymentStatus?: string
  }>>([])
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [dashboardError, setDashboardError] = useState<string | null>(null)

  useEffect(() => {
    if (session?.user) {
      fetchUserProfile()
      if (!isAdmin) {
        fetchUserDashboard()
      }
    }
  }, [session, isAdmin])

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

  const fetchUserDashboard = async () => {
    try {
      setDashboardLoading(true)
      setDashboardError(null)
      const response = await fetch("/api/dashboard/user")
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data?.error || "Failed to load dashboard")
      }

      const stats = data?.stats ?? {}
      const nextPayment = stats.nextPayment
        ? {
            amount: stats.nextPayment.amount ?? 0,
            dueDate: stats.nextPayment.dueDate ? new Date(stats.nextPayment.dueDate).toISOString() : null,
          }
        : null

      setUserStats({
        activeGroups: stats.activeGroups ?? 0,
        monthlySavings: stats.monthlySavings ?? 0,
        subscriptions: stats.subscriptions ?? 0,
        nextPayment,
      })

      setUserGroups(Array.isArray(data?.groups) ? data.groups : [])
    } catch (error: any) {
      console.error("Error loading dashboard:", error)
      setDashboardError(error?.message ?? "Failed to load dashboard data")
    } finally {
      setDashboardLoading(false)
    }
  }

  const handleJoinGroup = () => {
    if (!phoneVerified) {
      setShowVerificationAlert(true)
    } else {
      // Proceed with joining group
      // This would typically open a group selection modal or navigate to a group page
      console.log("Proceed with joining group")
    }
  }

  return (
    <ProtectedLayout>
      <div className="space-y-6 p-4 md:space-y-8 md:p-6">
        {/* Payment Notifications */}
        {!isAdmin && <NotificationsAlert />}

        {/* Phone Verification Warning for Non-Admin Users */}
        {!isAdmin && !phoneVerified && (
          <Alert variant="destructive" className="border-amber-500 bg-amber-50 dark:bg-amber-950/20">
            <ShieldAlert className="h-5 w-5 text-amber-600" />
            <AlertTitle className="text-amber-900 dark:text-amber-100">Phone Verification Required</AlertTitle>
            <AlertDescription className="text-amber-800 dark:text-amber-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <span className="text-sm sm:text-base">You need to verify your phone number before joining groups.</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push("/profile")}
                  className="w-full sm:w-auto border-amber-600 text-amber-900 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/30 dark:border-amber-500"
                >
                  Verify Now
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {/* Enhanced Header with Gradient Background - Blue-Teal-Emerald Theme */}
        <div className="relative rounded-2xl md:rounded-3xl bg-gradient-to-br from-sky-500 via-cyan-500 to-emerald-500 p-6 md:p-8 text-white overflow-hidden hover-lift transition-smooth">
          <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
          <div className="absolute top-0 right-0 w-32 h-32 md:w-64 md:h-64 bg-white/10 rounded-full -mr-16 -mt-16 md:-mr-32 md:-mt-32" />
          <div className="absolute bottom-0 left-0 w-24 h-24 md:w-48 md:h-48 bg-white/5 rounded-full -ml-12 -mb-12 md:-ml-24 md:-mb-24" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
                <Sparkles className="w-4 h-4 md:w-5 md:h-5" />
              </div>
              <span className="text-xs md:text-sm font-medium opacity-90 bg-white/10 px-2 py-1 md:px-3 rounded-full backdrop-blur-sm">
                {isAdmin ? "Administrator" : "Welcome back"}
              </span>
            </div>
            <h1 className="text-2xl md:text-4xl lg:text-5xl font-bold mb-3 bg-gradient-to-r from-white to-white/80 bg-clip-text text-transparent">
              {isAdmin ? "Admin Dashboard" : `Hi, ${session?.user?.name || "User"}! 👋`}
            </h1>
            <p className="text-sm md:text-lg opacity-90 max-w-2xl leading-relaxed">
              {isAdmin 
                ? "Manage the platform, monitor users, and track revenue performance" 
                : "Track your savings, manage subscriptions, and discover new group opportunities"}
            </p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {isAdmin ? (
            <>
              <Card className="relative overflow-hidden group hover-lift transition-smooth card-modern dark:card-modern-dark border-sky-200/50 dark:border-sky-800/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-sky-500/20 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Total Users</CardTitle>
                  <div className="p-2 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
                    <Users className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="relative z-10">
                  <div className="text-3xl font-bold text-gradient-primary">248</div>
                  <div className="flex items-center gap-1 mt-2">
                    <ArrowUpRight className="h-4 w-4 text-emerald-500 group-hover:scale-110 transition-transform" />
                    <p className="text-sm text-emerald-600 font-medium">+12 this month</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="relative overflow-hidden group hover-lift transition-smooth card-modern dark:card-modern-dark border-cyan-200/50 dark:border-cyan-800/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-cyan-500/20 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Active Groups</CardTitle>
                  <div className="p-2 bg-gradient-to-br from-cyan-500 to-emerald-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
                    <Activity className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="relative z-10">
                  <div className="text-3xl font-bold text-gradient-secondary">47</div>
                  <div className="flex items-center gap-1 mt-2">
                    <ArrowUpRight className="h-4 w-4 text-emerald-500 group-hover:scale-110 transition-transform" />
                    <p className="text-sm text-emerald-600 font-medium">+5 this month</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="relative overflow-hidden group hover-lift transition-smooth card-modern dark:card-modern-dark border-emerald-200/50 dark:border-emerald-800/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-emerald-500/20 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Total Revenue</CardTitle>
                  <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
                    <TrendingUp className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="relative z-10">
                  <div className="text-3xl font-bold text-gradient-accent">$12,450</div>
                  <div className="flex items-center gap-1 mt-2">
                    <ArrowUpRight className="h-4 w-4 text-emerald-500 group-hover:scale-110 transition-transform" />
                    <p className="text-sm text-emerald-600 font-medium">+18% growth</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="relative overflow-hidden group hover-lift transition-smooth card-modern dark:card-modern-dark border-teal-200/50 dark:border-teal-800/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-teal-500/20 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">User Savings</CardTitle>
                  <div className="p-2 bg-gradient-to-br from-teal-500 to-emerald-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
                    <CreditCard className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="relative z-10">
                  <div className="text-3xl font-bold text-gradient-accent">$8,750</div>
                  <p className="text-sm text-muted-foreground mt-2">Total saved this month</p>
                </CardContent>
              </Card>
            </>
          ) : (
            <>
              <Card className="relative overflow-hidden group hover-lift transition-smooth card-modern dark:card-modern-dark border-sky-200/50 dark:border-sky-800/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-sky-500/20 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Active Groups</CardTitle>
                  <div className="p-2 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
                    <Users className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="relative z-10">
                <div className="text-3xl font-bold text-gradient-primary">
                  {dashboardLoading ? "…" : userStats.activeGroups}
                </div>
                </CardContent>
              </Card>
              <Card className="relative overflow-hidden group hover-lift transition-smooth card-modern dark:card-modern-dark border-emerald-200/50 dark:border-emerald-800/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-emerald-500/20 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Monthly Savings</CardTitle>
                  <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
                    <TrendingUp className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="relative z-10">
                <div className="text-3xl font-bold text-gradient-accent">
                  {dashboardLoading ? "…" : `$${userStats.monthlySavings.toFixed(2)}`}
                </div>
                </CardContent>
              </Card>
              <Card className="relative overflow-hidden group hover-lift transition-smooth card-modern dark:card-modern-dark border-cyan-200/50 dark:border-cyan-800/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-cyan-500/20 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Subscriptions</CardTitle>
                  <div className="p-2 bg-gradient-to-br from-cyan-500 to-emerald-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
                    <CreditCard className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="relative z-10">
                <div className="text-3xl font-bold text-gradient-secondary">
                  {dashboardLoading ? "…" : userStats.subscriptions}
                </div>
                <p className="text-sm text-muted-foreground mt-2">Active memberships</p>
                </CardContent>
              </Card>
              <Card className="relative overflow-hidden group hover-lift transition-smooth card-modern dark:card-modern-dark border-teal-200/50 dark:border-teal-800/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-teal-500/20 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Next Payment</CardTitle>
                  <div className="p-2 bg-gradient-to-br from-teal-500 to-emerald-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
                    <Calendar className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="relative z-10">
                {dashboardLoading ? (
                  <div className="text-3xl font-bold text-gradient-accent">…</div>
                ) : userStats.nextPayment ? (
                  <>
                    <div className="text-3xl font-bold text-gradient-accent">
                      ${userStats.nextPayment.amount.toFixed(2)}
                    </div>
                    <p className="text-sm text-muted-foreground mt-2">
                      Due {userStats.nextPayment.dueDate ? `on ${new Date(userStats.nextPayment.dueDate).toLocaleDateString()}` : "soon"}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-3xl font-bold text-gradient-accent">$0.00</div>
                    <p className="text-sm text-muted-foreground mt-2">No upcoming payments</p>
                  </>
                )}
                </CardContent>
              </Card>
            </>
          )}
        </div>

        {/* Main Content */}
        {isAdmin ? (
          <div className="grid gap-4 sm:gap-6 grid-cols-1 lg:grid-cols-2">
            {/* Recent Users */}
          <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Recent Users</CardTitle>
                    <CardDescription>Latest registered users</CardDescription>
                  </div>
                </div>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <span className="text-blue-600 font-semibold">JD</span>
                      </div>
                      <div>
                        <p className="font-medium">John Doe</p>
                        <p className="text-sm text-muted-foreground">john@example.com</p>
                      </div>
                    </div>
                    <Badge variant="secondary">User</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                        <span className="text-green-600 font-semibold">AS</span>
                      </div>
                      <div>
                        <p className="font-medium">Alice Smith</p>
                        <p className="text-sm text-muted-foreground">alice@example.com</p>
                      </div>
                    </div>
                    <Badge variant="secondary">User</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                        <span className="text-purple-600 font-semibold">BJ</span>
                      </div>
                      <div>
                        <p className="font-medium">Bob Johnson</p>
                        <p className="text-sm text-muted-foreground">bob@example.com</p>
                      </div>
                    </div>
                    <Badge>Admin</Badge>
                  </div>
                </div>
            </CardContent>
          </Card>

            {/* Platform Statistics */}
          <Card>
              <CardHeader>
                <CardTitle>Platform Statistics</CardTitle>
                <CardDescription>Overview of platform metrics</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="text-sm text-muted-foreground">Total Groups Created</p>
                      <p className="text-2xl font-bold">124</p>
                    </div>
                    <Activity className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="text-sm text-muted-foreground">Active Subscriptions</p>
                      <p className="text-2xl font-bold">387</p>
                    </div>
                    <CreditCard className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="text-sm text-muted-foreground">Average Group Size</p>
                      <p className="text-2xl font-bold">4.2</p>
                    </div>
                    <Users className="h-8 w-8 text-muted-foreground" />
                  </div>
                </div>
            </CardContent>
          </Card>
        </div>
        ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle>Your Groups</CardTitle>
                <CardDescription>Manage your active group memberships</CardDescription>
              </div>
              <Button onClick={handleJoinGroup} className="w-full sm:w-auto">
                <Plus className="h-4 w-4 mr-2" />
                Join Group
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {dashboardLoading ? (
                <p className="text-sm text-muted-foreground">Loading your groups…</p>
              ) : userGroups.length === 0 ? (
                <p className="text-sm text-muted-foreground">You haven’t joined any groups yet.</p>
              ) : (
                userGroups.map((group) => (
                  <div key={group.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-4">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0 uppercase font-semibold text-primary">
                        {group.name?.[0] ?? "G"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-medium text-sm sm:text-base">{group.name}</h3>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          {group.members} members • ${group.monthlyPrice.toFixed(2)}/month
                        </p>
                      </div>
                    </div>
                    <Badge variant={group.status === "active" ? "secondary" : group.status === "pending" ? "outline" : "default"} className="w-fit capitalize">
                      {group.status}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
        )}
      </div>

      {/* Verification Required Dialog */}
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
    </ProtectedLayout>
  )
}
