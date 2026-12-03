"use client"

import { useState, useEffect } from "react"
import { useTranslations } from "next-intl"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Bell, Calendar, CreditCard, Check, Trash2, CheckCheck } from "lucide-react"
import { notificationGroup, notificationsService, type Notification, type NotificationType } from "@/lib/notifications"
import { useErrorMessage } from "@/hooks/use-error-message"
import { useFormat } from "@/hooks/use-format"
import { useNotificationText } from "@/hooks/use-notification-text"

export default function NotificationsPage() {
  const t = useTranslations("notifications")
  const tCommon = useTranslations("common")
  const errorMessage = useErrorMessage()
  const { timestamp } = useFormat()
  const notificationText = useNotificationText()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all")
  const [typeFilter, setTypeFilter] = useState<"all" | "booking" | "payment">("all")

  const loadNotifications = async () => {
    setLoading(true)
    setError("")

    try {
      const { notifications: data } = await notificationsService.getNotifications({ limit: 100 })
      setNotifications(data)
    } catch (err) {
      setError(errorMessage(err, "notifications.loadFailed"))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadNotifications()
  }, [])

  const filteredNotifications = notifications.filter(
    (n) =>
      (filter === "all" || n.read === (filter === "read")) &&
      (typeFilter === "all" || notificationGroup(n.type) === typeFilter),
  )

  const markAsRead = async (notificationId: string) => {
    try {
      await notificationsService.markAsRead(notificationId)
      setNotifications((prev) => prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)))
    } catch (err) {
      setError(errorMessage(err, "notifications.updateFailed"))
    }
  }

  const markAllAsRead = async () => {
    try {
      await notificationsService.markAllAsRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    } catch (err) {
      setError(errorMessage(err, "notifications.updateFailed"))
    }
  }

  const deleteNotification = async (notificationId: string) => {
    if (!confirm(t("deleteConfirm"))) return

    try {
      await notificationsService.deleteNotification(notificationId)
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId))
    } catch (err) {
      setError(errorMessage(err, "notifications.deleteFailed"))
    }
  }

  const getNotificationIcon = (type: NotificationType) =>
    notificationGroup(type) === "payment" ? (
      <CreditCard className="h-5 w-5 text-primary" />
    ) : (
      <Calendar className="h-5 w-5 text-primary" />
    )

  const getTypeText = (type: NotificationType) =>
    notificationGroup(type) === "payment" ? t("groupPayment") : t("groupBooking")

  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <ProtectedRoute>
      <div className="min-h-screen">
        <Header />

        <main className="container mx-auto px-4 py-8">
          <div className="mb-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-bold mb-2">{t("title")}</h1>
                <p className="text-muted-foreground">
                  {t("unreadSummary", { count: unreadCount })}
                </p>
              </div>
              {unreadCount > 0 && (
                <Button onClick={markAllAsRead}>
                  <CheckCheck className="h-4 w-4" />
                  {t("markAll")}
                </Button>
              )}
            </div>
          </div>

          {/* Filters */}
          <Card className="mb-6 py-0">
            <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label htmlFor="read-filter" className="text-sm font-medium">{t("readState")}</label>
                  <Select value={filter} onValueChange={(value) => setFilter(value as typeof filter)}>
                    <SelectTrigger id="read-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{tCommon("all")}</SelectItem>
                      <SelectItem value="unread">{t("unread")}</SelectItem>
                      <SelectItem value="read">{t("read")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="type-filter" className="text-sm font-medium">{t("type")}</label>
                  <Select value={typeFilter} onValueChange={(value) => setTypeFilter(value as typeof typeFilter)}>
                    <SelectTrigger id="type-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{tCommon("all")}</SelectItem>
                      <SelectItem value="booking">{t("groupBooking")}</SelectItem>
                      <SelectItem value="payment">{t("groupPayment")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button variant="outline" onClick={loadNotifications} disabled={loading}>
                    {loading ? tCommon("refreshing") : tCommon("refresh")}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Error State */}
          {error && (
            <Alert variant="destructive" className="mb-6">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Loading State */}
          {loading && (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="animate-pulse">
                  <div className="bg-muted rounded-lg h-20"></div>
                </div>
              ))}
            </div>
          )}

          {/* Notifications List */}
          {!loading && filteredNotifications.length > 0 && (
            <div className="space-y-4">
              {filteredNotifications.map((notification) => (
                <Card
                  key={notification.id}
                  className={`py-0 ${!notification.read ? "border-primary/50 bg-primary/5" : ""}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="bg-muted p-2 rounded-full">{getNotificationIcon(notification.type)}</div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div>
                            <h2 className="font-semibold">{notificationText(notification).title}</h2>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline">{getTypeText(notification.type)}</Badge>
                              {!notification.read && <Badge variant="default">{t("new")}</Badge>}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            {!notification.read && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => markAsRead(notification.id)}
                                title={t("markOne")}
                                aria-label={t("markOne")}
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteNotification(notification.id)}
                              title={t("delete")}
                              aria-label={t("delete")}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        <p className="text-muted-foreground mb-2">{notificationText(notification).body}</p>

                        <p className="text-xs text-muted-foreground">
                          {timestamp(notification.createdAt)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!loading && filteredNotifications.length === 0 && !error && (
            <div className="text-center py-12">
              <div className="bg-muted rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-4">
                <Bell className="h-12 w-12 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-semibold mb-2">{t("emptyTitle")}</h2>
              <p className="text-muted-foreground">
                {filter === "all" && typeFilter === "all" ? t("emptyBody") : t("emptyFiltered")}
              </p>
            </div>
          )}
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  )
}
