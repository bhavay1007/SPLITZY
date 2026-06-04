"use client"

import { ProtectedLayout } from "@/components/protected-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Users, TrendingUp, DollarSign, Clock, Shield, Activity, Eye, Settings, Search, CreditCard } from "lucide-react"
import { useSession } from "next-auth/react"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"

export default function AdminDashboardPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [showUserDetails, setShowUserDetails] = useState(false)
  const [selectedUser, setSelectedUser] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dashboardData, setDashboardData] = useState<{
    stats: Record<string, any>
    recentUsers: any[]
    activeGroups: any[]
    platformStats?: Record<string, any>
  } | null>(null)

  const stats = useMemo(
    () => (dashboardData?.stats ?? {
      totalUsers: 0,
      newUsersToday: 0,
      activeGroups: 0,
      pendingGroups: 0,
      todayRevenue: 0,
      totalRevenue: 0,
      groupsFilledToday: 0,
    }),
    [dashboardData]
  )

  useEffect(() => {
    if (!session || session.user?.role !== "admin") {
      return
    }

    let cancelled = false
    async function loadDashboard() {
      try {
        setIsLoading(true)
        setError(null)
        const response = await fetch("/api/admin/dashboard", {
          method: "GET",
          credentials: "include",
        })

        if (!response.ok) {
          const data = await response.json().catch(() => ({}))
          throw new Error(data.error ?? "Failed to load dashboard")
        }

        const data = await response.json()
        if (!cancelled) {
          setDashboardData(data)
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message ?? "Failed to load dashboard")
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    loadDashboard()

    return () => {
      cancelled = true
    }
  }, [session])

  const recentUsers = dashboardData?.recentUsers ?? []
  const activeGroups = dashboardData?.activeGroups ?? []
  const platformStats = dashboardData?.platformStats ?? {
    totalGroupsCreated: 0,
    activeSubscriptions: 0,
    completedGroups: 0,
    awaitingActivationGroups: 0,
    averageGroupSize: 0,
  }

  const formatCurrency = (value: number) =>
    Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value ?? 0)

  if (!session || session.user?.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>You must be an admin to access this page.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push("/")}>Go Home</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <ProtectedLayout>
      <div className="space-y-6 p-4 md:space-y-8 md:p-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Shield className="h-8 w-8 text-red-600" />
              Admin Dashboard
            </h1>
            <p className="text-muted-foreground">Welcome back, {session.user?.name}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.push("/admin/search")}>
              <Search className="h-4 w-4 mr-2" />
              Search
            </Button>
            <Button variant="outline" onClick={() => router.push("/admin/settings")}>
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Button>
            <Button variant="outline" onClick={() => router.push("/")}>
              View Site
            </Button>
          </div>
        </div>

        {error && (
          <Card className="border-destructive">
            <CardContent className="py-4">
              <p className="text-sm text-destructive">{error}</p>
            </CardContent>
          </Card>
        )}

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {isLoading ? "…" : Number(stats.totalUsers ?? 0).toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">
                {isLoading ? "Loading…" : `+${stats.newUsersToday ?? 0} today`}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Groups</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{isLoading ? "…" : stats.activeGroups ?? 0}</div>
              <p className="text-xs text-muted-foreground">
                {isLoading ? "Loading…" : `${stats.pendingGroups ?? 0} pending`}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Today's Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {isLoading ? "…" : formatCurrency(stats.todayRevenue ?? 0)}
              </div>
              <p className="text-xs text-muted-foreground">
                {isLoading ? "Loading…" : `Total: ${formatCurrency(stats.totalRevenue ?? 0)}`}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Groups Filled</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{isLoading ? "…" : stats.groupsFilledToday ?? 0}</div>
              <p className="text-xs text-muted-foreground">
                Today
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Active Groups */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Active Groups</CardTitle>
                <CardDescription>Groups currently filling up</CardDescription>
              </div>
              <Button variant="outline" onClick={() => router.push("/admin/groups")}>
                View All Groups
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {isLoading && (
                <p className="text-sm text-muted-foreground">Loading active groups…</p>
              )}
              {!isLoading && activeGroups.length === 0 && (
                <p className="text-sm text-muted-foreground">No active groups yet.</p>
              )}
              {!isLoading && activeGroups.map((group) => (
                <div key={group.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent dark:hover:bg-accent/80 transition-colors">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <Badge variant="secondary">{group.service ?? "Unknown Service"}</Badge>
                      <span className="text-sm text-muted-foreground">({group.members})</span>
                    </div>
                    <div className="mt-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-muted-foreground">Progress</span>
                        <span className="text-xs font-medium">{group.progress ?? 0}%</span>
                      </div>
                      <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-red-500 to-orange-500"
                          style={{ width: `${group.progress ?? 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="text-right ml-4">
                    <div className="text-sm font-medium">{formatCurrency(group.revenue ?? 0)}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {group.timeLeft ? `${group.timeLeft} left` : "Time remaining N/A"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Users */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Recent Users</CardTitle>
                <CardDescription>Latest user registrations</CardDescription>
              </div>
              <Button variant="outline" onClick={() => router.push("/admin/users")}>
                View All Users
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading recent users…</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Groups</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentUsers.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-sm text-muted-foreground">
                        No recent users.
                      </TableCell>
                    </TableRow>
                  )}
                  {recentUsers.map((user, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{user.name}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.createdAt ? new Date(user.createdAt).toLocaleString() : "—"}</TableCell>
                      <TableCell>
                        <Badge variant={user.status === "Banned" ? "destructive" : "secondary"}>
                          {user.status ?? "Active"}
                        </Badge>
                      </TableCell>
                      <TableCell>{user.groupsJoined ?? 0}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedUser(user)
                            setShowUserDetails(true)
                          }}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Platform Statistics */}
        <Card>
          <CardHeader>
            <CardTitle>Platform Statistics</CardTitle>
            <CardDescription>Overview of platform metrics</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading platform statistics…</p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Groups Created</p>
                    <p className="text-2xl font-bold">{platformStats.totalGroupsCreated ?? 0}</p>
                  </div>
                  <Activity className="h-8 w-8 text-muted-foreground" />
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Active Subscriptions</p>
                    <p className="text-2xl font-bold">{platformStats.activeSubscriptions ?? 0}</p>
                  </div>
                  <CreditCard className="h-8 w-8 text-muted-foreground" />
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Completed Groups</p>
                    <p className="text-2xl font-bold">{platformStats.completedGroups ?? 0}</p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-muted-foreground" />
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Awaiting Activation</p>
                    <p className="text-2xl font-bold">{platformStats.awaitingActivationGroups ?? 0}</p>
                  </div>
                  <Clock className="h-8 w-8 text-muted-foreground" />
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">Average Group Size</p>
                    <p className="text-2xl font-bold">
                      {(platformStats.averageGroupSize ?? 0).toFixed(2)}
                    </p>
                  </div>
                  <Users className="h-8 w-8 text-muted-foreground" />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common administrative tasks</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <Button
                variant="outline"
                className="h-auto flex-col items-start p-4"
                onClick={() => router.push("/admin/search")}
              >
                <Search className="h-6 w-6 mb-2" />
                <span className="font-semibold">Search</span>
                <span className="text-xs text-muted-foreground">Search users and groups by ID or name</span>
              </Button>
              <Button
                variant="outline"
                className="h-auto flex-col items-start p-4"
                onClick={() => router.push("/admin/groups")}
              >
                <Activity className="h-6 w-6 mb-2" />
                <span className="font-semibold">Manage Groups</span>
                <span className="text-xs text-muted-foreground">View and manage all subscription groups</span>
              </Button>
              <Button
                variant="outline"
                className="h-auto flex-col items-start p-4"
                onClick={() => router.push("/admin/users")}
              >
                <Users className="h-6 w-6 mb-2" />
                <span className="font-semibold">Manage Users</span>
                <span className="text-xs text-muted-foreground">View and manage all users</span>
              </Button>
              <Button
                variant="outline"
                className="h-auto flex-col items-start p-4"
                onClick={() => router.push("/admin/analytics")}
              >
                <TrendingUp className="h-6 w-6 mb-2" />
                <span className="font-semibold">View Analytics</span>
                <span className="text-xs text-muted-foreground">Platform statistics and insights</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* User Details Dialog */}
        <Dialog open={showUserDetails} onOpenChange={setShowUserDetails}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>User Details</DialogTitle>
              <DialogDescription>
                Detailed information about {selectedUser?.name}
              </DialogDescription>
            </DialogHeader>
            {selectedUser && (
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium">Name</p>
                  <p className="text-sm text-muted-foreground">{selectedUser.name}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Email</p>
                  <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Joined</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedUser.createdAt ? new Date(selectedUser.createdAt).toLocaleString() : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium">Status</p>
                  <Badge variant={selectedUser.status === "Banned" ? "destructive" : "secondary"}>
                    {selectedUser.status ?? "Active"}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium">Groups Joined</p>
                    <p className="text-sm text-muted-foreground">{selectedUser.groupsJoined ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Total Saved</p>
                    <p className="text-sm text-muted-foreground">
                      {formatCurrency(selectedUser.totalSaved ?? 0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Total Spent</p>
                    <p className="text-sm text-muted-foreground">
                      {formatCurrency(selectedUser.totalSpent ?? 0)}
                    </p>
                  </div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowUserDetails(false)}>
                Close
              </Button>
              <Button onClick={() => router.push(`/admin/users?search=${encodeURIComponent(selectedUser?.email ?? "")}`)}>
                View User
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedLayout>
  )
}

