"use client"

import { ProtectedLayout } from "@/components/protected-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Search, Users, Shield, Phone, Mail, Calendar, CreditCard, Eye } from "lucide-react"
import { useSession } from "next-auth/react"
import { useState } from "react"
import { useRouter } from "next/navigation"

export default function AdminSearchPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<any>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSearch = async () => {
    if (!searchQuery.trim()) return

    setIsSearching(true)
    setError(null)

    try {
      const response = await fetch(`/api/admin/search?query=${encodeURIComponent(searchQuery.trim())}`, {
        method: "GET",
        credentials: "include",
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error ?? "Search failed")
      }

      const data = await response.json()
      setSearchResults({
        users: data.users ?? [],
        groups: data.groups ?? [],
        query: data.query ?? searchQuery,
      })
    } catch (err: any) {
      setError(err.message ?? "Search failed")
      setSearchResults(null)
    } finally {
      setIsSearching(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch()
    }
  }

  if (!session || session.user?.role !== "admin") {
    return null
  }

  return (
    <ProtectedLayout>
      <div className="space-y-6 p-4 md:space-y-8 md:p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Search className="h-8 w-8 text-red-600" />
              Global Search
            </h1>
            <p className="text-muted-foreground">Search for users and groups by ID, name, email, or username</p>
          </div>
          <Button onClick={() => router.push("/admin/dashboard")}>
            ← Back to Dashboard
          </Button>
        </div>

        {/* Search Bar */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="Enter User ID, Group ID, name, email, username, or service name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="pl-10 text-base"
                  disabled={isSearching}
                />
              </div>
              <Button onClick={handleSearch} disabled={isSearching || !searchQuery.trim()}>
                {isSearching ? "Searching..." : "Search"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Tip: You can search by ID, name, email, username, or service name
            </p>
          </CardContent>
        </Card>

        {/* Search Results */}
        {searchResults && (
          <div className="space-y-6">
            {/* User Results */}
            {searchResults.users.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>User Results ({searchResults.users.length})</CardTitle>
                  <CardDescription>Matching users for "{searchResults.query}"</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {searchResults.users.map((user: any) => (
                    <Card key={user.id} className="border-2">
                      <CardContent className="pt-6">
                        <div className="grid gap-6 md:grid-cols-2">
                          {/* Left Column */}
                          <div className="space-y-4">
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">User ID</p>
                              <p className="font-mono text-sm">{user.id}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-2">
                                <Users className="h-4 w-4" />
                                Name
                              </p>
                              <p className="text-lg font-semibold">{user.name}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-2">
                                Username
                              </p>
                              <p className="font-mono">@{user.username}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-2">
                                <Mail className="h-4 w-4" />
                                Email
                              </p>
                              <p>{user.email}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-2">
                                <Phone className="h-4 w-4" />
                                Phone
                              </p>
                              <div className="flex items-center gap-2">
                                <p>{user.phone}</p>
                                {user.phoneVerified && (
                                  <Badge variant="outline" className="text-xs">
                                    <Shield className="h-3 w-3 mr-1" />
                                    Verified
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Right Column */}
                          <div className="space-y-4">
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-2">
                                <CreditCard className="h-4 w-4" />
                                Total Saved
                              </p>
                              <p className="text-2xl font-bold text-green-600">${Number(user.totalSaved ?? 0).toFixed(2)}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-2">
                                <Users className="h-4 w-4" />
                                Groups Joined
                              </p>
                              <p className="text-lg">{user.groupsJoined ?? 0} groups</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-2">
                                <Calendar className="h-4 w-4" />
                                Joined
                              </p>
                              <p>{user.joinedDate ? new Date(user.joinedDate).toLocaleDateString() : "—"}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Status</p>
                              <Badge variant={user.status === "Banned" ? "destructive" : "default"}>
                                {user.status ?? "Active"}
                              </Badge>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Last Updated</p>
                              <p className="text-sm">
                                {user.lastUpdated ? new Date(user.lastUpdated).toLocaleString() : "—"}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 pt-4 border-t flex gap-2">
                          <Button variant="outline" className="flex-1" onClick={() => router.push(`/admin/users?search=${encodeURIComponent(user.email ?? user.username ?? "")}`)}>
                            <Eye className="h-4 w-4 mr-2" />
                            View Full Profile
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Group Results */}
            {searchResults.groups.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Group Results ({searchResults.groups.length})</CardTitle>
                  <CardDescription>Matching groups for "{searchResults.query}"</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {searchResults.groups.map((group: any) => (
                    <Card key={group.id} className="border-2">
                      <CardContent className="pt-6">
                        <div className="grid gap-6 md:grid-cols-2">
                          {/* Left Column */}
                          <div className="space-y-4">
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Group ID</p>
                              <p className="font-mono text-sm">{group.id}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Service</p>
                              <p className="text-lg font-semibold">{group.service}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Type</p>
                              <p>{group.type}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Members</p>
                              <p className="text-lg">
                                {(group.currentMembers ?? group.members?.length ?? 0)} / {(group.maxMembers ?? group.planSnapshot?.maxMembers ?? 0)}
                              </p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Progress</p>
                              <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-red-500 to-orange-500"
                                  style={{ width: `${group.progress ?? 0}%` }}
                                />
                              </div>
                              <p className="text-sm">{group.progress ?? 0}%</p>
                            </div>
                          </div>

                          {/* Right Column */}
                          <div className="space-y-4">
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Revenue</p>
                              <p className="text-2xl font-bold">${Number(group.revenue ?? 0).toFixed(2)}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Status</p>
                              <Badge variant={group.status === "active" ? "default" : "secondary"} className="capitalize">
                                {group.status?.replace("_", " ") ?? "pending_payment"}
                              </Badge>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-1">Created</p>
                              <p>{group.createdAt ? new Date(group.createdAt).toLocaleString() : "—"}</p>
                            </div>
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-2">Members List</p>
                              <div className="space-y-2 max-h-32 overflow-y-auto">
                                {group.members.map((member: any, idx: number) => (
                                  <div key={idx} className="flex items-center gap-2 text-sm">
                                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                                    <span className="font-medium">{member.name}</span>
                                    <span className="text-muted-foreground">({member.email})</span>
                                    {member.joinedAt && (
                                      <span className="text-xs text-muted-foreground">
                                        · {new Date(member.joinedAt).toLocaleDateString()}
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 pt-4 border-t flex gap-2">
                          <Button variant="outline" className="flex-1" onClick={() => router.push(`/admin/groups?search=${group.id}`)}>
                            <Eye className="h-4 w-4 mr-2" />
                            View Group
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* No Results */}
            {searchResults.users.length === 0 && searchResults.groups.length === 0 && (
              <Card>
                <CardContent className="pt-6 pb-8 text-center">
                  <Search className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No Results Found</h3>
                  <p className="text-sm text-muted-foreground">
                    No users or groups found matching "{searchResults.query}"
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Search Instructions */}
        {!searchResults && (
          <Card>
            <CardHeader>
              <CardTitle>How to Search</CardTitle>
              <CardDescription>Search functionality guide</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h4 className="font-semibold mb-2">Search Users:</h4>
                    <ul className="space-y-1 text-sm text-muted-foreground">
                      <li>• By User ID</li>
                      <li>• By Username</li>
                      <li>• By Email</li>
                      <li>• By Name</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Search Groups:</h4>
                    <ul className="space-y-1 text-sm text-muted-foreground">
                      <li>• By Group ID</li>
                      <li>• By Service Name</li>
                      <li>• By Type</li>
                    </ul>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </ProtectedLayout>
  )
}

