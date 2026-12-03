"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useAuth } from "@/contexts/auth-context"
import { displayName } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Car,
  Calendar,
  CreditCard,
  Bell,
  Clock,
  Eye,
  ArrowRight,
} from "lucide-react"
import { bookingsService, type Booking, type BookingStatus } from "@/lib/bookings"
import { paymentsService } from "@/lib/payments"
import { notificationGroup, notificationsService, type Notification, type NotificationType } from "@/lib/notifications"
import { useErrorMessage } from "@/hooks/use-error-message"
import { useFormat } from "@/hooks/use-format"
import { useNotificationText } from "@/hooks/use-notification-text"

interface DashboardStats {
  totalBookings: number
  activeBookings: number
  completedBookings: number
  totalSpent: number
  unreadNotifications: number
}

export default function DashboardPage() {
  const t = useTranslations("dashboard")
  const tCommon = useTranslations("common")
  const tNav = useTranslations("nav")
  const tEnums = useTranslations("enums")
  const errorMessage = useErrorMessage()
  const { number, price, day, timestamp } = useFormat()
  const notificationText = useNotificationText()
  const { user } = useAuth()
  const [stats, setStats] = useState<DashboardStats>({
    totalBookings: 0,
    activeBookings: 0,
    completedBookings: 0,
    totalSpent: 0,
    unreadNotifications: 0,
  })
  const [recentBookings, setRecentBookings] = useState<Booking[]>([])
  const [recentNotifications, setRecentNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const loadDashboardData = async () => {
      setLoading(true)
      setError("")

      try {
        const [bookingsResponse, paymentsData, notificationsData] = await Promise.all([
          bookingsService.getMyBookings({ limit: 5 }),
          paymentsService.getMyPayments(),
          notificationsService.getNotifications(),
        ])

        // Calculate stats
        const totalBookings = bookingsResponse.total
        const activeBookings = bookingsResponse.bookings.filter(
          (b) => b.status === "confirmed" || b.status === "active",
        ).length
        const completedBookings = bookingsResponse.bookings.filter((b) => b.status === "completed").length
        const totalSpent = paymentsData.filter((p) => p.status === "completed").reduce((sum, p) => sum + p.amount, 0)
        const unreadNotifications = notificationsData.unread

        setStats({
          totalBookings,
          activeBookings,
          completedBookings,
          totalSpent,
          unreadNotifications,
        })

        setRecentBookings(bookingsResponse.bookings.slice(0, 3))
        setRecentNotifications(notificationsData.notifications.slice(0, 5))
      } catch (err) {
        setError(errorMessage(err, "dashboard.loadFailed"))
      } finally {
        setLoading(false)
      }
    }

    loadDashboardData()
  }, [errorMessage])

  const statusVariants = {
    pending: "secondary",
    confirmed: "default",
    active: "default",
    completed: "outline",
    cancelled: "destructive",
  } as const satisfies Record<BookingStatus, string>

  const getNotificationIcon = (type: NotificationType) =>
    notificationGroup(type) === "payment" ? <CreditCard className="h-4 w-4" /> : <Calendar className="h-4 w-4" />

  if (!user) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen">
          <Header />
          <main className="container mx-auto px-4 py-8">
            <div className="animate-pulse space-y-8">
              <div className="bg-muted rounded-lg h-32"></div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="bg-muted rounded-lg h-24"></div>
                ))}
              </div>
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
          {/* Welcome Section */}
          <div className="mb-8">
            <div className="flex items-center gap-4 mb-4">
              <Avatar className="w-12 h-12 shrink-0">
                <AvatarFallback>
                  {displayName(user)
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h1 className="text-3xl font-bold break-words">{t("welcome", { name: displayName(user) })}</h1>
                <p className="text-muted-foreground">{t("subtitle")}</p>
              </div>
            </div>
          </div>

          {/* Error State */}
          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Loading State */}
          {loading && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="animate-pulse bg-muted rounded-lg h-24"></div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="animate-pulse bg-muted rounded-lg h-64"></div>
                <div className="animate-pulse bg-muted rounded-lg h-64"></div>
              </div>
            </div>
          )}

          {/* Stats Cards */}
          {!loading && (
            <>
              <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {[
                  { label: t("totalBookings"), value: number(stats.totalBookings) },
                  { label: t("activeBookings"), value: number(stats.activeBookings) },
                  { label: t("totalSpent"), value: price(stats.totalSpent) },
                  { label: t("newNotifications"), value: number(stats.unreadNotifications) },
                ].map(({ label, value }) => (
                  <div key={label} className="flex flex-col justify-between gap-1 rounded-xl border bg-card p-4">
                    <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
                    <dd className="text-xl sm:text-2xl font-bold break-words">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Recent Bookings */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>{t("recentBookings")}</CardTitle>
                    <Button variant="ghost" size="sm" asChild>
                      <Link href="/bookings">
                        {tCommon("viewAll")}
                        <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                      </Link>
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {recentBookings.length > 0 ? (
                      <div className="space-y-4">
                        {recentBookings.map((booking) => {
                          return (
                            <div key={booking.id} className="flex items-center gap-4 p-3 border rounded-lg">
                              {booking.car && (
                                <img
                                  src={booking.car.images?.[0] || "/placeholder.svg?height=60&width=80&query=car"}
                                  alt={booking.car.name}
                                  className="w-16 h-12 object-cover rounded"
                                />
                              )}
                              <div className="flex-1 min-w-0">
                                <h3 className="font-medium break-words">{booking.car?.name}</h3>
                                <p className="text-sm text-muted-foreground">
                                  {day(booking.startDate)}
                                </p>
                                <Badge variant={statusVariants[booking.status]} className="mt-1">
                                  {tEnums(`bookingStatus.${booking.status}`)}
                                </Badge>
                              </div>
                              <div className="text-end">
                                <p className="font-semibold">{price(booking.totalAmount)}</p>
                                <Button variant="ghost" size="sm" asChild>
                                  <Link href={`/bookings/${booking.id}/confirmation`} aria-label={tCommon("viewDetails")}>
                                    <Eye className="h-4 w-4" />
                                  </Link>
                                </Button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <Car className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <p className="text-muted-foreground">{t("noBookings")}</p>
                        <Button className="mt-4" asChild>
                          <Link href="/cars">{tCommon("browseCars")}</Link>
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Recent Notifications */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>{t("recentNotifications")}</CardTitle>
                    <Button variant="ghost" size="sm" asChild>
                      <Link href="/notifications">
                        {tCommon("viewAll")}
                        <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                      </Link>
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {recentNotifications.length > 0 ? (
                      <div className="space-y-3">
                        {recentNotifications.map((notification) => (
                          <div
                            key={notification.id}
                            className={`flex items-start gap-3 p-3 rounded-lg border ${
                              !notification.read ? "bg-primary/5 border-primary/20" : ""
                            }`}
                          >
                            <div className="bg-muted p-2 rounded-full">{getNotificationIcon(notification.type)}</div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-medium text-sm">{notificationText(notification).title}</h3>
                              <p className="text-sm text-muted-foreground break-words">{notificationText(notification).body}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {timestamp(notification.createdAt)}
                              </p>
                            </div>
                            {!notification.read && <div className="w-2 h-2 bg-primary rounded-full mt-2"></div>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <p className="text-muted-foreground">{t("noNotifications")}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Quick Actions */}
              <Card className="mt-8">
                <CardHeader>
                  <CardTitle>{t("quickActions")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Button className="h-16" asChild>
                      <Link href="/cars">
                        <Car className="h-6 w-6" />
                        {tCommon("browseCars")}
                      </Link>
                    </Button>
                    <Button variant="outline" className="h-16 bg-transparent" asChild>
                      <Link href="/bookings">
                        <Calendar className="h-6 w-6" />
                        {t("manageBookings")}
                      </Link>
                    </Button>
                    <Button variant="outline" className="h-16 bg-transparent" asChild>
                      <Link href="/profile">
                        <Clock className="h-6 w-6" />
                        {tNav("profile")}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  )
}
