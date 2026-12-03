"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useErrorMessage } from "@/hooks/use-error-message"
import { useFormat } from "@/hooks/use-format"
import { useAuth } from "@/contexts/auth-context"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Calendar, MapPin, FileText, CreditCard } from "lucide-react"
import { carsService, type Car } from "@/lib/cars"
import { bookingsService, type CreateBookingData } from "@/lib/bookings"


export default function BookCarPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const carId = params.id as string
  const t = useTranslations("book")
  const tCommon = useTranslations("common")
  const tEnums = useTranslations("enums")
  const tErrors = useTranslations("errors")
  const errorMessage = useErrorMessage()
  const { price, day } = useFormat()

  const [car, setCar] = useState<Car | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  // A preview so the form can show a running total. The booking's real price is
  // calculated by the API from the vehicle's stored rate — this number is never
  // sent anywhere.
  const [estimatedTotal, setEstimatedTotal] = useState<number | null>(null)

  const [formData, setFormData] = useState<CreateBookingData>({
    carId,
    startDate: "",
    endDate: "",
    pickupLocation: "",
    returnLocation: "",
    driverLicense: "",
    notes: "",
  })

  useEffect(() => {
    const loadCar = async () => {
      if (!carId) return

      try {
        const carData = await carsService.getCarById(carId)
        setCar(carData)
      } catch (err) {
        setError(errorMessage(err, "book.loadFailed"))
      } finally {
        setLoading(false)
      }
    }

    loadCar()
  }, [carId, errorMessage])

  useEffect(() => {
    if (formData.startDate && formData.endDate && car) {
      calculatePrice()
    }
  }, [formData.startDate, formData.endDate, car])

  const calculatePrice = () => {
    if (!formData.startDate || !formData.endDate || !car) return

    const startDate = new Date(formData.startDate)
    const endDate = new Date(formData.endDate)
    const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))

    if (totalDays <= 0) {
      setEstimatedTotal(null)
      return
    }

    setEstimatedTotal(totalDays * car.pricePerDay)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!car || !user) return

    setSubmitting(true)
    setError("")

    try {
      // Validate dates
      const startDate = new Date(formData.startDate)
      const endDate = new Date(formData.endDate)
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      if (startDate < today) {
        setError(tErrors("startInPast"))
        return
      }

      if (endDate <= startDate) {
        setError(tErrors("endBeforeStart"))
        return
      }

      // Create booking
      const booking = await bookingsService.createBooking(formData)

      // Redirect to payment page
      router.push(`/bookings/${booking.id}/payment`)
    } catch (err) {
      setError(errorMessage(err, "book.failed"))
    } finally {
      setSubmitting(false)
    }
  }

  const getTotalDays = () => {
    if (!formData.startDate || !formData.endDate) return 0
    const startDate = new Date(formData.startDate)
    const endDate = new Date(formData.endDate)
    return Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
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
                <div className="space-y-4">
                  <div className="bg-muted rounded h-8 w-3/4"></div>
                  <div className="bg-muted rounded h-64"></div>
                </div>
                <div className="bg-muted rounded-lg h-64"></div>
              </div>
            </div>
          </main>
          <Footer />
        </div>
      </ProtectedRoute>
    )
  }

  if (!car) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen">
          <Header />
          <main className="container mx-auto px-4 py-8">
            <Alert variant="destructive">
              <AlertDescription>{error || tErrors("carNotFound")}</AlertDescription>
            </Alert>
          </main>
          <Footer />
        </div>
      </ProtectedRoute>
    )
  }

  const totalDays = getTotalDays()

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
            {/* Booking Form */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t("detailsTitle")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                      <Alert variant="destructive">
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}

                    {/* Date Selection */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="startDate">{t("startDate")}</Label>
                        <div className="relative">
                          <Calendar className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="startDate"
                            name="startDate"
                            type="date"
                            value={formData.startDate}
                            onChange={handleInputChange}
                            className="ps-10"
                            min={new Date().toISOString().split("T")[0]}
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="endDate">{t("endDate")}</Label>
                        <div className="relative">
                          <Calendar className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="endDate"
                            name="endDate"
                            type="date"
                            value={formData.endDate}
                            onChange={handleInputChange}
                            className="ps-10"
                            min={formData.startDate || new Date().toISOString().split("T")[0]}
                            required
                          />
                        </div>
                      </div>
                    </div>

                    {/* Location Selection */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="pickupLocation">{t("pickup")}</Label>
                        <div className="relative">
                          <MapPin className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="pickupLocation"
                            name="pickupLocation"
                            placeholder={t("pickupPlaceholder")}
                            value={formData.pickupLocation}
                            onChange={handleInputChange}
                            className="ps-10"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="returnLocation">{t("return")}</Label>
                        <div className="relative">
                          <MapPin className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="returnLocation"
                            name="returnLocation"
                            placeholder={t("returnPlaceholder")}
                            value={formData.returnLocation}
                            onChange={handleInputChange}
                            className="ps-10"
                            required
                          />
                        </div>
                      </div>
                    </div>

                    {/* Driver License */}
                    <div className="space-y-2">
                      <Label htmlFor="driverLicense">{t("licence")}</Label>
                      <div className="relative">
                        <FileText className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="driverLicense"
                          name="driverLicense"
                          placeholder={t("licencePlaceholder")}
                          value={formData.driverLicense}
                          onChange={handleInputChange}
                          className="ps-10"
                          required
                        />
                      </div>
                    </div>

                    {/* Additional Notes */}
                    <div className="space-y-2">
                      <Label htmlFor="notes">{t("notes")}</Label>
                      <Textarea
                        id="notes"
                        name="notes"
                        placeholder={t("notesPlaceholder")}
                        value={formData.notes}
                        onChange={handleInputChange}
                        rows={3}
                      />
                    </div>

                    <Button type="submit" className="w-full" size="lg" disabled={submitting || !estimatedTotal}>
                      {submitting ? t("submitting") : t("submit")}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Booking Summary */}
            <div className="space-y-6">
              {/* Car Details */}
              <Card>
                <CardHeader>
                  <CardTitle>{t("carTitle")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-4">
                    <img
                      src={car.images?.[0] || "/placeholder.svg?height=100&width=150&query=car"}
                      alt={car.name}
                      className="w-24 h-16 object-cover rounded"
                    />
                    <div className="flex-1">
                      <h3 className="font-semibold">{car.name}</h3>
                      <p className="text-sm text-muted-foreground">{tEnums(`category.${car.category}`)}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline">{tEnums(`transmission.${car.transmission}`)}</Badge>
                        <Badge variant="outline">{tCommon("seats", { count: car.seats })}</Badge>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Price Summary */}
              {estimatedTotal && totalDays > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CreditCard className="h-5 w-5" />
                      {t("costTitle")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex justify-between">
                      <span>{t("dailyRate")}</span>
                      <span>{price(car.pricePerDay)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t("numberOfDays")}</span>
                      <span>{tCommon("days", { count: totalDays })}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t("subtotal")}</span>
                      <span>{price(estimatedTotal)}</span>
                    </div>

                    <Separator />
                    <div className="flex justify-between text-lg font-semibold">
                      <span>{t("total")}</span>
                      <span className="text-primary">{price(estimatedTotal)}</span>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Booking Info */}
              {formData.startDate && formData.endDate && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t("summaryTitle")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t("startDate")}</span>
                      <span>{day(formData.startDate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t("endDate")}</span>
                      <span>{day(formData.endDate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t("length")}</span>
                      <span>{tCommon("days", { count: totalDays })}</span>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  )
}
