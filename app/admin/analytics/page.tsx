"use client"

import { ProtectedLayout } from "@/components/protected-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { TrendingUp, TrendingDown, Users, DollarSign, Activity, ArrowUpRight, ArrowDownRight } from "lucide-react"
import { useSession } from "next-auth/react"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"

export default function AdminAnalyticsPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [analytics, setAnalytics] = useState<{
    revenue: Record<string, number>
    users: Record<string, number>
    groups: Record<string, number>
    topServices: Array<{ name: string; revenue: number; groups: number }>
  } | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!session || session.user?.role !== "admin") return

    let cancelled = false

    async function loadAnalytics() {
      try {
        setIsLoading(true)
        setError(null)
        const response = await fetch("/api/admin/analytics", {
          method: "GET",
          credentials: "include",
        })

        if (!response.ok) {
          const data = await response.json().catch(() => ({}))
          throw new Error(data.error ?? "Failed to load analytics")
        }

        const data = await response.json()
        if (!cancelled) {
          setAnalytics({
            revenue: data.revenue ?? {},
            users: data.users ?? {},
            groups: data.groups ?? {},
            topServices: data.topServices ?? [],
          })
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message ?? "Failed to load analytics")
          setAnalytics(null)
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    loadAnalytics()

    return () => {
      cancelled = true
    }
  }, [session])

  const safeAnalytics = useMemo(() => analytics ?? {
    revenue: { today: 0, yesterday: 0, thisWeek: 0, lastWeek: 0, thisMonth: 0, lastMonth: 0 },
    users: { today: 0, yesterday: 0, thisWeek: 0, lastWeek: 0, thisMonth: 0, lastMonth: 0 },
    groups: { filledToday: 0, filledYesterday: 0, filledThisWeek: 0, filledLastWeek: 0 },
    topServices: [],
  }, [analytics])

  const formatCurrency = (value: number) =>
    Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value ?? 0)

  const calculateChange = (current: number, previous: number) => {
    if (!previous) {
      return { percentage: current === 0 ? "0.0" : "∞", isPositive: current >= 0 }
    }
    const change = ((current - previous) / previous) * 100
    return { percentage: Math.abs(change).toFixed(1), isPositive: change >= 0 }
  }

  const revenueChange = calculateChange(safeAnalytics.revenue.today ?? 0, safeAnalytics.revenue.yesterday ?? 0)
  const userChange = calculateChange(safeAnalytics.users.today ?? 0, safeAnalytics.users.yesterday ?? 0)
  const groupChange = calculateChange(
    safeAnalytics.groups.filledToday ?? 0,
    safeAnalytics.groups.filledYesterday ?? 0
  )

  if (!session || session.user?.role !== "admin") {
    return null
  }

  return (
    <ProtectedLayout>
      <div className="space-y-6 p-4 md:space-y-8 md:p-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <TrendingUp className="h-8 w-8 text-red-600" />
              Analytics & Insights
            </h1>
            <p className="text-muted-foreground">Platform performance and metrics</p>
          </div>
          <Button onClick={() => router.push("/admin/dashboard")}>
            ← Back to Dashboard
          </Button>
        </div>

        {error && (
          <Card className="border-destructive">
            <CardContent className="py-3 text-sm text-destructive">
              {error}
            </CardContent>
          </Card>
        )}

        {/* Revenue Overview */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Today's Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {isLoading ? "…" : formatCurrency(safeAnalytics.revenue.today ?? 0)}
              </div>
              <div className="flex items-center gap-1 text-xs">
                {revenueChange.isPositive ? (
                  <ArrowUpRight className="h-3 w-3 text-green-600" />
                ) : (
                  <ArrowDownRight className="h-3 w-3 text-red-600" />
                )}
                <span className={revenueChange.isPositive ? "text-green-600" : "text-red-600"}>
                  {revenueChange.percentage}% from yesterday
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                This month: {isLoading ? "…" : formatCurrency(safeAnalytics.revenue.thisMonth ?? 0)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">New Users Today</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{isLoading ? "…" : safeAnalytics.users.today ?? 0}</div>
              <div className="flex items-center gap-1 text-xs">
                {userChange.isPositive ? (
                  <ArrowUpRight className="h-3 w-3 text-green-600" />
                ) : (
                  <ArrowDownRight className="h-3 w-3 text-red-600" />
                )}
                <span className={userChange.isPositive ? "text-green-600" : "text-red-600"}>
                  {userChange.percentage}% from yesterday
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                This month: {isLoading ? "…" : safeAnalytics.users.thisMonth ?? 0} users
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Groups Filled Today</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {isLoading ? "…" : safeAnalytics.groups.filledToday ?? 0}
              </div>
              <div className="flex items-center gap-1 text-xs">
                {groupChange.isPositive ? (
                  <ArrowUpRight className="h-3 w-3 text-green-600" />
                ) : (
                  <ArrowDownRight className="h-3 w-3 text-red-600" />
                )}
                <span className={groupChange.isPositive ? "text-green-600" : "text-red-600"}>
                  {groupChange.percentage}% from yesterday
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                This week: {isLoading ? "…" : safeAnalytics.groups.filledThisWeek ?? 0} groups
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Top Services */}
        <Card>
          <CardHeader>
            <CardTitle>Top Performing Services</CardTitle>
            <CardDescription>Revenue and group statistics by service</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {isLoading && <p className="text-sm text-muted-foreground">Loading services…</p>}
              {!isLoading && safeAnalytics.topServices.length === 0 && (
                <p className="text-sm text-muted-foreground">No service analytics available.</p>
              )}
              {!isLoading && safeAnalytics.topServices.map((service, index) => (
                <div key={service.name} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-orange-500 rounded-lg flex items-center justify-center text-white font-bold">
                      #{index + 1}
                    </div>
                    <div>
                      <div className="font-medium">{service.name}</div>
                      <div className="text-sm text-muted-foreground">{service.groups} groups</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold">{formatCurrency(service.revenue ?? 0)}</div>
                    <div className="text-sm text-muted-foreground">Total revenue</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Comparison Cards */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Revenue Comparison</CardTitle>
              <CardDescription>This week vs last week</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm">This Week</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg">{formatCurrency(safeAnalytics.revenue.thisWeek ?? 0)}</span>
                    <Badge variant="secondary" className="bg-green-100 text-green-800">
                      <TrendingUp className="h-3 w-3 mr-1" />
                      {safeAnalytics.revenue.lastWeek
                        ? `${((safeAnalytics.revenue.thisWeek / safeAnalytics.revenue.lastWeek - 1) * 100).toFixed(1)}%`
                        : "N/A"}
                    </Badge>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Last Week</span>
                  <span className="text-muted-foreground">
                    {formatCurrency(safeAnalytics.revenue.lastWeek ?? 0)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>User Growth</CardTitle>
              <CardDescription>This month vs last month</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm">This Month</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg">{safeAnalytics.users.thisMonth ?? 0}</span>
                    <Badge variant="secondary" className="bg-green-100 text-green-800">
                      <TrendingUp className="h-3 w-3 mr-1" />
                      {safeAnalytics.users.lastMonth
                        ? `${((safeAnalytics.users.thisMonth / safeAnalytics.users.lastMonth - 1) * 100).toFixed(1)}%`
                        : "N/A"}
                    </Badge>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Last Month</span>
                  <span className="text-muted-foreground">{safeAnalytics.users.lastMonth ?? 0}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ProtectedLayout>
  )
}

