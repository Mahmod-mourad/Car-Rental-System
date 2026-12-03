"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useErrorMessage } from "@/hooks/use-error-message"
import { useFormat } from "@/hooks/use-format"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar, MapPin, Car, Eye, X, ChevronLeft, ChevronRight } from "lucide-react"
import {
  bookingsService,
  type Booking,
  type BookingFilters,
  type BookingStatus,
  type PaymentStatus,
} from "@/lib/bookings"

type BadgeVariant = "default" | "secondary" | "destructive" | "outline"

const STATUS_VARIANTS: Record<BookingStatus, BadgeVariant> = {
  pending: "secondary",
  confirmed: "default",
  active: "default",
  completed: "outline",
  cancelled: "destructive",
}

const PAYMENT_VARIANTS: Record<PaymentStatus, BadgeVariant> = {
  pending: "secondary",
  paid: "default",
  failed: "destructive",
  refunded: "outline",
}

export default function MyBookingsPage() {
  const t = useTranslations("bookings")
  const tCommon = useTranslations("common")
  const tEnums = useTranslations("enums")
  const errorMessage = useErrorMessage()
  const { price, day } = useFormat()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  })

  const [filters, setFilters] = useState<BookingFilters>({
    page: 1,
    limit: 10,
  })

  const loadBookings = async (newFilters: BookingFilters = filters) => {
    setLoading(true)
    setError("")

    try {
      const response = await bookingsService.getMyBookings(newFilters)
      setBookings(response.bookings)
      setPagination({
        page: response.page,
        totalPages: response.totalPages,
        total: response.total,
      })
    } catch (err) {
      setError(errorMessage(err, "bookings.loadFailed"))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBookings()
  }, [])

  const handleFilterChange = <K extends keyof BookingFilters>(
    key: K,
    value: BookingFilters[K],
  ) => {
    const newFilters = { ...filters, [key]: value, page: 1 }
    setFilters(newFilters)
    loadBookings(newFilters)
  }

  const handlePageChange = (newPage: number) => {
    const newFilters = { ...filters, page: newPage }
    setFilters(newFilters)
    loadBookings(newFilters)
  }

  const cancelBooking = async (bookingId: string) => {
    if (!confirm(t("cancelConfirm"))) return

    try {
      await bookingsService.cancelBooking(bookingId)
      loadBookings() // Reload bookings
    } catch (err) {
      setError(errorMessage(err, "bookings.cancelFailed"))
    }
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen">
        <Header />

        <main className="container mx-auto px-4 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold mb-2">{t("title")}</h1>
            <p className="text-muted-foreground">{t("subtitle")}</p>
          </div>

          {/* Filters */}
          <Card className="mb-6 py-0">
            <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label htmlFor="status-filter" className="text-sm font-medium">{t("status")}</label>
                  <Select
                    value={filters.status || "all"}
                    onValueChange={(value) => handleFilterChange("status", value === "all" ? undefined : (value as BookingStatus))}
                  >
                    <SelectTrigger id="status-filter">
                      <SelectValue placeholder={t("allStatuses")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("allStatuses")}</SelectItem>
                      <SelectItem value="pending">{tEnums("bookingStatus.pending")}</SelectItem>
                      <SelectItem value="confirmed">{tEnums("bookingStatus.confirmed")}</SelectItem>
                      <SelectItem value="active">{tEnums("bookingStatus.active")}</SelectItem>
                      <SelectItem value="completed">{tEnums("bookingStatus.completed")}</SelectItem>
                      <SelectItem value="cancelled">{tEnums("bookingStatus.cancelled")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="payment-filter" className="text-sm font-medium">{t("paymentStatus")}</label>
                  <Select
                    value={filters.paymentStatus || "all"}
                    onValueChange={(value) => handleFilterChange("paymentStatus", value === "all" ? undefined : (value as PaymentStatus))}
                  >
                    <SelectTrigger id="payment-filter">
                      <SelectValue placeholder={t("allPaymentStatuses")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("allPaymentStatuses")}</SelectItem>
                      <SelectItem value="pending">{tEnums("bookingPayment.pending")}</SelectItem>
                      <SelectItem value="paid">{tEnums("bookingPayment.paid")}</SelectItem>
                      <SelectItem value="failed">{tEnums("bookingPayment.failed")}</SelectItem>
                      <SelectItem value="refunded">{tEnums("bookingPayment.refunded")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button variant="outline" onClick={() => loadBookings()} disabled={loading}>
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
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="animate-pulse">
                  <div className="bg-muted rounded-lg h-32"></div>
                </div>
              ))}
            </div>
          )}

          {/* Bookings List */}
          {!loading && bookings.length > 0 && (
            <div className="space-y-4">
              {bookings.map((booking) => {
                return (
                  <Card key={booking.id} className="py-0">
                    <CardContent className="p-6">
                      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                        {/* Car Info */}
                        <div className="lg:col-span-2">
                          {booking.car && (
                            <div className="flex gap-4">
                              <img
                                src={booking.car.images?.[0] || "/placeholder.svg?height=80&width=120&query=car"}
                                alt={booking.car.name}
                                className="w-20 h-14 object-cover rounded"
                              />
                              <div className="flex-1">
                                <h2 className="font-semibold">{booking.car.name}</h2>
                                <p className="text-sm text-muted-foreground">
                                  {booking.car.brand} {booking.car.model}
                                </p>
                                <div className="flex gap-2 mt-2">
                                  <Badge variant={STATUS_VARIANTS[booking.status]}>
                                    {tEnums(`bookingStatus.${booking.status}`)}
                                  </Badge>
                                  <Badge variant={PAYMENT_VARIANTS[booking.paymentStatus]}>
                                    {tEnums(`bookingPayment.${booking.paymentStatus}`)}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Booking Details */}
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-sm">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span>
                              {tCommon("dateRange", { start: day(booking.startDate), end: day(booking.endDate) })}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-sm">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            <span>{booking.pickupLocation}</span>
                          </div>
                          <div className="flex gap-3 text-sm text-muted-foreground">
                            <span>{tCommon("days", { count: booking.totalDays })}</span>
                            <span>{price(booking.totalAmount)}</span>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col gap-2">
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/bookings/${booking.id}/confirmation`}>
                              <Eye className="h-4 w-4" />
                              {tCommon("viewDetails")}
                            </Link>
                          </Button>

                          {booking.status === "pending" && (
                            <Button variant="destructive" size="sm" onClick={() => cancelBooking(booking.id)}>
                              <X className="h-4 w-4" />
                              {t("cancel")}
                            </Button>
                          )}

                          {booking.paymentStatus === "pending" && (
                            <Button size="sm" asChild>
                              <Link href={`/bookings/${booking.id}/payment`}>{t("completePayment")}</Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}

          {/* Empty State */}
          {!loading && bookings.length === 0 && !error && (
            <div className="text-center py-12">
              <div className="bg-muted rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-4">
                <Car className="h-12 w-12 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-semibold mb-2">{t("emptyTitle")}</h2>
              <p className="text-muted-foreground mb-4">{t("emptyBody")}</p>
              <Button asChild>
                <Link href="/cars">{tCommon("browseCars")}</Link>
              </Button>
            </div>
          )}

          {/* Pagination */}
          {!loading && pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <Button
                variant="outline"
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page === 1}
              >
                <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" />
                {tCommon("previous")}
              </Button>

              <div className="flex gap-1">
                {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                  let pageNum: number
                  if (pagination.totalPages <= 5) {
                    pageNum = i + 1
                  } else if (pagination.page <= 3) {
                    pageNum = i + 1
                  } else if (pagination.page >= pagination.totalPages - 2) {
                    pageNum = pagination.totalPages - 4 + i
                  } else {
                    pageNum = pagination.page - 2 + i
                  }

                  return (
                    <Button
                      key={pageNum}
                      variant={pageNum === pagination.page ? "default" : "outline"}
                      size="sm"
                      onClick={() => handlePageChange(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  )
                })}
              </div>

              <Button
                variant="outline"
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page === pagination.totalPages}
              >
                {tCommon("next")}
                <ChevronRight className="h-4 w-4 rtl:-scale-x-100" />
              </Button>
            </div>
          )}
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  )
}
