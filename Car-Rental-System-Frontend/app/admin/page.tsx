"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useAuth } from "@/contexts/auth-context"
import { adminService, type AdminUser } from "@/lib/admin"
import { carsService, type Car as CarModel } from "@/lib/cars"
import type { Booking, BookingStatus } from "@/lib/bookings"
import type { Payment } from "@/lib/payments"
import type { UserRole } from "@/lib/auth"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  AlertCircle,
  Eye,
  Edit,
  Trash2,
  Plus,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/hooks/use-toast"
import { useErrorMessage } from "@/hooks/use-error-message"
import { useFormat } from "@/hooks/use-format"

const BOOKING_STATUSES: BookingStatus[] = ["pending", "confirmed", "active", "completed", "cancelled"]

/** Ids are long; the end is enough to tell rows apart. */
function ShortId({ id }: { id: string }) {
  return <bdi dir="ltr">#{id.slice(-8)}</bdi>
}

/** The API stores names on the profile, so build one for display. */
function displayName(user: { firstName?: string | null; lastName?: string | null; email: string }): string {
  const full = [user.firstName, user.lastName].filter(Boolean).join(" ").trim()
  return full || user.email
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

interface AdminStats {
  totalUsers: number
  totalCars: number
  totalBookings: number
  totalRevenue: number
  activeBookings: number
  pendingBookings: number
  availableCars: number
  rentedCars: number
}

export default function AdminPage() {
  const t = useTranslations("admin")
  const tEnums = useTranslations("enums")
  const errorMessage = useErrorMessage()
  const { number, price, day, date, timestamp } = useFormat()
  const { user } = useAuth()
  const [stats, setStats] = useState<AdminStats>({
    totalUsers: 0,
    totalCars: 0,
    totalBookings: 0,
    totalRevenue: 0,
    activeBookings: 0,
    pendingBookings: 0,
    availableCars: 0,
    rentedCars: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [searchTerm, setSearchTerm] = useState("")
  const [carStatusFilter, setCarStatusFilter] = useState("all")
  const [bookingStatusFilter, setBookingStatusFilter] = useState("all")
  const [cars, setCars] = useState<CarModel[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [payments, setPayments] = useState<Payment[]>([])

  useEffect(() => {
    const loadAdminData = async () => {
      setLoading(true)
      setError("")

      try {
        const { users, bookings, payments, cars, stats } = await adminService.getDashboard()

        setCars(cars)
        setBookings(bookings)
        setUsers(users)
        setPayments(payments)
        setStats(stats)
      } catch (err) {
        setError(errorMessage(err, "admin.loadFailed"))
      } finally {
        setLoading(false)
      }
    }

    loadAdminData()
  }, [errorMessage])


  const filteredCars = cars.filter(car => {
    const matchesSearch = car.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         car.brand.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus =
      carStatusFilter === "all" || (carStatusFilter === "available") === car.isAvailable
    return matchesSearch && matchesStatus
  })

  const filteredBookings = bookings.filter(booking => {
    const matchesSearch = booking.car?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         booking.id.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = bookingStatusFilter === "all" || booking.status === bookingStatusFilter
    return matchesSearch && matchesStatus
  })

  // CRUD Functions for Cars
  const deleteCar = async (carId: string) => {
    try {
      await carsService.deleteCar(carId)
      setCars((prev) => prev.filter((car) => car.id !== carId))

      toast({
        title: t("carDeleted"),
        description: t("carDeletedBody"),
      })
    } catch (error) {
      toast({
        title: t("carDeleteFailed"),
        description: errorMessage(error, "errors.generic"),
        variant: "destructive",
      })
    }
  }

  const updateCarStatus = async (carId: string, isAvailable: boolean) => {
    try {
      await carsService.updateCar(carId, { isAvailable })
      setCars((prev) => prev.map((car) => (car.id === carId ? { ...car, isAvailable } : car)))

      toast({
        title: t("carStatusUpdated"),
      })
    } catch (error) {
      toast({
        title: t("carStatusFailed"),
        description: errorMessage(error, "errors.generic"),
        variant: "destructive",
      })
    }
  }

  // CRUD Functions for Bookings
  const updateBookingStatus = async (
    bookingId: string,
    newStatus: BookingStatus,
  ) => {
    try {
      await adminService.setBookingStatus(bookingId, newStatus)
      setBookings((prev) =>
        prev.map((booking) =>
          booking.id === bookingId ? { ...booking, status: newStatus } : booking,
        ),
      )

      toast({
        title: t("bookingUpdated"),
      })
    } catch (error) {
      toast({
        title: t("bookingUpdateFailed"),
        description: errorMessage(error, "errors.generic"),
        variant: "destructive",
      })
    }
  }

  // The API has no delete for bookings — a booking is cancelled, which keeps the
  // record and frees the dates. Dropping the row would lose history a rental
  // business needs.
  const cancelBooking = async (bookingId: string) => {
    try {
      await adminService.setBookingStatus(bookingId, "cancelled")
      setBookings((prev) =>
        prev.map((booking) =>
          booking.id === bookingId ? { ...booking, status: "cancelled" as const } : booking,
        ),
      )

      toast({
        title: t("bookingCancelled"),
        description: t("bookingCancelledBody"),
      })
    } catch (error) {
      toast({
        title: t("bookingCancelFailed"),
        description: errorMessage(error, "errors.generic"),
        variant: "destructive",
      })
    }
  }


  if (!user || user.role !== "admin") {
    return (
      <ProtectedRoute>
        <div className="min-h-screen">
          <Header />
          <main className="container mx-auto px-4 py-8">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{t("noAccess")}</AlertDescription>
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
          {/* Welcome Section */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-4 min-w-0">
                <Avatar className="w-12 h-12 shrink-0">
                  <AvatarFallback>
                    {initials(user.email)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <h1 className="text-3xl font-bold">{t("title")}</h1>
                  <p className="text-muted-foreground break-words">{t("welcome", { name: user.email })}</p>
                </div>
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
              <div className="animate-pulse bg-muted rounded-lg h-64"></div>
            </div>
          )}

          {/* Stats Cards */}
          {!loading && (
            <>
              <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {[
                  { label: t("totalUsers"), value: number(stats.totalUsers) },
                  { label: t("totalCars"), value: number(stats.totalCars) },
                  { label: t("totalBookings"), value: number(stats.totalBookings) },
                  { label: t("totalRevenue"), value: price(stats.totalRevenue) },
                  { label: t("activeBookings"), value: number(stats.activeBookings) },
                  { label: t("pendingBookings"), value: number(stats.pendingBookings) },
                  { label: t("availableCars"), value: number(stats.availableCars) },
                  { label: t("unavailableCars"), value: number(stats.rentedCars) },
                ].map(({ label, value }) => (
                  <div key={label} className="flex flex-col justify-between gap-1 rounded-xl border bg-card p-4">
                    <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
                    <dd className="text-xl sm:text-2xl font-bold break-words">{value}</dd>
                  </div>
                ))}
              </dl>

              {/* Admin Tabs */}
              <Tabs defaultValue="cars" className="space-y-6">
                <TabsList className="grid h-auto w-full grid-cols-2 sm:grid-cols-4">
                  <TabsTrigger value="cars">{t("tabCars")}</TabsTrigger>
                  <TabsTrigger value="bookings">{t("tabBookings")}</TabsTrigger>
                  <TabsTrigger value="users">{t("tabUsers")}</TabsTrigger>
                  <TabsTrigger value="payments">{t("tabPayments")}</TabsTrigger>
                </TabsList>

                {/* Cars Management */}
                <TabsContent value="cars" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <CardTitle>{t("manageCars")}</CardTitle>
                        <Button asChild>
                          <Link href="/admin/cars/new">
                            <Plus className="h-4 w-4" />
                            {t("addCar")}
                          </Link>
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-4 mb-4">
                        <div className="flex-1 min-w-52">
                          <Input
                            placeholder={t("searchCars")}
                            aria-label={t("searchCars")}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="max-w-sm"
                          />
                        </div>
                        <Select value={carStatusFilter} onValueChange={setCarStatusFilter}>
                          <SelectTrigger className="w-48" aria-label={t("carStatus")}>
                            <SelectValue placeholder={t("carStatus")} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">{t("allStatuses")}</SelectItem>
                            <SelectItem value="available">{tEnums("availability.available")}</SelectItem>
                            <SelectItem value="unavailable">{tEnums("availability.unavailable")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("colPhoto")}</TableHead>
                            <TableHead>{t("colName")}</TableHead>
                            <TableHead>{t("colMake")}</TableHead>
                            <TableHead>{t("colPrice")}</TableHead>
                            <TableHead>{t("colStatus")}</TableHead>
                            <TableHead>{t("colActions")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredCars.map((car) => {
                            return (
                              <TableRow key={car.id}>
                                <TableCell>
                                  <img
                                    src={car.images[0] || "/placeholder.svg"}
                                    alt={car.name}
                                    className="w-16 h-12 object-cover rounded"
                                  />
                                </TableCell>
                                <TableCell className="font-medium">{car.name}</TableCell>
                                <TableCell>{car.brand}</TableCell>
                                <TableCell>{price(car.pricePerDay)}</TableCell>
                                <TableCell>
                                  <Select
                                    value={car.isAvailable ? "available" : "unavailable"}
                                    onValueChange={(value) => updateCarStatus(car.id, value === "available")}
                                  >
                                    <SelectTrigger className="w-32" aria-label={t("colStatus")}>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="available">{tEnums("availability.available")}</SelectItem>
                                      <SelectItem value="unavailable">{tEnums("availability.unavailable")}</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell>
                                  <div className="flex gap-2">
                                    <Button variant="ghost" size="sm" asChild>
                                      <Link href={`/cars/${car.id}`} aria-label={t("viewItem")}>
                                        <Eye className="h-4 w-4" />
                                      </Link>
                                    </Button>
                                    <Button variant="ghost" size="sm" asChild>
                                      <Link href={`/admin/cars/${car.id}/edit`} aria-label={t("editItem")}>
                                        <Edit className="h-4 w-4" />
                                      </Link>
                                    </Button>
                                    <Button 
                                      variant="ghost" 
                                      size="sm"
                                      aria-label={t("deleteItem")}
                                      onClick={() => {
                                        if (confirm(t("deleteCarConfirm"))) {
                                          deleteCar(car.id)
                                        }
                                      }}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Bookings Management */}
                <TabsContent value="bookings" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>{t("manageBookings")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-4 mb-4">
                        <div className="flex-1 min-w-52">
                          <Input
                            placeholder={t("searchBookings")}
                            aria-label={t("searchBookings")}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="max-w-sm"
                          />
                        </div>
                        <Select value={bookingStatusFilter} onValueChange={setBookingStatusFilter}>
                          <SelectTrigger className="w-48" aria-label={t("bookingStatus")}>
                            <SelectValue placeholder={t("bookingStatus")} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">{t("allStatuses")}</SelectItem>
                            {BOOKING_STATUSES.map((status) => (
                              <SelectItem key={status} value={status}>
                                {tEnums(`bookingStatus.${status}`)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("colBooking")}</TableHead>
                            <TableHead>{t("colCar")}</TableHead>
                            <TableHead>{t("colUser")}</TableHead>
                            <TableHead>{t("colDates")}</TableHead>
                            <TableHead>{t("colAmount")}</TableHead>
                            <TableHead>{t("colStatus")}</TableHead>
                            <TableHead>{t("colActions")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredBookings.map((booking) => {
                            const customer = users.find((u) => u.id === booking.userId)
                            return (
                              <TableRow key={booking.id}>
                                <TableCell className="font-medium"><ShortId id={booking.id} /></TableCell>
                                <TableCell>{booking.car?.name}</TableCell>
                                <TableCell>{customer ? displayName(customer) : "—"}</TableCell>
                                <TableCell>
                                  <div className="text-sm">
                                    <div>{t("from", { date: day(booking.startDate) })}</div>
                                    <div>{t("to", { date: day(booking.endDate) })}</div>
                                  </div>
                                </TableCell>
                                <TableCell>{price(booking.totalAmount)}</TableCell>
                                <TableCell>
                                  <Select value={booking.status} onValueChange={(value) => updateBookingStatus(booking.id, value as BookingStatus)}>
                                    <SelectTrigger className="w-32" aria-label={t("colStatus")}>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {BOOKING_STATUSES.map((status) => (
                                        <SelectItem key={status} value={status}>
                                          {tEnums(`bookingStatus.${status}`)}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell>
                                  <div className="flex gap-2">
                                    <Button variant="ghost" size="sm" asChild>
                                      <Link href={`/bookings/${booking.id}/confirmation`} aria-label={t("viewItem")}>
                                        <Eye className="h-4 w-4" />
                                      </Link>
                                    </Button>
                                    <Button 
                                      variant="ghost" 
                                      size="sm"
                                      aria-label={t("cancelBooking")}
                                      title={t("cancelBooking")}
                                      onClick={() => {
                                        if (confirm(t("cancelBookingConfirm"))) {
                                          cancelBooking(booking.id)
                                        }
                                      }}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )
                          })}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Users Management */}
                <TabsContent value="users" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>{t("manageUsers")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("colName")}</TableHead>
                            <TableHead>{t("colEmail")}</TableHead>
                            <TableHead>{t("colAccount")}</TableHead>
                            <TableHead>{t("colRole")}</TableHead>
                            <TableHead>{t("colJoined")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {users.map((user) => (
                            <TableRow key={user.id}>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <Avatar className="w-8 h-8">
                                    <AvatarFallback>
                                      {initials(displayName(user))}
                                    </AvatarFallback>
                                  </Avatar>
                                  <span className="font-medium">{displayName(user)}</span>
                                </div>
                              </TableCell>
                              <TableCell>{user.email}</TableCell>
                              <TableCell>{tEnums(user.isActive ? "account.active" : "account.disabled")}</TableCell>
                              <TableCell>
                                <Badge variant={user.role === "admin" ? "default" : "secondary"}>
                                  {tEnums(`role.${user.role as UserRole}`)}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                {date(user.createdAt)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Payments Management */}
                <TabsContent value="payments" className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>{t("managePayments")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t("colTransaction")}</TableHead>
                            <TableHead>{t("colBooking")}</TableHead>
                            <TableHead>{t("colAmount")}</TableHead>
                            <TableHead>{t("colMethod")}</TableHead>
                            <TableHead>{t("colStatus")}</TableHead>
                            <TableHead>{t("colDate")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {payments.map((payment) => (
                            <TableRow key={payment.id}>
                              <TableCell className="font-medium"><ShortId id={payment.transactionId || payment.id} /></TableCell>
                              <TableCell><ShortId id={payment.bookingId} /></TableCell>
                              <TableCell>{price(payment.amount)}</TableCell>
                              <TableCell>
                                {tEnums(`paymentMethod.${payment.method}`)}
                              </TableCell>
                              <TableCell>
                                <Badge variant={
                                  payment.status === "completed" ? "default" :
                                  payment.status === "pending" ? "secondary" :
                                  payment.status === "failed" ? "destructive" : "outline"
                                }>
                                  {tEnums(`paymentStatus.${payment.status}`)}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                {timestamp(payment.createdAt)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </>
          )}
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  )
}
