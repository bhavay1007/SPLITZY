"use client"

import { ProtectedLayout } from "@/components/protected-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Settings, Shield, Bell, CreditCard, Save } from "lucide-react"
import { useSession } from "next-auth/react"
import { useState } from "react"
import { useRouter } from "next/navigation"

export default function AdminSettingsPage() {
  const { data: session } = useSession()
  const router = useRouter()

  const [settings, setSettings] = useState({
    adminFee: "5",
    minGroupSize: "2",
    maxGroupSize: "6",
    maintenanceMode: false,
    allowRegistrations: true,
    enableEmailNotifications: true,
    enablePushNotifications: true,
  })

  if (!session || session.user?.role !== "admin") {
    return null
  }

  return (
    <ProtectedLayout>
      <div className="space-y-6 p-4 md:space-y-8 md:p-6 max-w-4xl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Settings className="h-8 w-8 text-red-600" />
              Settings
            </h1>
            <p className="text-muted-foreground">Platform configuration and preferences</p>
          </div>
          <Button onClick={() => router.push("/admin/dashboard")}>
            ← Back to Dashboard
          </Button>
        </div>

        {/* General Settings */}
        <Card>
          <CardHeader>
            <CardTitle>General Settings</CardTitle>
            <CardDescription>Basic platform configuration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="adminFee">Admin Fee Percentage</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="adminFee"
                  type="number"
                  value={settings.adminFee}
                  onChange={(e) => setSettings({ ...settings, adminFee: e.target.value })}
                  min="0"
                  max="100"
                  step="0.1"
                />
                <span className="text-sm text-muted-foreground">%</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Percentage of revenue taken as admin fee
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="minGroupSize">Minimum Group Size</Label>
                <Input
                  id="minGroupSize"
                  type="number"
                  value={settings.minGroupSize}
                  onChange={(e) => setSettings({ ...settings, minGroupSize: e.target.value })}
                  min="2"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxGroupSize">Maximum Group Size</Label>
                <Input
                  id="maxGroupSize"
                  type="number"
                  value={settings.maxGroupSize}
                  onChange={(e) => setSettings({ ...settings, maxGroupSize: e.target.value })}
                  min="2"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Platform Control */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Platform Control
            </CardTitle>
            <CardDescription>Control platform availability and access</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Maintenance Mode</Label>
                <p className="text-sm text-muted-foreground">
                  Temporarily disable public access to the platform
                </p>
              </div>
              <Switch
                checked={settings.maintenanceMode}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, maintenanceMode: checked })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Allow New Registrations</Label>
                <p className="text-sm text-muted-foreground">
                  Enable or disable new user registrations
                </p>
              </div>
              <Switch
                checked={settings.allowRegistrations}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, allowRegistrations: checked })
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifications
            </CardTitle>
            <CardDescription>Configure notification preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Email Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive email alerts for important events
                </p>
              </div>
              <Switch
                checked={settings.enableEmailNotifications}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, enableEmailNotifications: checked })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Push Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Receive real-time push notifications
                </p>
              </div>
              <Switch
                checked={settings.enablePushNotifications}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, enablePushNotifications: checked })
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end gap-4">
          <Button
            variant="outline"
            onClick={() => router.push("/admin/dashboard")}
          >
            Cancel
          </Button>
          <Button className="bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700">
            <Save className="h-4 w-4 mr-2" />
            Save Settings
          </Button>
        </div>
      </div>
    </ProtectedLayout>
  )
}

