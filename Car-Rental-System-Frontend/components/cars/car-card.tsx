"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Star, Users, Fuel, Settings, MapPin, DoorOpen } from "lucide-react"
import { useFormat } from "@/hooks/use-format"
import type { Car } from "@/lib/cars"

interface CarCardProps {
  car: Car
  /** h2 where the cards sit straight under the page title. */
  headingLevel?: "h2" | "h3"
  /** Home page extras: "Popular" badge, review count and door count. */
  featured?: boolean
}

export function CarCard({ car, headingLevel: Heading = "h3", featured = false }: CarCardProps) {
  const t = useTranslations()
  const { price } = useFormat()

  // The API tracks a vehicle as available or not. There is no separate
  // "maintenance" state, so the card no longer claims one.
  const availabilityBadge = car.isAvailable
    ? { text: t("enums.availability.available"), variant: "default" as const }
    : { text: t("enums.availability.unavailable"), variant: "secondary" as const }

  return (
    <Card className="gap-0 py-0 overflow-hidden transition-shadow hover:shadow-md group">
      <div className="relative">
        <img
          src={car.images?.[0] || "/placeholder.svg?height=200&width=300&query=car"}
          alt={car.name}
          className="w-full h-48 object-cover"
          onError={(e) => {
            // Stops a missing placeholder from firing this again and again.
            if (!e.currentTarget.src.endsWith("/placeholder.svg")) {
              e.currentTarget.src = "/placeholder.svg"
            }
          }}
        />
        <div className="absolute top-4 end-4 flex flex-col items-end gap-2">
          <Badge variant={availabilityBadge.variant}>{availabilityBadge.text}</Badge>
          {featured && car.isFeatured && (
            <Badge className="border-transparent bg-amber-400 text-amber-950">{t("featured.badge")}</Badge>
          )}
        </div>
        {(car.rating > 0 || featured) && (
          <div className="absolute top-4 start-4 bg-black/70 text-white px-2 py-1 rounded flex items-center gap-1 text-sm">
            {car.rating > 0 && (
              <>
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                <span>{car.rating.toFixed(1)}</span>
              </>
            )}
            {featured && <span>{t("common.reviews", { count: car.reviewsCount })}</span>}
          </div>
        )}
      </div>

      <CardContent className="flex-1 p-4">
        <div className="flex h-full flex-col gap-3">
          {/* Car name and category */}
          <div>
            <Heading className="font-semibold text-lg text-foreground">
              {car.name}
            </Heading>
            <p className="text-sm text-muted-foreground">{t(`enums.category.${car.category}`)}</p>
          </div>

          {/* Features */}
          <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <Settings className="h-3 w-3" />
              <span>{t(`enums.transmission.${car.transmission}`)}</span>
            </div>
            <div className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              <span>{t("common.seats", { count: car.seats })}</span>
            </div>
            <div className="flex items-center gap-1">
              <Fuel className="h-3 w-3" />
              <span>{t(`enums.fuel.${car.fuelType}`)}</span>
            </div>
            {featured && car.doors && (
              <div className="flex items-center gap-1">
                <DoorOpen className="h-3 w-3" />
                <span>{t("common.doors", { count: car.doors })}</span>
              </div>
            )}
            {car.location && (
              <div className="flex items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0" />
                <span>
                  <bdi>{car.location}</bdi>
                </span>
              </div>
            )}
          </div>

          {/* Price and action */}
          <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-3 border-t border-border">
            <div>
              <span className="text-2xl font-bold text-primary">{price(car.pricePerDay)}</span>{" "}
              <span className="text-muted-foreground text-sm">{t("common.perDay")}</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/cars/${car.id}`}>{t("cars.details")}</Link>
              </Button>
              {car.isAvailable && (
                <Button size="sm" asChild>
                  <Link href={`/cars/${car.id}/book`}>{t("common.bookNow")}</Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
