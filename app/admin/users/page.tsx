"use client"

import { ProtectedLayout } from "@/components/protected-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Users, Shield, Ban, MoreHorizontal, Search, Phone, AlertCircle, CheckCircle } from "lucide-react"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"

export default function AdminUsersPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [showBanDialog, setShowBanDialog] = useState(false)
  const [selectedUser, setSelectedUser] = useState<any>(null)
  const [banReason, setBanReason] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)
  const [alert, setAlert] = useState<{type: 'success' | 'error', message: string} | null>(null)
  const [users, setUsers] = useState<any[]>([])
  const [totalUsers, setTotalUsers] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [debouncedQuery, setDebouncedQuery] = useState("")

  const loadUsers = useCallback(async (query: string) => {
    if (!session || session.user?.role !== "admin") return

    try {
      setIsLoading(true)
      setError(null)

      const params = new URLSearchParams({ limit: "100" })
      if (query) {
        params.set("search", query)
      }

      const response = await fetch(`/api/admin/users?${params.toString()}`, {
        method: "GET",
        credentials: "include",
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to load users")
      }

      const data = await response.json()
      setUsers(data.data ?? [])
      setTotalUsers(data.pagination?.total ?? (data.data?.length ?? 0))
    } catch (err: any) {
      setError(err.message ?? "Failed to load users")
      setUsers([])
      setTotalUsers(0)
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
    loadUsers(debouncedQuery)
  }, [debouncedQuery, loadUsers])

  const filteredUsers = useMemo(() => users, [users])

  const verifiedCount = useMemo(() => filteredUsers.filter((u) => u.phoneVerified).length, [filteredUsers])
  const activeCount = useMemo(() => filteredUsers.filter((u) => !u.banned).length, [filteredUsers])
  const bannedCount = useMemo(() => filteredUsers.filter((u) => u.banned).length, [filteredUsers])

  const handleBanUser = (user: any) => {
    setSelectedUser(user)
    setShowBanDialog(true)
    setBanReason("")
  }

  const handleUnbanUser = async (userId: string) => {
    try {
      setIsProcessing(true)
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ banned: false }),
      })

      const data = await response.json()

      if (response.ok) {
        setAlert({ type: "success", message: "User unbanned successfully" })
        loadUsers(debouncedQuery)
        setTimeout(() => setAlert(null), 3000)
      } else {
        setAlert({ type: "error", message: data.error || "Failed to unban user" })
        setTimeout(() => setAlert(null), 3000)
      }
    } catch (error) {
      setAlert({ type: "error", message: "An error occurred" })
      setTimeout(() => setAlert(null), 3000)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleConfirmBan = async () => {
    if (!selectedUser) return

    try {
      setIsProcessing(true)
      const response = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          banned: true,
          banReason: banReason || "Violation of terms of service",
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setAlert({ type: "success", message: "User banned successfully" })
        setShowBanDialog(false)
        setSelectedUser(null)
        setBanReason("")
        loadUsers(debouncedQuery)
        setTimeout(() => {
          setAlert(null)
        }, 1000)
      } else {
        setAlert({ type: "error", message: data.error || "Failed to ban user" })
        setTimeout(() => setAlert(null), 3000)
      }
    } catch (error) {
      setAlert({ type: "error", message: "An error occurred" })
      setTimeout(() => setAlert(null), 3000)
    } finally {
      setIsProcessing(false)
    }
  }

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
              Users Management
            </h1>
            <p className="text-muted-foreground">Manage all user accounts</p>
          </div>
          <Button onClick={() => router.push("/admin/dashboard")}>
            ← Back to Dashboard
          </Button>
        </div>

        {/* Alert Messages */}
        {alert && (
          <Alert variant={alert.type === "error" ? "destructive" : "default"} className={alert.type === "success" ? "border-green-500 bg-green-50" : ""}>
            {alert.type === "success" ? (
              <CheckCircle className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertTitle>{alert.type === "success" ? "Success" : "Error"}</AlertTitle>
            <AlertDescription>{alert.message}</AlertDescription>
          </Alert>
        )}

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{isLoading ? "…" : totalUsers}</div>
              <p className="text-xs text-muted-foreground">Total Users</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{isLoading ? "…" : verifiedCount}</div>
              <p className="text-xs text-muted-foreground">Verified Users</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{isLoading ? "…" : activeCount}</div>
              <p className="text-xs text-muted-foreground">Active Users</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{isLoading ? "…" : bannedCount}</div>
              <p className="text-xs text-muted-foreground">Banned Users</p>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search users by name, email, or username..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button variant="outline">Filter</Button>
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Users ({filteredUsers.length})</CardTitle>
            <CardDescription>Manage user accounts and permissions</CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <p className="text-sm text-destructive mb-4">{error}</p>
            )}
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading users…</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Groups</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Total Saved</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-sm text-muted-foreground">
                        No users found.
                      </TableCell>
                    </TableRow>
                  )}
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{user.name}</div>
                          <div className="text-sm text-muted-foreground">{user.email}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {user.phone ? (
                            <>
                              <Phone className="h-4 w-4 text-green-600" />
                              <span>{user.phone}</span>
                              {user.phoneVerified && (
                                <Badge variant="outline" className="text-xs">
                                  <Shield className="h-3 w-3 mr-1" />
                                  Verified
                                </Badge>
                              )}
                            </>
                          ) : (
                            <span className="text-muted-foreground">Not set</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{user.groupsJoined ?? 0}</TableCell>
                      <TableCell>
                        <Badge variant={user.banned ? "destructive" : "default"}>
                          {user.banned ? "Banned" : "Active"}
                        </Badge>
                      </TableCell>
                      <TableCell>${Number(user.totalSaved ?? 0).toFixed(2)}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => router.push(`/admin/users?search=${encodeURIComponent(user.email ?? user.username ?? "")}`)}>
                              View Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem disabled>Reset Password</DropdownMenuItem>
                            {user.banned ? (
                              <DropdownMenuItem 
                                onClick={() => handleUnbanUser(user.id.toString())}
                                className="text-green-600"
                              >
                                <Shield className="h-4 w-4 mr-2" />
                                Unban User
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem 
                                onClick={() => handleBanUser(user)}
                                className="text-red-600"
                              >
                                <Ban className="h-4 w-4 mr-2" />
                                Ban User
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Ban User Dialog */}
        <Dialog open={showBanDialog} onOpenChange={setShowBanDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Ban className="h-5 w-5 text-red-600" />
                Ban User
              </DialogTitle>
              <DialogDescription>
                Are you sure you want to ban {selectedUser?.name}? This action will prevent the user from accessing their account.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="banReason">Reason for Ban (Optional)</Label>
                <Textarea
                  id="banReason"
                  placeholder="Enter the reason for banning this user..."
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  rows={3}
                />
              </div>
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Warning</AlertTitle>
                <AlertDescription>
                  This action will immediately prevent the user from logging in. The ban can be lifted later if needed.
                </AlertDescription>
              </Alert>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setShowBanDialog(false)
                setSelectedUser(null)
                setBanReason("")
              }} disabled={isProcessing}>
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                onClick={handleConfirmBan}
                disabled={isProcessing}
              >
                {isProcessing ? "Banning..." : "Confirm Ban"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedLayout>
  )
}

