"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  ChevronRight,
  Car,
  Save,
  X,
  Plus,
  Trash2
} from "lucide-react"
import { toast } from "@/hooks/use-toast"
import { useErrorMessage } from "@/hooks/use-error-message"
import { CAR_COLORS, normalizeColor } from "@/lib/colors"
import Link from "next/link"
import { useTranslations } from "next-intl"
import {
  CAR_CATEGORIES,
  FUEL_TYPES,
  TRANSMISSIONS,
  carsService,
  type Car as CarModel,
  type CarCategory,
  type FuelType,
  type Transmission,
} from "@/lib/cars"

export default function EditCarPage() {
  const tEnums = useTranslations("enums")
  const t = useTranslations("carForm")
  const tCommon = useTranslations("common")
  const tNav = useTranslations("nav")
  const tAdmin = useTranslations("admin")
  const errorMessage = useErrorMessage()
  const router = useRouter()
  const params = useParams()
  const carId = params.id as string
  
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [car, setCar] = useState<CarModel | null>(null)
  const [formData, setFormData] = useState({
    brand: "",
    model: "",
    year: "",
    category: "",
    transmission: "",
    fuelType: "",
    seats: "",
    pricePerDay: "",
    mileage: "",
    color: "",
    description: "",
    features: [] as string[],
    images: [] as string[],
    isAvailable: true,
    location: "",
  })

  const [newFeature, setNewFeature] = useState("")
  const [newImage, setNewImage] = useState("")

  useEffect(() => {
    let cancelled = false

    carsService
      .getCarById(carId)
      .then((foundCar) => {
        if (cancelled) return

        setCar(foundCar)
        setFormData({
          brand: foundCar.brand,
          model: foundCar.model,
          year: foundCar.year.toString(),
          category: foundCar.category,
          transmission: foundCar.transmission,
          fuelType: foundCar.fuelType,
          seats: foundCar.seats.toString(),
          pricePerDay: foundCar.pricePerDay.toString(),
          mileage: foundCar.mileage?.toString() || "",
          color: foundCar.color ? normalizeColor(foundCar.color) : "",
          description: foundCar.description || "",
          features: foundCar.features,
          images: foundCar.images,
          isAvailable: foundCar.isAvailable,
          location: foundCar.location || "",
        })
      })
      .catch((error) => {
        if (cancelled) return

        toast({
          title: t("loadFailed"),
          description: errorMessage(error, "errors.generic"),
          variant: "destructive",
        })
        router.push("/admin")
      })

    return () => {
      cancelled = true
    }
  }, [carId, router, t, errorMessage])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSelectChange = (name: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const addFeature = () => {
    if (newFeature.trim() && !formData.features.includes(newFeature.trim())) {
      setFormData(prev => ({
        ...prev,
        features: [...prev.features, newFeature.trim()]
      }))
      setNewFeature("")
    }
  }

  const removeFeature = (feature: string) => {
    setFormData(prev => ({
      ...prev,
      features: prev.features.filter(f => f !== feature)
    }))
  }

  const addImage = () => {
    if (newImage.trim() && !formData.images.includes(newImage.trim())) {
      setFormData(prev => ({
        ...prev,
        images: [...prev.images, newImage.trim()]
      }))
      setNewImage("")
    }
  }

  const removeImage = (image: string) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter(img => img !== image)
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      // Validate required fields
      const requiredFields = ['brand', 'model', 'year', 'category', 'pricePerDay']
      const missingFields = requiredFields.filter(field => !formData[field as keyof typeof formData])
      
      if (missingFields.length > 0) {
        toast({
          title: t("missingTitle"),
          description: t("missingBody"),
          variant: "destructive",
        })
        return
      }

      await carsService.updateCar(carId, {
        brand: formData.brand,
        model: formData.model,
        year: Number.parseInt(formData.year, 10),
        category: formData.category as CarCategory,
        transmission: formData.transmission as Transmission,
        fuelType: formData.fuelType as FuelType,
        seats: formData.seats ? Number.parseInt(formData.seats, 10) : undefined,
        pricePerDay: Number.parseFloat(formData.pricePerDay),
        description: formData.description || undefined,
        color: formData.color || undefined,
        mileage: formData.mileage ? Number.parseInt(formData.mileage, 10) : undefined,
        location: formData.location || undefined,
        features: formData.features,
        images: formData.images,
        isAvailable: formData.isAvailable,
      })

      toast({
        title: t("updated"),
        description: t("updatedBody"),
      })

      // Redirect to admin cars page
      router.push("/admin")
    } catch (error) {
      toast({
        title: t("updateFailed"),
        description: errorMessage(error, "errors.generic"),
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!car) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-background">
          <Header />
          <main className="container mx-auto px-4 py-8">
            <div className="text-center">
              <p>{tCommon("loading")}</p>
            </div>
          </main>
          <Footer />
        </div>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-background">
        <Header />
      
        <main>
        {/* Hero Section */}
        <section className="bg-muted border-b border-border py-8">
          <div className="container mx-auto px-4">
            <div className="flex flex-wrap items-center gap-4 mb-6">
              <Link href="/admin" className="text-muted-foreground hover:text-primary transition-colors">
                {tAdmin("title")}
              </Link>
              <ChevronRight className="h-4 w-4 text-muted-foreground rtl:-scale-x-100" />
              <Link href="/admin" className="text-muted-foreground hover:text-primary transition-colors">
                {tNav("cars")}
              </Link>
              <ChevronRight className="h-4 w-4 text-muted-foreground rtl:-scale-x-100" />
              <span className="text-primary font-medium">{t("editTitle")}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="bg-primary text-primary-foreground p-3 rounded-lg">
                <Car className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-foreground">{t("editTitle")}</h1>
                <p className="text-muted-foreground">{car.name}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Form Section */}
        <section className="py-8">
          <div className="container mx-auto px-4">
            <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-8">
              {/* Basic Information */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Car className="h-5 w-5" />
                    {t("basicTitle")}
                  </CardTitle>
                  <CardDescription>
                    {t("basicEdit")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="brand">{t("make")}</Label>
                      <Input
                        id="brand"
                        name="brand"
                        value={formData.brand}
                        onChange={handleInputChange}
                        placeholder={t("makePlaceholder")}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="model">{t("model")}</Label>
                      <Input
                        id="model"
                        name="model"
                        value={formData.model}
                        onChange={handleInputChange}
                        placeholder={t("modelPlaceholder")}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="year">{t("year")}</Label>
                      <Input
                        id="year"
                        name="year"
                        type="number"
                        value={formData.year}
                        onChange={handleInputChange}
                        placeholder="2024"
                        min="1900"
                        max="2030"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="category">{t("category")}</Label>
                      <Select value={formData.category} onValueChange={(value) => handleSelectChange("category", value)}>
                        <SelectTrigger id="category" className="w-full">
                          <SelectValue placeholder={t("chooseCategory")} />
                        </SelectTrigger>
                        <SelectContent>
                          {CAR_CATEGORIES.map((value) => (
                            <SelectItem key={value} value={value}>
                              {tEnums(`category.${value}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="transmission">{t("transmission")}</Label>
                      <Select value={formData.transmission} onValueChange={(value) => handleSelectChange("transmission", value)}>
                        <SelectTrigger id="transmission" className="w-full">
                          <SelectValue placeholder={t("chooseTransmission")} />
                        </SelectTrigger>
                        <SelectContent>
                          {TRANSMISSIONS.map((value) => (
                            <SelectItem key={value} value={value}>
                              {tEnums(`transmission.${value}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fuelType">{t("fuel")}</Label>
                      <Select value={formData.fuelType} onValueChange={(value) => handleSelectChange("fuelType", value)}>
                        <SelectTrigger id="fuelType" className="w-full">
                          <SelectValue placeholder={t("chooseFuel")} />
                        </SelectTrigger>
                        <SelectContent>
                          {FUEL_TYPES.map((value) => (
                            <SelectItem key={value} value={value}>
                              {tEnums(`fuel.${value}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="seats">{t("seats")}</Label>
                      <Input
                        id="seats"
                        name="seats"
                        type="number"
                        value={formData.seats}
                        onChange={handleInputChange}
                        placeholder="5"
                        min="1"
                        max="15"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="color">{t("color")}</Label>
                      <Select value={formData.color} onValueChange={(value) => handleSelectChange("color", value)}>
                        <SelectTrigger id="color" className="w-full">
                          <SelectValue placeholder={t("chooseColor")} />
                        </SelectTrigger>
                        <SelectContent>
                          {CAR_COLORS.map((color) => (
                            <SelectItem key={color} value={color}>
                              {tEnums(`color.${color}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="mileage">{t("mileage")}</Label>
                      <Input
                        id="mileage"
                        name="mileage"
                        type="number"
                        value={formData.mileage}
                        onChange={handleInputChange}
                        placeholder="50000"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="location">{t("location")}</Label>
                      <Input
                        id="location"
                        name="location"
                        value={formData.location}
                        onChange={handleInputChange}
                        placeholder={t("locationPlaceholder")}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Pricing */}
              <Card>
                <CardHeader>
                  <CardTitle>{t("pricingTitle")}</CardTitle>
                  <CardDescription>
                    {t("pricingEdit")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="pricePerDay">{t("pricePerDay")}</Label>
                      <Input
                        id="pricePerDay"
                        name="pricePerDay"
                        type="number"
                        value={formData.pricePerDay}
                        onChange={handleInputChange}
                        placeholder="200"
                        min="0"
                        required
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Description */}
              <Card>
                <CardHeader>
                  <CardTitle>{t("descriptionTitle")}</CardTitle>
                  <CardDescription>
                    {t("descriptionEdit")}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Label htmlFor="description">{t("descriptionLabel")}</Label>
                    <Textarea
                      id="description"
                      name="description"
                      value={formData.description}
                      onChange={handleInputChange}
                      placeholder={t("descriptionPlaceholder")}
                      rows={4}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Features */}
              <Card>
                <CardHeader>
                  <CardTitle>{t("featuresTitle")}</CardTitle>
                  <CardDescription>
                    {t("featuresEdit")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <Input
                      value={newFeature}
                      onChange={(e) => setNewFeature(e.target.value)}
                      placeholder={t("featurePlaceholder")}
                      aria-label={t("featurePlaceholder")}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addFeature())}
                    />
                    <Button type="button" onClick={addFeature} size="sm" aria-label={t("addFeature")}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {formData.features.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {formData.features.map((feature, index) => (
                        <Badge key={index} variant="secondary" className="flex items-center gap-1">
                          {feature}
                          <button
                            type="button"
                            onClick={() => removeFeature(feature)}
                            aria-label={t("removeFeature", { feature })}
                            className="inline-flex size-6 items-center justify-center hover:text-destructive"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Images */}
              <Card>
                <CardHeader>
                  <CardTitle>{t("imagesTitle")}</CardTitle>
                  <CardDescription>
                    {t("imagesEdit")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <Input
                      value={newImage}
                      onChange={(e) => setNewImage(e.target.value)}
                      placeholder={t("imagePlaceholder")}
                      aria-label={t("imagePlaceholder")}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addImage())}
                    />
                    <Button type="button" onClick={addImage} size="sm" aria-label={t("addImage")}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {formData.images.length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {formData.images.map((image, index) => (
                        <div key={index} className="relative group">
                          <img
                            src={image}
                            alt={t("imageAlt", { number: index + 1 })}
                            className="w-full h-32 object-cover rounded-lg"
                            onError={(e) => {
                              // Stops a missing placeholder from firing this again and again.
                              if (!e.currentTarget.src.endsWith("/placeholder.svg")) {
                                e.currentTarget.src = "/placeholder.svg"
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => removeImage(image)}
                            aria-label={t("removeImage", { number: index + 1 })}
                            className="absolute top-2 end-2 inline-flex size-6 items-center justify-center bg-destructive text-destructive-foreground rounded-full"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Submit Buttons */}
              <div className="flex gap-4 justify-end">
                <Button type="button" variant="outline" onClick={() => router.push("/admin")}>
                  {tCommon("cancel")}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      {tCommon("saving")}
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      {tCommon("saveChanges")}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </section>
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  )
}
