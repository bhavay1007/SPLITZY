"use client"

import type React from "react"

import { ProtectedLayout } from "@/components/protected-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { useSession } from "next-auth/react"
import { useState, useEffect } from "react"
import { AlertCircle, CheckCircle, Upload, ShieldCheck, ShieldAlert, Users, CreditCard, TrendingUp, Plus, Calendar, ArrowUpRight } from "lucide-react"
import { useRouter } from "next/navigation"
import { PhoneVerificationModal } from "@/components/phone-verification-modal"

type ProfileMembership = {
  id: string
  planId: string | null
  service: string
  type: string
  originalPrice: number | null
  groupPrice: number | null
  maxMembers: number | null
  status: "pending" | "active" | "cancelled"
  notificationStatus: "pending" | "notified" | "payment_pending" | "completed"
  joinedAt: string
  notifiedAt?: string | null
  paymentUrl?: string | null
  groupId: string | null
}

type ProfileGroupMember = {
  userId: string
  name: string
  email: string
  membershipId: string
  status: "pending" | "active" | "cancelled"
  notificationStatus: "pending" | "notified" | "payment_pending" | "completed"
  joinedAt: string
  notifiedAt?: string | null
  paymentUrl?: string | null
}

type ProfileGroup = {
  id: string
  planId: string
  planSnapshot: {
    service: string
    type: string
    originalPrice: number
    groupPrice: number
    maxMembers: number
    logo: string
  }
  status: "pending_payment" | "active" | "completed" | "cancelled"
  cycle: number
  members: ProfileGroupMember[]
  createdAt: string
  updatedAt: string
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
})

