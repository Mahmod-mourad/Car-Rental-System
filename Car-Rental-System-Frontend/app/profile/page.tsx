"use client"

import type React from "react"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useAuth } from "@/contexts/auth-context"
import { displayName } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { User, Mail, Phone, Calendar, Shield, Edit, Save, X, Settings } from "lucide-react"
import { useErrorMessage } from "@/hooks/use-error-message"
import { useFormat } from "@/hooks/use-format"

export default function ProfilePage() {
  const t = useTranslations("profile")
  const tCommon = useTranslations("common")
  const tNav = useTranslations("nav")
  const tEnums = useTranslations("enums")
  const errorMessage = useErrorMessage()
  const { date } = useFormat()
  const { user, logout } = useAuth()
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [formData, setFormData] = useState({
    name: user ? displayName(user) : "",
    email: user?.email || "",
    phone: user?.phone || "",
  })

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })

  const [changingPassword, setChangingPassword] = useState(false)

  useEffect(() => {
    if (user) {
      setFormData({
        name: displayName(user),
        email: user.email,
        phone: (user.phone ?? "") || "",
      })
    }
  }, [user])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setPasswordData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    setSuccess("")

    try {
      // In a real app, you would have an update profile endpoint
      // For now, we'll simulate the update
      await new Promise((resolve) => setTimeout(resolve, 1000))

      setSuccess(t("updated"))
      setEditing(false)
    } catch (err) {
      setError(errorMessage(err, "profile.updateFailed"))
    } finally {
      setLoading(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setChangingPassword(true)
    setError("")
    setSuccess("")

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError(t("passwordMismatch"))
      setChangingPassword(false)
      return
    }

    if (passwordData.newPassword.length < 6) {
      setError(t("passwordTooShort"))
      setChangingPassword(false)
      return
    }

    try {
      // In a real app, you would have a change password endpoint
      await new Promise((resolve) => setTimeout(resolve, 1000))

      setSuccess(t("passwordChanged"))
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      })
    } catch (err) {
      setError(errorMessage(err, "profile.passwordFailed"))
    } finally {
      setChangingPassword(false)
    }
  }

  const cancelEdit = () => {
    setEditing(false)
    setFormData({
      name: user ? displayName(user) : "",
      email: user?.email || "",
      phone: user?.phone || "",
    })
    setError("")
    setSuccess("")
  }

  if (!user) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen">
          <Header />
          <main className="container mx-auto px-4 py-8">
            <div className="animate-pulse space-y-8">
              <div className="bg-muted rounded-lg h-32"></div>
              <div className="bg-muted rounded-lg h-64"></div>
            </div>
          </main>
          <Footer />
        </div>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen">
        <Header />

        <main className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto">
            <div className="mb-8">
              <h1 className="text-3xl font-bold mb-2">{t("title")}</h1>
              <p className="text-muted-foreground">{t("subtitle")}</p>
            </div>

            {/* Success/Error Messages */}
            {success && (
              <Alert className="mb-6 border-blue-200 bg-blue-50">
<AlertDescription className="text-blue-800">{success}</AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive" className="mb-6">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Profile Overview */}
              <div className="lg:col-span-1">
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center space-y-4">
                      <Avatar className="w-24 h-24 mx-auto">
                        <AvatarFallback className="text-2xl">
                          {displayName(user)
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .toUpperCase()}
                        </AvatarFallback>
                      </Avatar>

                      <div className="break-words">
                        <h2 className="text-xl font-semibold">{displayName(user)}</h2>
                        <p className="text-muted-foreground">{user.email}</p>
                      </div>

                      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>{t("memberSince", { date: user.createdAt ? date(user.createdAt) : "-" })}</span>
                      </div>

                      <div className="flex items-center justify-center gap-2">
                        <Shield className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium">
                          {tEnums(`role.${user.role}`)}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Profile Details */}
              <div className="lg:col-span-2 space-y-6">
                {/* Personal Information */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>{t("personalTitle")}</CardTitle>
                    {!editing ? (
                      <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                        <Edit className="h-4 w-4" />
                        {tCommon("edit")}
                      </Button>
                    ) : (
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={cancelEdit}>
                          <X className="h-4 w-4" />
                          {tCommon("cancel")}
                        </Button>
                      </div>
                    )}
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSaveProfile} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="name">{t("name")}</Label>
                          <div className="relative">
                            <User className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input
                              id="name"
                              name="name"
                              value={formData.name}
                              onChange={handleInputChange}
                              className="ps-10"
                              disabled={!editing}
                              required
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="email">{t("email")}</Label>
                          <div className="relative" dir="ltr">
                            <Mail className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input
                              id="email"
                              name="email"
                              type="email"
                              value={formData.email}
                              onChange={handleInputChange}
                              className="ps-10"
                              disabled={!editing}
                              required
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="phone">{t("phone")}</Label>
                        <div className="relative" dir="ltr">
                          <Phone className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="phone"
                            name="phone"
                            type="tel"
                            value={formData.phone}
                            onChange={handleInputChange}
                            className="ps-10"
                            disabled={!editing}
                          />
                        </div>
                      </div>

                      {editing && (
                        <Button type="submit" disabled={loading}>
                          <Save className="h-4 w-4" />
                          {loading ? tCommon("saving") : tCommon("saveChanges")}
                        </Button>
                      )}
                    </form>
                  </CardContent>
                </Card>

                {/* Change Password */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t("passwordTitle")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleChangePassword} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="currentPassword">{t("currentPassword")}</Label>
                        <Input
                          id="currentPassword"
                          name="currentPassword"
                          type="password"
                          dir="ltr"
                          className="text-start"
                          value={passwordData.currentPassword}
                          onChange={handlePasswordChange}
                          required
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="newPassword">{t("newPassword")}</Label>
                          <Input
                            id="newPassword"
                            name="newPassword"
                            type="password"
                            dir="ltr"
                            className="text-start"
                            value={passwordData.newPassword}
                            onChange={handlePasswordChange}
                            required
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="confirmPassword">{t("confirmPassword")}</Label>
                          <Input
                            id="confirmPassword"
                            name="confirmPassword"
                            type="password"
                            dir="ltr"
                            className="text-start"
                            value={passwordData.confirmPassword}
                            onChange={handlePasswordChange}
                            required
                          />
                        </div>
                      </div>

                      <Button type="submit" disabled={changingPassword}>
                        {changingPassword ? t("changing") : t("changePassword")}
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                {/* Account Actions */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t("accountTitle")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Button variant="outline" asChild>
                      <Link href="/settings">
                        <Settings className="h-4 w-4" />
                        {tNav("settings")}
                      </Link>
                    </Button>
                    <Separator />
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h3 className="font-medium text-destructive">{tCommon("logOut")}</h3>
                        <p className="text-sm text-muted-foreground">{t("logOutHint")}</p>
                      </div>
                      <Button variant="destructive" onClick={logout}>
                        {tCommon("logOut")}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  )
}
