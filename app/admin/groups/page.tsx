"use client"

import { ProtectedLayout } from "@/components/protected-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Users, DollarSign, Search, Eye, X, Shield } from "lucide-react"
import { useSession } from "next-auth/react"
import { useCallback, useEffect, useMemo, useState } from "react"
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
} from "@/components/ui/dialog"

export default function AdminGroupsPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [groups, setGroups] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null)
  const [selectedGroup, setSelectedGroup] = useState<any>(null)
  const [showGroupDialog, setShowGroupDialog] = useState(false)
  const [groupDetailsLoading, setGroupDetailsLoading] = useState(false)
  const [updatingGroupId, setUpdatingGroupId] = useState<string | null>(null)
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null)

  const loadGroups = useCallback(async (query: string) => {
    if (!session || session.user?.role !== "admin") return

    try {
      setIsLoading(true)
      setError(null)
      const params = new URLSearchParams({ limit: "100" })
      if (query) {
        params.set("search", query)
      }
      const response = await fetch(`/api/admin/groups?${params.toString()}`, {
        method: "GET",
        credentials: "include",
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to load groups")
      }

      const data = await response.json()
      setGroups(data.data ?? [])
    } catch (err: any) {
      setGroups([])
      setError(err.message ?? "Failed to load groups")
    } finally {
      setIsLoading(false)
    }
  }, [session])

  useEffect(() => {
    const handle = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim())
    }, 400)

    return () => clearTimeout(handle)
  }, [searchQuery])

  useEffect(() => {
    loadGroups(debouncedQuery)
  }, [debouncedQuery, loadGroups])

  const filteredGroups = useMemo(() => groups, [groups])

  const paidRevenueTotal = useMemo(
    () => filteredGroups.reduce((acc, group) => acc + (group.revenue ?? 0), 0),
    [filteredGroups]
  )

  const statusVariant = (status: string) => {
    switch (status) {
      case "active":
        return "default"
      case "awaiting_activation":
        return "secondary"
      case "completed":
        return "outline"
      case "cancelled":
        return "destructive"
      default:
        return "secondary"
    }
  }

  const handleViewGroup = useCallback(
    async (groupId: string) => {
      setShowGroupDialog(true)
      setGroupDetailsLoading(true)
      try {
        const response = await fetch(`/api/admin/groups/${groupId}`, {
          method: "GET",
          credentials: "include",
        })

        if (!response.ok) {
          const data = await response.json().catch(() => ({}))
          throw new Error(data.error ?? "Failed to load group")
        }

        const data = await response.json()
        setSelectedGroup(data.data)
      } catch (err: any) {
        setAlert({ type: "error", message: err.message ?? "Failed to load group" })
        setShowGroupDialog(false)
        setTimeout(() => setAlert(null), 3000)
      } finally {
        setGroupDetailsLoading(false)
      }
    },
    []
  )

  const handleUpdateGroupStatus = useCallback(
    async (groupId: string, status: string) => {
      try {
        setUpdatingGroupId(groupId)
        const response = await fetch(`/api/admin/groups/${groupId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ status }),
        })

        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.error ?? "Failed to update group")
        }

        setAlert({ type: "success", message: data.message ?? "Group updated successfully" })
        loadGroups(debouncedQuery)
        setTimeout(() => setAlert(null), 3000)
      } catch (err: any) {
        setAlert({ type: "error", message: err.message ?? "Failed to update group" })
        setTimeout(() => setAlert(null), 4000)
      } finally {
        setUpdatingGroupId(null)
      }
    },
    [debouncedQuery, loadGroups]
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
              <Users className="h-8 w-8 text-red-600" />
              Groups Management
            </h1>
            <p className="text-muted-foreground">Manage all subscription groups</p>
          </div>
          <Button onClick={() => router.push("/admin/dashboard")}>
            ← Back to Dashboard
          </Button>
        </div>

        {/* Search and Filters */}
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="flex gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search groups by service..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button variant="outline" disabled>Filter</Button>
              <Button variant="outline" disabled>Create New Group</Button>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span>Total groups: {filteredGroups.length}</span>
              <span>Revenue collected: ${paidRevenueTotal.toFixed(2)}</span>
            </div>
          </CardContent>
        </Card>

        {alert && (
          <Card className={alert.type === "error" ? "border-destructive" : "border-green-500"}>
            <CardContent className="py-3 text-sm">
              {alert.message}
            </CardContent>
          </Card>
        )}

        {/* Groups Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Groups ({filteredGroups.length})</CardTitle>
            <CardDescription>Active, awaiting activation, and pending subscription groups</CardDescription>
          </CardHeader>
          <CardContent>
            {error && <p className="text-sm text-destructive mb-4">{error}</p>}
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading groups…</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service</TableHead>
                    <TableHead>Members</TableHead>
                    <TableHead>Progress</TableHead>
                    <TableHead>Revenue</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredGroups.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-sm text-muted-foreground">
                        No groups found.
                      </TableCell>
                    </TableRow>
                  )}
                  {filteredGroups.map((group) => (
                    <TableRow key={group.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{group.plan?.service ?? group.planSnapshot?.service ?? "Unknown Service"}</div>
                          <div className="text-sm text-muted-foreground">{group.plan?.type ?? group.planSnapshot?.type ?? "—"}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          <span>
                            {group.membersCount ?? 0}/{group.maxMembers ?? 0}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-full bg-secondary h-2 rounded-full overflow-hidden max-w-[100px]">
                            <div
                              className="h-full bg-gradient-to-r from-red-500 to-orange-500"
                              style={{ width: `${group.progress ?? 0}%` }}
                            />
                          </div>
                          <span className="text-sm">{group.progress ?? 0}%</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <DollarSign className="h-4 w-4 text-green-600" />
                          <span className="font-medium">${Number(group.revenue ?? 0).toFixed(2)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(group.status)} className="capitalize">
                          {group.status?.replace("_", " ") ?? "pending_payment"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => handleViewGroup(group.id)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {group.status === "awaiting_activation" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleUpdateGroupStatus(group.id, "active")}
                              disabled={updatingGroupId === group.id}
                            >
                              <Shield className="h-4 w-4 text-green-600" />
                            </Button>
                          )}
                          {group.status !== "cancelled" && (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              className="hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
                              onClick={() => handleUpdateGroupStatus(group.id, "cancelled")}
                              disabled={updatingGroupId === group.id}
                            >
                              <X className="h-4 w-4 text-red-600 dark:text-red-400" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Dialog open={showGroupDialog} onOpenChange={setShowGroupDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Group Details</DialogTitle>
              <DialogDescription>
                Detailed information about {selectedGroup?.plan?.service ?? selectedGroup?.planSnapshot?.service ?? "this group"}
              </DialogDescription>
            </DialogHeader>
            {groupDetailsLoading ? (
              <p className="text-sm text-muted-foreground">Loading group details…</p>
            ) : selectedGroup ? (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Service</p>
                    <p className="text-sm">{selectedGroup.plan?.service ?? selectedGroup.planSnapshot?.service}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Type</p>
                    <p className="text-sm">{selectedGroup.plan?.type ?? selectedGroup.planSnapshot?.type ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Status</p>
                    <Badge variant={statusVariant(selectedGroup.status)} className="capitalize">
                      {selectedGroup.status?.replace("_", " ")}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Members</p>
                    <p className="text-sm">
                      {(selectedGroup.members?.length ?? 0)}/{selectedGroup.planSnapshot?.maxMembers ?? 0} members
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Revenue</p>
                    <p className="text-sm font-semibold">${Number(selectedGroup.revenue ?? 0).toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Cycle</p>
                    <p className="text-sm">{selectedGroup.cycle ?? 1}</p>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">Members</p>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
                    {(selectedGroup.members ?? []).length === 0 && (
                      <p className="text-sm text-muted-foreground">No members assigned yet.</p>
                    )}
                    {(selectedGroup.members ?? []).map((member: any) => (
                      <div key={member.id} className="p-3 border rounded-lg space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-medium">{member.user?.name ?? member.name ?? "Unknown member"}</p>
                            <p className="text-xs text-muted-foreground">{member.user?.email ?? member.email ?? "No email"}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={member.paymentStatus === "paid" ? "default" : "secondary"} className="capitalize">
                              {member.paymentStatus ?? "pending"}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              disabled={removingMemberId === member.id}
                              onClick={async () => {
                                if (!selectedGroup?.id) return
                                try {
                                  setRemovingMemberId(member.id)
                                  const response = await fetch(`/api/admin/memberships/${member.id}`, {
                                    method: "PUT",
                                    headers: { "Content-Type": "application/json" },
                                    credentials: "include",
                                    body: JSON.stringify({ groupId: null }),
                                  })

                                  const data = await response.json()
                                  if (!response.ok) {
                                    throw new Error(data.error ?? "Failed to remove member")
                                  }

                                  setAlert({ type: "success", message: "Member removed from group" })
                                  await loadGroups(debouncedQuery)
                                  await handleViewGroup(selectedGroup.id)
                                  setTimeout(() => setAlert(null), 3000)
                                } catch (err: any) {
                                  setAlert({ type: "error", message: err.message ?? "Failed to remove member" })
                                  setTimeout(() => setAlert(null), 4000)
                                } finally {
                                  setRemovingMemberId(null)
                                }
                              }}
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>Status: {member.status}</span>
                          {member.joinedAt && <span>Joined: {new Date(member.joinedAt).toLocaleDateString()}</span>}
                          {member.paidAt && <span>Paid: {new Date(member.paidAt).toLocaleDateString()}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Select a group to view details.</p>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedLayout>
  )
}