export default function ProfilePage() {
  const { data: session, update } = useSession()
  const router = useRouter()
  const isAdmin = session?.user?.role === "admin"
  const [isEditing, setIsEditing] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [errors, setErrors] = useState<{ [key: string]: string }>({})
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    bio: "",
    phone: "",
    image: "",
  })
  const [phoneVerified, setPhoneVerified] = useState(false)
  const [showVerificationModal, setShowVerificationModal] = useState(false)
  const [imagePreview, setImagePreview] = useState("")
  const [memberships, setMemberships] = useState<ProfileMembership[]>([])
  const [groups, setGroups] = useState<ProfileGroup[]>([])
  const [groupsLoading, setGroupsLoading] = useState(true)
  const [groupsError, setGroupsError] = useState<string | null>(null)

  const fetchProfile = async () => {
    try {
      const response = await fetch("/api/profile")
      const data = await response.json()

      if (response.ok && data.user) {
        setFormData({
          name: data.user.name || "",
          email: data.user.email || "",
          bio: data.user.bio || "",
          phone: data.user.phone || "",
          image: data.user.image || "",
        })
        setImagePreview(data.user.image || "")
        setPhoneVerified(data.user.phoneVerified || false)
      }
    } catch (error) {
      console.error("Error fetching profile:", error)
    }
  }

  const fetchMembershipsAndGroups = async () => {
    setGroupsError(null)
    setGroupsLoading(true)
    try {
      const response = await fetch("/api/profile/groups")
      const data = await response.json()

      if (response.ok && data.success) {
        setMemberships(data.memberships || [])
        setGroups(data.groups || [])
      } else {
        setGroupsError(data.error || "Unable to load your groups right now.")
      }
    } catch (error) {
      console.error("Error fetching profile groups:", error)
      setGroupsError("Unable to load your groups right now.")
    } finally {
      setGroupsLoading(false)
    }
  }

  const activeGroups = groups.filter((group) => group.status === "pending_payment" || group.status === "active")
  const totalActiveGroups = activeGroups.length
  const totalSubscriptions = memberships.filter((membership) => membership.status !== "cancelled").length
  const monthlySavings = activeGroups.reduce((sum, group) => {
    const original = group.planSnapshot.originalPrice ?? 0
    const groupPrice = group.planSnapshot.groupPrice ?? 0
    const savings = original - groupPrice
    return sum + (savings > 0 ? savings : 0)
  }, 0)
  const nextPaymentAmount = activeGroups.reduce((sum, group) => sum + (group.planSnapshot.groupPrice ?? 0), 0)
  const pendingRequests = memberships.filter((membership) => !membership.groupId)

  const getGroupStatusBadge = (status: ProfileGroup["status"]) => {
    switch (status) {
      case "active":
        return { variant: "default" as const, label: "Active" }
      case "pending_payment":
        return { variant: "secondary" as const, label: "Payment Pending" }
      case "completed":
        return { variant: "outline" as const, label: "Completed" }
      case "cancelled":
        return { variant: "destructive" as const, label: "Cancelled" }
      default:
        return { variant: "secondary" as const, label: status }
    }
  }

  const getMembershipStatusBadge = (status: ProfileMembership["notificationStatus"]) => {
    switch (status) {
      case "pending":
        return { variant: "outline" as const, label: "Waiting for members" }
      case "notified":
        return { variant: "secondary" as const, label: "Payment required" }
      case "payment_pending":
        return { variant: "default" as const, label: "Payment pending" }
      case "completed":
        return { variant: "default" as const, label: "Completed" }
      default:
        return { variant: "outline" as const, label: status }
    }
  }

  const formatDate = (value?: string | null) => {
    if (!value) return ""
    try {
      return new Date(value).toLocaleDateString()
    } catch {
      return ""
    }
  }

  useEffect(() => {
    if (session?.user) {
      fetchProfile()
      fetchMembershipsAndGroups()
    }
  }, [session])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
    // Clear error for this field
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }))
    }
    // Update image preview when URL changes
    if (name === "image") {
      setImagePreview(value)
    }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.type.startsWith("image/")) {
      setErrors((prev) => ({ ...prev, image: "Please select an image file" }))
      return
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, image: "Image size must be less than 5MB" }))
      return
    }

    // Convert to base64
    const reader = new FileReader()
    reader.onloadend = () => {
      const base64String = reader.result as string
      setFormData((prev) => ({
        ...prev,
        image: base64String,
      }))
      setImagePreview(base64String)
      if (errors.image) {
        setErrors((prev) => ({ ...prev, image: "" }))
      }
    }
    reader.readAsDataURL(file)
  }

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {}

    // Name validation
    if (!formData.name || formData.name.trim().length < 2) {
      newErrors.name = "Name must be at least 2 characters"
    }

    // Email validation
    const emailRegex = /^\S+@\S+\.\S+$/
    if (!formData.email || !emailRegex.test(formData.email)) {
      newErrors.email = "Please enter a valid email"
    }

    // Phone validation (optional) - more flexible
    if (formData.phone && formData.phone.trim() !== '') {
      const cleanPhone = formData.phone.replace(/[\s\-\(\)]/g, '')
      if (!/^[\+]?[1-9][\d]{0,15}$/.test(cleanPhone)) {
        newErrors.phone = "Please enter a valid phone number"
      }
    }

    // Bio validation (optional)
    if (formData.bio && formData.bio.length > 500) {
      newErrors.bio = "Bio cannot exceed 500 characters"
    }

    // Image URL validation (optional) - skip validation for base64 data URLs
    if (formData.image && formData.image.trim() !== '' && !formData.image.startsWith('data:')) {
      try {
        new URL(formData.image)
      } catch {
        newErrors.image = "Please enter a valid URL"
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSave = async () => {
    setError("")
    setSuccess("")

    if (!validateForm()) {
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      })

      // Parse response - handle both JSON and text responses
      let data;
      try {
        data = await response.json()
      } catch (parseError) {
        // If JSON parsing fails, try to get text
        const text = await response.text()
        console.error("Failed to parse JSON response:", text)
        setError("Failed to update profile. Please try again.")
        setIsLoading(false)
        return
      }

      if (!response.ok) {
        // Handle validation errors with field details
        if (data.details && Array.isArray(data.details)) {
          const serverErrors: { [key: string]: string } = {}
          data.details.forEach((error: { field: string; message: string }) => {
            serverErrors[error.field] = error.message
          })
          setErrors(serverErrors)
          
          // Also show main error message
          if (data.error) {
            setError(data.error)
          }
        } else {
          // Show error message and details if available
          let errorMessage = data.error || "Failed to update profile"
          if (data.details && typeof data.details === 'string') {
            errorMessage = `${errorMessage}. ${data.details}`
          }
          
          // Check if it's a phone number error
          if (errorMessage.includes('phone') || errorMessage.includes('Phone')) {
            setErrors({ phone: errorMessage })
          }
          
          setError(errorMessage)
        }
        setIsLoading(false)
        return
      }

      setSuccess("Profile updated successfully!")
      setIsEditing(false)

      // Update session with new data
      // Only update image in session if it's a URL (not base64) to avoid cookie size issues
      // Base64 images are stored in DB but not in session cookies
      const sessionImage = formData.image.startsWith('data:') 
        ? session?.user?.image || formData.image 
        : formData.image
        
      await update({
        name: formData.name,
        email: formData.email,
        image: sessionImage,
      })
      setImagePreview(formData.image)
      
      // Trigger event to update header avatar
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('profile-updated'))
      }
    } catch (error: any) {
      console.error("Update profile error:", error)
      // Only show generic error for network/fetch errors
      // API errors should have been handled above
      if (error instanceof TypeError && error.message?.includes('fetch')) {
        setError("Network error. Please check your connection and try again.")
      } else {
        setError(error.message || "An unexpected error occurred. Please try again.")
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancel = () => {
    setIsEditing(false)
    setErrors({})
    setError("")
    setSuccess("")
    fetchProfile()
  }

  return (
    <ProtectedLayout>
      <div className="space-y-6 p-4 md:space-y-8 md:p-6">
        {/* Header with Edit Profile Button */}
        <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Profile</h1>
          <p className="text-muted-foreground">Manage your account information</p>
          </div>
          {!isEditing && (
            <Button onClick={() => setIsEditing(true)}>
              <Upload className="h-4 w-4 mr-2" />
              Edit Profile
            </Button>
          )}
        </div>

        {/* Alerts */}
        {success && (
          <Alert className="border-green-500 bg-green-50">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-600">{success}</AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Profile Picture */}
          <Card>
            <CardHeader>
              <CardTitle>Profile Picture</CardTitle>
              <CardDescription>Update your profile photo</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-center">
                <Avatar className="w-24 h-24">
                  <AvatarImage src={imagePreview || formData.image || session?.user?.image || ""} />
                  <AvatarFallback className="text-lg">
                    {formData.name?.charAt(0) || session?.user?.name?.charAt(0) || "U"}
                  </AvatarFallback>
                </Avatar>
              </div>
              {isEditing && (
                <div className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="image-url">Image URL</Label>
                  <Input
                      id="image-url"
                    name="image"
                    type="url"
                    placeholder="https://example.com/image.jpg"
                      value={formData.image.startsWith("data:") ? "" : formData.image}
                    onChange={handleInputChange}
                    className={errors.image ? "border-red-500" : ""}
                  />
                    {errors.image && !errors.image.includes("file") && <p className="text-sm text-red-500">{errors.image}</p>}
                  </div>
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">Or</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="image-file">Upload from Device</Label>
                    <Input
                      id="image-file"
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className={errors.image && errors.image.includes("file") ? "border-red-500" : ""}
                    />
                    {errors.image && errors.image.includes("file") && <p className="text-sm text-red-500">{errors.image}</p>}
                    <p className="text-xs text-muted-foreground">Max size: 5MB. Supported formats: JPG, PNG, GIF</p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Badge variant={session?.user?.role === "admin" ? "default" : "secondary"}>
                  {session?.user?.role === "admin" ? "Admin" : "User"}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Profile Information */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Personal Information</CardTitle>
                  <CardDescription>Update your personal details</CardDescription>
                </div>
                {isEditing && (
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      onClick={handleCancel} 
                      disabled={isLoading}
                      className="hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 border-slate-300 dark:border-slate-600"
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleSave} disabled={isLoading}>
                      {isLoading ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    disabled={!isEditing}
                    className={errors.name ? "border-red-500" : ""}
                  />
                  {errors.name && <p className="text-sm text-red-500">{errors.name}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    disabled={!isEditing}
                    className={errors.email ? "border-red-500" : ""}
                  />
                  {errors.email && <p className="text-sm text-red-500">{errors.email}</p>}
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="phone">Phone Number</Label>
                  {formData.phone && (
                    <div className="flex items-center gap-2">
                      {phoneVerified ? (
                        <Badge className="bg-green-500 hover:bg-green-600 flex items-center gap-1">
                          <ShieldCheck className="h-3 w-3" />
                          Verified
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="flex items-center gap-1">
                          <ShieldAlert className="h-3 w-3" />
                          Not Verified
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    disabled={!isEditing}
                    placeholder="Enter your phone number (e.g., +1234567890)"
                    className={errors.phone ? "border-red-500" : ""}
                  />
                  {formData.phone && !phoneVerified && !isEditing && (
                    <Button
                      onClick={() => setShowVerificationModal(true)}
                      variant="outline"
                      className="shrink-0"
                    >
                      Verify
                    </Button>
                  )}
                </div>
                {errors.phone && <p className="text-sm text-red-500">{errors.phone}</p>}
                {!phoneVerified && formData.phone && (
                  <p className="text-sm text-amber-600 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    Phone verification required to join groups
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="bio">Bio</Label>
                <Textarea
                  id="bio"
                  name="bio"
                  value={formData.bio}
                  onChange={handleInputChange}
                  disabled={!isEditing}
                  placeholder="Tell us about yourself"
                  rows={3}
                  className={errors.bio ? "border-red-500" : ""}
                />
                {errors.bio && <p className="text-sm text-red-500">{errors.bio}</p>}
                <p className="text-xs text-muted-foreground">{formData.bio.length}/500 characters</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Dashboard Stats - Only show for non-admin users */}
        {!isAdmin && (
          <>
            {/* Stats Cards */}
            <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="relative overflow-hidden group hover-lift transition-smooth card-modern dark:card-modern-dark border-sky-200/50 dark:border-sky-800/50">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-sky-500/20 to-transparent rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
                  <CardTitle className="text-sm font-semibold text-muted-foreground">Active Groups</CardTitle>
                  <div className="p-2 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-xl group-hover:rotate-12 transition-transform shadow-lg">
                    <Users className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="relative z-10">
                  <div className="text-3xl font-bold text-gradient-primary">{totalActiveGroups}</div>
                  <div className="flex items-center gap-1 mt-2">
                    <ArrowUpRight className="h-4 w-4 text-emerald-500 group-hover:scale-110 transition-transform" />
                    <p className="text-sm text-emerald-600 font-medium">
                      {totalActiveGroups === 0 ? "No active groups yet" : "Live plans you’re part of"}
                    </p>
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
                    {currencyFormatter.format(monthlySavings)}
                  </div>
                  <div className="flex items-center gap-1 mt-2">
                    <ArrowUpRight className="h-4 w-4 text-emerald-500 group-hover:scale-110 transition-transform" />
                    <p className="text-sm text-emerald-600 font-medium">
                      Based on original vs group pricing
                    </p>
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
                  <div className="text-3xl font-bold text-gradient-secondary">{totalSubscriptions}</div>
                  <p className="text-sm text-muted-foreground mt-2">
                    {totalSubscriptions === 1 ? "Active membership" : "Active memberships"}
                  </p>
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
                  <div className="text-3xl font-bold text-gradient-accent">
                    {currencyFormatter.format(nextPaymentAmount)}
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    Total due once all pending groups complete payment
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Your Groups */}
        <Card>
          <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Your Groups</CardTitle>
                    <CardDescription>Manage your active group memberships</CardDescription>
                  </div>
                  <Button className="w-full sm:w-auto" disabled={!phoneVerified}>
                    <Plus className="h-4 w-4 mr-2" />
                    Join Group
                  </Button>
                </div>
          </CardHeader>
          <CardContent>
                {groupsLoading ? (
                  <div className="space-y-3">
                    <div className="h-16 rounded-lg bg-muted animate-pulse" />
                    <div className="h-16 rounded-lg bg-muted animate-pulse" />
                    <div className="h-16 rounded-lg bg-muted animate-pulse" />
                  </div>
                ) : groups.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    You haven’t joined any groups yet. Join a plan to see it here.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {groups.map((group) => {
                      const statusMeta = getGroupStatusBadge(group.status)
                      const initials = group.planSnapshot.service.charAt(0).toUpperCase()
                      const memberCount = `${group.members.length}/${group.planSnapshot.maxMembers}`
                      return (
                        <div
                          key={group.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-4 hover:border-primary/40 transition"
                        >
                          <div className="flex items-center space-x-4">
                            <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-700 font-semibold">
                              {initials}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h3 className="font-medium text-sm sm:text-base">{group.planSnapshot.service}</h3>
                              <p className="text-xs sm:text-sm text-muted-foreground">
                                {memberCount} members • {currencyFormatter.format(group.planSnapshot.groupPrice)} / month
                              </p>
                              <p className="text-xs text-muted-foreground mt-1">
                                Cycle #{group.cycle} • Created {formatDate(group.createdAt)}
                              </p>
                            </div>
                          </div>
                          <Badge variant={statusMeta.variant} className="w-fit whitespace-nowrap">
                            {statusMeta.label}
                          </Badge>
                        </div>
                      )
                    })}
                  </div>
                )}
                {groupsError && <p className="mt-4 text-sm text-red-500">{groupsError}</p>}
          </CardContent>
        </Card>
        {pendingRequests.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle>Requested Plans</CardTitle>
                  <CardDescription>Groups you have joined that are waiting to start</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {pendingRequests.map((request) => {
                  const statusMeta = getMembershipStatusBadge(request.notificationStatus)
                  const canPay =
                    (request.notificationStatus === "notified" || request.notificationStatus === "payment_pending") &&
                    request.planId
                  return (
                    <div
                      key={request.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border p-4"
                    >
                      <div className="min-w-0 flex-1">
                        <h3 className="font-medium text-sm sm:text-base">{request.service}</h3>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          Joined {formatDate(request.joinedAt)} • {request.type}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        {canPay && (
                          <Button
                            size="sm"
                            onClick={() =>
                              router.push(
                                `/payment?planId=${request.planId}&membershipId=${request.id}`
                              )
                            }
                          >
                            Pay Now
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}
          </>
        )}
      </div>

      {/* Phone Verification Modal */}
      <PhoneVerificationModal
        open={showVerificationModal}
        onClose={() => setShowVerificationModal(false)}
        onVerified={() => {
          setPhoneVerified(true)
          fetchProfile()
          fetchMembershipsAndGroups()
        }}
        initialPhone={formData.phone}
      />
    </ProtectedLayout>
  )
}
