"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useErrorMessage } from "@/hooks/use-error-message"
import { useFormat } from "@/hooks/use-format"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { CheckCircle, XCircle, Calendar, MapPin, Phone, Mail, Printer, ArrowLeft } from "lucide-react"
import { bookingsService, type Booking } from "@/lib/bookings"
import { SITE } from "@/lib/site"

export default function BookingConfirmationPage() {
  const params = useParams()
  const bookingId = params.id as string
  const t = useTranslations("confirmation")
  const tBook = useTranslations("book")
  const tCommon = useTranslations("common")
  const tEnums = useTranslations("enums")
  const tErrors = useTranslations("errors")
  const errorMessage = useErrorMessage()
  const { price, day } = useFormat()

  const [booking, setBooking] = useState<Booking | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const loadBooking = async () => {
      if (!bookingId) return

      try {
        const bookingData = await bookingsService.getBookingById(bookingId)
        setBooking(bookingData)
      } catch (err) {
        setError(errorMessage(err, "confirmation.loadFailed"))
      } finally {
        setLoading(false)
      }
    }

    loadBooking()
  }, [bookingId, errorMessage])

  if (loading) {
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

  if (error || !booking) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen">
          <Header />
          <main className="container mx-auto px-4 py-8">
            <Alert variant="destructive">
              <AlertDescription>{error || tErrors("bookingNotFound")}</AlertDescription>
            </Alert>
          </main>
          <Footer />
        </div>
      </ProtectedRoute>
    )
  }

  // A new booking stays pending until the team receives the payment.
  const isConfirmed = ["confirmed", "active", "completed"].includes(booking.status)
  // The bookings list links here for cancelled bookings too.
  const isCancelled = booking.status === "cancelled"
  const StatusIcon = isCancelled ? XCircle : CheckCircle

  return (
    <ProtectedRoute>
      <div className="min-h-screen">
        <Header />

        <main className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto">
            {/* Success Header */}
            <div className="text-center mb-8">
              <div className="bg-blue-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
                <StatusIcon className="h-10 w-10 text-blue-600" />
              </div>
              <h1 className="text-3xl font-bold text-blue-600 mb-2">
                {isCancelled ? t("titleCancelled") : isConfirmed ? t("titleConfirmed") : t("titlePending")}
              </h1>
              {!isConfirmed && !isCancelled && (
                <p className="text-muted-foreground mb-2">
                  {booking.paymentStatus === "paid" ? t("bodyPaid") : t("bodyPending")}
                </p>
              )}
              <p className="text-muted-foreground">
                {t("reference", { reference: booking.id.slice(-8).toUpperCase() })}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Booking Details */}
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>{tBook("detailsTitle")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {booking.car && (
                      <div className="flex gap-4 mb-6">
                        <img
                          src={booking.car.images?.[0] || "/placeholder.svg?height=100&width=150&query=car"}
                          alt={booking.car.name}
                          className="w-24 h-16 object-cover rounded"
                        />
                        <div className="flex-1">
                          <h3 className="font-semibold">{booking.car.name}</h3>
                          <p className="text-sm text-muted-foreground">
                            {booking.car.brand} {booking.car.model}
                          </p>
                          <div className="flex gap-2 mt-2">
                            <Badge variant="outline">{tEnums(`bookingStatus.${booking.status}`)}</Badge>
                            <Badge variant="outline">
                              {tEnums(`bookingPayment.${booking.paymentStatus}`)}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{t("period")}</p>
                          <p className="text-sm text-muted-foreground">
                            {tCommon("dateRange", { start: day(booking.startDate), end: day(booking.endDate) })}
                          </p>
                          <p className="text-sm text-muted-foreground">{tCommon("days", { count: booking.totalDays })}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{t("locations")}</p>
                          <p className="text-sm text-muted-foreground">
                            {t("pickup", { place: booking.pickupLocation ?? tCommon("notProvided") })}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {t("return", { place: booking.returnLocation ?? tCommon("notProvided") })}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>{tBook("costTitle")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex justify-between text-lg font-semibold">
                      <span>{tBook("total")}</span>
                      <span className="text-primary">{price(booking.totalAmount)}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Next Steps */}
              <div className="space-y-6">
                {!isCancelled && (
                  <Card>
                    <CardHeader>
                      <CardTitle>{t("nextTitle")}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex gap-3">
                        <div className="bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center text-sm font-semibold">
                          1
                        </div>
                        <div>
                          <p className="font-medium">{t("step1Title")}</p>
                          <p className="text-sm text-muted-foreground">{t("step1Body")}</p>
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <div className="bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center text-sm font-semibold">
                          2
                        </div>
                        <div>
                          <p className="font-medium">{t("step2Title")}</p>
                          <p className="text-sm text-muted-foreground">{t("step2Body")}</p>
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <div className="bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center text-sm font-semibold">
                          3
                        </div>
                        <div>
                          <p className="font-medium">{t("step3Title")}</p>
                          <p className="text-sm text-muted-foreground">{t("step3Body")}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle>{t("contactTitle")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">{t("support")}</p>
                        <p className="text-sm text-muted-foreground">
                          <bdi dir="ltr">{SITE.phone}</bdi>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">{t("email")}</p>
                        <p className="text-sm text-muted-foreground">{SITE.email}</p>
                      </div>
                    </div>

                    <p className="text-sm text-muted-foreground mt-4">
                      {t("supportHours")}
                    </p>
                  </CardContent>
                </Card>

                <div className="flex flex-col gap-3">
                  <Button className="w-full" asChild>
                    <Link href="/bookings">{t("viewBookings")}</Link>
                  </Button>

                  <Button variant="outline" className="w-full bg-transparent" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" />
                    {t("print")}
                  </Button>

                  <Button variant="ghost" className="w-full" asChild>
                    <Link href="/">
                      <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" />
                      {t("home")}
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  )
}
