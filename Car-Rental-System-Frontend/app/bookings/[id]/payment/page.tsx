"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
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
import { CreditCard, Shield } from "lucide-react"
import { bookingsService, type Booking } from "@/lib/bookings"
import { paymentsService, type PaymentMethod } from "@/lib/payments"

export default function PaymentPage() {
  const params = useParams()
  const router = useRouter()
  const bookingId = params.id as string
  const t = useTranslations("payment")
  const tBook = useTranslations("book")
  const tCommon = useTranslations("common")
  const tEnums = useTranslations("enums")
  const tErrors = useTranslations("errors")
  const errorMessage = useErrorMessage()
  const { number, price, day } = useFormat()

  const [booking, setBooking] = useState<Booking | null>(null)
  const [loading, setLoading] = useState(true)
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [error, setError] = useState("")
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>("credit_card")

  useEffect(() => {
    const loadBooking = async () => {
      if (!bookingId) return

      try {
        const bookingData = await bookingsService.getBookingById(bookingId)
        setBooking(bookingData)
      } catch (err) {
        setError(errorMessage(err, "payment.loadFailed"))
      } finally {
        setLoading(false)
      }
    }

    loadBooking()
  }, [bookingId, errorMessage])

  const handlePayment = async () => {
    if (!booking) return

    setPaymentLoading(true)
    setError("")

    try {
      // This records the payment against the booking. The amount is not sent —
      // the API charges whatever is still owed, so the browser cannot decide what
      // a rental costs.
      //
      // The payment comes back pending. There is no card processor wired up, so an
      // administrator confirms receipt, and only then does the booking count as
      // paid. Nothing here can mark it settled.
      await paymentsService.createPayment(booking.id, selectedMethod)

      router.push(`/bookings/${booking.id}/confirmation`)
    } catch (err) {
      setError(errorMessage(err, "payment.failed"))
    } finally {
      setPaymentLoading(false)
    }
  }

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen">
          <Header />
          <main className="container mx-auto px-4 py-8">
            <div className="animate-pulse space-y-8">
              <div className="bg-muted rounded-lg h-32"></div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-muted rounded-lg h-64"></div>
                <div className="bg-muted rounded-lg h-64"></div>
              </div>
            </div>
          </main>
          <Footer />
        </div>
      </ProtectedRoute>
    )
  }

  if (!booking) {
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

  return (
    <ProtectedRoute>
      <div className="min-h-screen">
        <Header />

        <main className="container mx-auto px-4 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold mb-2">{t("title")}</h1>
            <p className="text-muted-foreground">{t("subtitle")}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Payment Methods */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5" />
                    {t("methods")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {error && (
                    <Alert variant="destructive">
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}

                  <fieldset className="space-y-4">
                    <legend className="sr-only">{t("methods")}</legend>

                    <label
                      className={`flex items-center gap-3 border rounded-lg p-4 cursor-pointer transition-colors ${
                        selectedMethod === "credit_card" ? "border-primary bg-primary/5" : "border-border"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="credit_card"
                        checked={selectedMethod === "credit_card"}
                        onChange={() => setSelectedMethod("credit_card")}
                        className="size-4 accent-primary"
                      />
                      <span className="flex-1">
                        <span className="block font-semibold">{t("card")}</span>
                        <span className="block text-sm text-muted-foreground">{t("cardHint")}</span>
                      </span>
                    </label>

                    <label
                      className={`flex items-center gap-3 border rounded-lg p-4 cursor-pointer transition-colors ${
                        selectedMethod === "paypal" ? "border-primary bg-primary/5" : "border-border"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="paypal"
                        checked={selectedMethod === "paypal"}
                        onChange={() => setSelectedMethod("paypal")}
                        className="size-4 accent-primary"
                      />
                      <span className="flex-1">
                        <span className="block font-semibold">{tEnums("paymentMethod.paypal")}</span>
                        <span className="block text-sm text-muted-foreground">{t("paypalHint")}</span>
                      </span>
                    </label>
                  </fieldset>

                  <Button onClick={handlePayment} className="w-full" size="lg" disabled={paymentLoading}>
                    {paymentLoading ? t("processing") : t("pay", { amount: number(booking.totalAmount) })}
                  </Button>

                  <div className="flex items-center gap-2 text-sm text-muted-foreground justify-center">
                    <Shield className="h-4 w-4" />
                    <span>{t("secure")}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Booking Summary */}
            <div className="space-y-6">
              {/* Car Details */}
              <Card>
                <CardHeader>
                  <CardTitle>{t("detailsTitle")}</CardTitle>
                </CardHeader>
                <CardContent>
                  {booking.car && (
                    <div className="flex gap-4 mb-4">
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
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{tBook("startDate")}</span>
                      <span>{day(booking.startDate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{tBook("endDate")}</span>
                      <span>{day(booking.endDate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{tBook("length")}</span>
                      <span>{tCommon("days", { count: booking.totalDays })}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{tBook("pickup")}</span>
                      <span>{booking.pickupLocation}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{tBook("return")}</span>
                      <span>{booking.returnLocation}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Price Breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle>{t("costTitle")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-lg font-semibold">
                    <span>{tBook("total")}</span>
                    <span className="text-primary">{price(booking.totalAmount)}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Status */}
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <Badge variant={booking.status === "pending" ? "secondary" : "default"}>
                      {booking.status === "pending" ? t("awaitingPayment") : tEnums(`bookingStatus.${booking.status}`)}
                    </Badge>
                    <Badge variant={booking.paymentStatus === "pending" ? "secondary" : "default"}>
                      {tEnums(`bookingPayment.${booking.paymentStatus}`)}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  )
}
