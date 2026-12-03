"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { CarCard } from "@/components/cars/car-card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"
import {
  Star,
  Users,
  Fuel,
  Settings,
  MapPin,
  Calendar,
  Gauge,
  Shield,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Phone,
  Mail,
} from "lucide-react"
import { useErrorMessage } from "@/hooks/use-error-message"
import { useFormat } from "@/hooks/use-format"
import { carsService, type Car } from "@/lib/cars"
import { SITE } from "@/lib/site"

export default function CarDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const carId = params.id as string
  const t = useTranslations("carDetail")
  const tRoot = useTranslations()
  const errorMessage = useErrorMessage()
  const { number, price } = useFormat()

  const [car, setCar] = useState<Car | null>(null)
  const [similarCars, setSimilarCars] = useState<Car[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [currentImageIndex, setCurrentImageIndex] = useState(0)

  useEffect(() => {
    const loadCarDetails = async () => {
      if (!carId) return

      setLoading(true)
      setError("")

      try {
        const [carData, similarCarsData] = await Promise.all([
          carsService.getCarById(carId),
          carsService.getSimilarCars(carId),
        ])

        setCar(carData)
        setSimilarCars(similarCarsData)
      } catch (err) {
        setError(errorMessage(err, "carDetail.loadFailed"))
      } finally {
        setLoading(false)
      }
    }

    loadCarDetails()
  }, [carId, errorMessage])

  const nextImage = () => {
    if (car?.images) {
      setCurrentImageIndex((prev) => (prev + 1) % car.images.length)
    }
  }

  const prevImage = () => {
    if (car?.images) {
      setCurrentImageIndex((prev) => (prev - 1 + car.images.length) % car.images.length)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen">
        <Header />
        <main className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-8">
            <div className="bg-muted rounded-lg h-96"></div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-muted rounded h-8 w-3/4"></div>
                <div className="bg-muted rounded h-4 w-1/2"></div>
                <div className="bg-muted rounded h-32"></div>
              </div>
              <div className="bg-muted rounded-lg h-64"></div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  if (error || !car) {
    return (
      <div className="min-h-screen">
        <Header />
        <main className="container mx-auto px-4 py-8">
          <Alert variant="destructive">
            <AlertDescription>{error || t("notFound")}</AlertDescription>
          </Alert>
          <div className="mt-6">
            <Button onClick={() => router.back()}>
              <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" />
              {tRoot("common.back")}
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    )
  }


  // The API tracks availability as a boolean; there is no "maintenance" state.
  const availabilityBadge = car.isAvailable
    ? { text: tRoot("enums.availability.available"), variant: "default" as const }
    : { text: tRoot("enums.availability.unavailable"), variant: "secondary" as const }

  return (
    <div className="min-h-screen">
      <Header />

      <main className="container mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
          <Link href="/" className="hover:text-primary">
            {tRoot("nav.home")}
          </Link>
          <span>/</span>
          <Link href="/cars" className="hover:text-primary">
            {tRoot("nav.cars")}
          </Link>
          <span>/</span>
          <span className="text-foreground">{car.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Image Gallery */}
            <Card className="overflow-hidden py-0">
              <div className="relative">
                <img
                  src={car.images?.[currentImageIndex] || "/placeholder.svg?height=400&width=600&query=car"}
                  alt={car.name}
                  className="w-full h-96 object-cover"
                />

                {/* Image Navigation */}
                {car.images && car.images.length > 1 && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="absolute start-4 top-1/2 -translate-y-1/2"
                      onClick={prevImage}
                      aria-label={t("previousImage")}
                    >
                      <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="absolute end-4 top-1/2 -translate-y-1/2"
                      onClick={nextImage}
                      aria-label={t("nextImage")}
                    >
                      <ChevronRight className="h-4 w-4 rtl:-scale-x-100" />
                    </Button>

                    {/* Image Indicators */}
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
                      {car.images.map((_, index) => (
                        <button
                          key={index}
                          className={`w-2 h-2 rounded-full transition-colors ${
                            index === currentImageIndex ? "bg-white" : "bg-white/50"
                          }`}
                          onClick={() => setCurrentImageIndex(index)}
                          aria-label={t("showImage", { number: number(index + 1) })}
                        />
                      ))}
                    </div>
                  </>
                )}

                {/* Status Badge */}
                <div className="absolute top-4 end-4">
                  <Badge variant={availabilityBadge.variant}>{availabilityBadge.text}</Badge>
                </div>

                {/* Rating */}
                {car.rating > 0 && (
                  <div className="absolute top-4 start-4 bg-black/70 text-white px-3 py-1 rounded flex items-center gap-1">
                    <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                    <span>{car.rating.toFixed(1)}</span>
                    <span className="text-sm">({tRoot("common.reviews", { count: car.reviewsCount })})</span>
                  </div>
                )}
              </div>
            </Card>

            {/* Car Details */}
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <CardTitle as="h1" className="text-2xl leading-tight">{car.name}</CardTitle>
                    <p className="text-muted-foreground mt-1">{tRoot(`enums.category.${car.category}`)}</p>
                  </div>
                  <div className="text-end">
                    <div className="text-3xl font-bold text-primary">{price(car.pricePerDay)}</div>
                    <div className="text-sm text-muted-foreground">{tRoot("common.perDay")}</div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Specifications */}
                <div>
                  <h2 className="font-semibold mb-4">{t("specs")}</h2>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="flex items-center gap-2">
                      <Settings className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{tRoot(`enums.transmission.${car.transmission}`)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{tRoot("common.seats", { count: car.seats })}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Fuel className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{tRoot(`enums.fuel.${car.fuelType}`)}</span>
                    </div>
                    {car.location && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm" dir="auto">{car.location}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{car.year}</span>
                    </div>
                    {car.mileage != null && (
                      <div className="flex items-center gap-2">
                        <Gauge className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{tRoot("common.kilometres", { amount: number(car.mileage) })}</span>
                      </div>
                    )}
                    {car.doors != null && (
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{tRoot("common.doors", { count: car.doors })}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{car.airConditioning ? t("airConditioning") : t("noAirConditioning")}</span>
                    </div>
                  </div>
                </div>

                {/* Description */}
                {car.description && (
                  <>
                    <Separator />
                    <div>
                      <h2 className="font-semibold mb-3">{t("description")}</h2>
                      <p className="text-muted-foreground leading-relaxed" dir="auto">{car.description}</p>
                    </div>
                  </>
                )}

                {/* Features */}
                {car.features && car.features.length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <h2 className="font-semibold mb-3">{t("features")}</h2>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {car.features.map((feature, index) => (
                          <div key={index} className="flex items-center gap-2 text-sm">
                            <div className="w-1.5 h-1.5 bg-primary rounded-full"></div>
                            <span dir="auto">{feature}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Booking Card */}
            <Card>
              <CardHeader>
                <CardTitle>{t("bookTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center">
                  <div className="text-3xl font-bold text-primary">{price(car.pricePerDay)}</div>
                  <div className="text-sm text-muted-foreground">{tRoot("common.perDay")}</div>
                </div>

                {car.isAvailable ? (
                  <Button className="w-full" size="lg" asChild>
                    <Link href={`/cars/${car.id}/book`}>{tRoot("common.bookNow")}</Link>
                  </Button>
                ) : (
                  <Button className="w-full" size="lg" disabled>
                    {t("unavailableNow")}
                  </Button>
                )}

                <div className="text-center">
                  <Button variant="outline" className="w-full bg-transparent" asChild>
                    <Link href="/contact">{t("ask")}</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Contact Info */}
            <Card>
              <CardHeader>
                <CardTitle>{t("helpTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-sm text-muted-foreground">
                  {t("helpBody")}
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <bdi dir="ltr">{SITE.phone}</bdi>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <bdi dir="ltr">{SITE.email}</bdi>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Similar Cars */}
        {similarCars.length > 0 && (
          <div className="mt-12">
            <h2 className="text-2xl font-bold mb-6">{t("similar")}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {similarCars.slice(0, 4).map((similarCar) => (
                <CarCard key={similarCar.id} car={similarCar} />
              ))}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
