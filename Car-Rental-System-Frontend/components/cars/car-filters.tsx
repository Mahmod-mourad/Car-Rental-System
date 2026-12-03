"use client"

import { useState, useEffect } from "react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"
import { Search, Filter, X } from "lucide-react"
import { useFormat } from "@/hooks/use-format"
import { carsService, FUEL_TYPES, TRANSMISSIONS, type CarFilters, type Category } from "@/lib/cars"

interface CarFiltersProps {
  filters: CarFilters
  onFiltersChange: (filters: CarFilters) => void
  onSearch: () => void
  loading?: boolean
}

export function CarFiltersComponent({ filters, onFiltersChange, onSearch, loading }: CarFiltersProps) {
  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<string[]>([])
  const [priceRange, setPriceRange] = useState({ min: 0, max: 1000 })
  const [showFilters, setShowFilters] = useState(false)
  const t = useTranslations("cars")
  const tCommon = useTranslations("common")
  const tEnums = useTranslations("enums")
  const { price } = useFormat()

  useEffect(() => {
    const loadFilterData = async () => {
      try {
        const [categoriesData, brandsData, priceRangeData] = await Promise.all([
          carsService.getCategories(),
          carsService.getPopularBrands(),
          carsService.getPriceRange(),
        ])
        setCategories(categoriesData)
        setBrands(brandsData)
        setPriceRange(priceRangeData)
      } catch (error) {
        console.error("Failed to load filter data:", error)
      }
    }

    loadFilterData()
  }, [])

  const handleFilterChange = <K extends keyof CarFilters>(key: K, value: CarFilters[K]) => {
    onFiltersChange({ ...filters, [key]: value })
  }

  const clearFilters = () => {
    onFiltersChange({
      search: filters.search, // Keep search term
      page: 1,
    })
  }

  const hasActiveFilters = Object.keys(filters).some(
    (key) => key !== "search" && key !== "page" && key !== "limit" && filters[key as keyof CarFilters],
  )

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <Card className="py-0">
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-52">
              <Search className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchPlaceholder")}
                value={filters.search || ""}
                onChange={(e) => handleFilterChange("search", e.target.value)}
                className="ps-10"
                onKeyDown={(e) => e.key === "Enter" && onSearch()}
              />
            </div>
            <Button onClick={onSearch} disabled={loading}>
              {loading ? t("searching") : t("searchButton")}
            </Button>
            <Button variant="outline" onClick={() => setShowFilters(!showFilters)}>
              <Filter className="h-4 w-4" />
              {t("filters")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Filters Panel */}
      {showFilters && (
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">{t("filterTitle")}</CardTitle>
              <div className="flex gap-2">
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={clearFilters}>
                    <X className="h-4 w-4" />
                    {t("clear")}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowFilters(false)}
                  aria-label={t("closeFilters")}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Category Filter */}
              <div className="space-y-2">
                <Label>{t("category")}</Label>
                <Select
                  value={filters.category || "all"}
                  onValueChange={(value) => handleFilterChange("category", value === "all" ? undefined : (value as CarFilters["category"]))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("allCategories")}</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {tEnums(`category.${category.id}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Brand Filter */}
              <div className="space-y-2">
                <Label>{t("make")}</Label>
                <Select
                  value={filters.make || "all"}
                  onValueChange={(value) => handleFilterChange("make", value === "all" ? undefined : value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("allMakes")}</SelectItem>
                    {brands.map((brand) => (
                      <SelectItem key={brand} value={brand}>
                        {brand}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Transmission Filter */}
              <div className="space-y-2">
                <Label>{t("transmission")}</Label>
                <Select
                  value={filters.transmission || "all"}
                  onValueChange={(value) => handleFilterChange("transmission", value === "all" ? undefined : (value as CarFilters["transmission"]))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tCommon("all")}</SelectItem>
                    {TRANSMISSIONS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {tEnums(`transmission.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Fuel Type Filter */}
              <div className="space-y-2">
                <Label>{t("fuel")}</Label>
                <Select
                  value={filters.fuelType || "all"}
                  onValueChange={(value) => handleFilterChange("fuelType", value === "all" ? undefined : (value as CarFilters["fuelType"]))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tCommon("all")}</SelectItem>
                    {FUEL_TYPES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {tEnums(`fuel.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Price Range */}
            <div className="space-y-4">
              <Label>{t("priceRange")}</Label>
              <div className="px-2">
                <Slider
                  value={[filters.minPrice || priceRange.min, filters.maxPrice || priceRange.max]}
                  // One call: a second one would spread the old filters and drop the first.
                  onValueChange={([minPrice, maxPrice]) => onFiltersChange({ ...filters, minPrice, maxPrice })}
                  max={priceRange.max}
                  min={priceRange.min}
                  step={10}
                  className="w-full"
                />
                <div className="flex justify-between text-sm text-muted-foreground mt-2">
                  <span>{price(filters.minPrice || priceRange.min)}</span>
                  <span>{price(filters.maxPrice || priceRange.max)}</span>
                </div>
              </div>
            </div>

            {/* Seats Filter */}
            <div className="space-y-2">
              <Label>{t("minSeats")}</Label>
              <Select
                value={filters.minSeats?.toString() || "all"}
                onValueChange={(value) =>
                  handleFilterChange("minSeats", value === "all" ? undefined : Number.parseInt(value, 10))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tCommon("all")}</SelectItem>
                  {[2, 4, 5, 7, 8].map((count) => (
                    <SelectItem key={count} value={String(count)}>
                      {t("seatsAtLeast", { count })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Sort Options */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("sortBy")}</Label>
                <Select
                  value={filters.sortBy || "default"}
                  onValueChange={(value) => handleFilterChange("sortBy", value === "default" ? undefined : (value as CarFilters["sortBy"]))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">{t("sortDefault")}</SelectItem>
                    <SelectItem value="price">{t("sortPrice")}</SelectItem>
                    <SelectItem value="rating">{t("sortRating")}</SelectItem>
                    <SelectItem value="year">{t("sortYear")}</SelectItem>
                    <SelectItem value="name">{t("sortName")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>{t("sortOrder")}</Label>
                <Select
                  value={filters.sortOrder || "asc"}
                  onValueChange={(value) => handleFilterChange("sortOrder", value === "all" ? undefined : (value as CarFilters["sortOrder"]))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="asc">{t("ascending")}</SelectItem>
                    <SelectItem value="desc">{t("descending")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
