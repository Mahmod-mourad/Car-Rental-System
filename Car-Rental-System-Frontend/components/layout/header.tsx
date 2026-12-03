"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useAuth } from "@/contexts/auth-context"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import {
  Car,
  Menu,
  X,
  User,
  Phone,
  Mail,
  MapPin,
  LogOut,
  Settings,
  BookOpen,
  Bell,
  LayoutDashboard,
  Shield,
} from "lucide-react"
import { notificationsService } from "@/lib/notifications"
import { SITE } from "@/lib/site"

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const { user, logout, isAuthenticated } = useAuth()
  const t = useTranslations("nav")
  const tCommon = useTranslations("common")

  const navigation = [
    { name: t("home"), href: "/" },
    { name: t("cars"), href: "/cars" },
    { name: t("bookings"), href: "/bookings" },
    { name: t("about"), href: "/about" },
    { name: t("contact"), href: "/contact" },
  ]

  const accountLinks = [
    { name: t("dashboard"), href: "/dashboard", Icon: LayoutDashboard },
    { name: t("profile"), href: "/profile", Icon: User },
    { name: t("bookings"), href: "/bookings", Icon: BookOpen },
    { name: t("settings"), href: "/settings", Icon: Settings },
    ...(user?.role === "admin" ? [{ name: t("admin"), href: "/admin", Icon: Shield }] : []),
  ]

  useEffect(() => {
    const loadNotificationCount = async () => {
      if (isAuthenticated) {
        try {
          // The API returns the unread count alongside the page, so the badge does
          // not need to pull every notification down to count them.
          setUnreadCount(await notificationsService.getUnreadCount())
        } catch (error) {
          console.error("Failed to load notifications:", error)
        }
      }
    }

    loadNotificationCount()
  }, [isAuthenticated])

  const handleLogout = async () => {
    try {
      await logout()
    } catch (error) {
      // Log the error but don't show it to user since logout should always work
      console.log("Logout completed:", error)
    }
  }

  return (
    <>
    <a
      href="#content"
      className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:font-medium focus:text-primary focus:shadow-md"
    >
      {tCommon("skipToContent")}
    </a>
    <header className="bg-background border-b border-border sticky top-0 z-50">
      <div className="bg-primary text-primary-foreground py-2">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-1 text-sm">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <div className="flex items-center gap-1">
                <Phone className="h-4 w-4" />
                <bdi dir="ltr">{SITE.phone}</bdi>
              </div>
              <div className="flex items-center gap-1">
                <Mail className="h-4 w-4" />
                <bdi dir="ltr">{SITE.email}</bdi>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              <span>{t("location")}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main header */}
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <div className="bg-primary text-primary-foreground p-2 rounded-lg">
              <Car className="h-6 w-6" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg text-primary">{tCommon("brand")}</span>
              <span className="text-xs text-muted-foreground">{tCommon("tagline")}</span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-8">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-foreground hover:text-primary transition-colors font-medium"
              >
                {item.name}
              </Link>
            ))}
          </nav>

          {/* Auth buttons */}
          <div className="hidden lg:flex items-center gap-3">
            {isAuthenticated && user ? (
              <div className="flex items-center gap-3">
                {/* Added notifications button */}
                <Button variant="ghost" size="sm" asChild className="relative">
                  <Link
                    href="/notifications"
                    aria-label={unreadCount > 0 ? t("unread", { count: unreadCount }) : t("notifications")}
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <Badge variant="destructive" className="absolute -top-1 -end-1 h-5 w-5 p-0 text-xs">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </Badge>
                    )}
                  </Link>
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      <span>{user.email}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    {accountLinks.map(({ name, href, Icon }) => (
                      <DropdownMenuItem key={href} asChild>
                        <Link href={href} className="flex items-center gap-2">
                          <Icon className="h-4 w-4" />
                          {name}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} className="flex items-center gap-2 text-destructive">
                      <LogOut className="h-4 w-4" />
                      {tCommon("logOut")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/settings" aria-label={t("settings")} title={t("settings")}>
                    <Settings className="h-4 w-4" />
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">
                    <User className="h-4 w-4" />
                    {tCommon("logIn")}
                  </Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/register">{tCommon("signUp")}</Link>
                </Button>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label={isMenuOpen ? tCommon("menuClose") : tCommon("menuOpen")}
            aria-expanded={isMenuOpen}
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="lg:hidden border-t border-border py-4">
            <nav className="flex flex-col gap-4">
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-foreground hover:text-primary transition-colors font-medium py-2"
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.name}
                </Link>
              ))}
              <div className="flex flex-col gap-2 pt-4 border-t border-border">
                {isAuthenticated && user ? (
                  <>
                    {accountLinks.map(({ name, href, Icon }) => (
                      <Link
                        key={href}
                        href={href}
                        className="flex items-center gap-2 text-foreground hover:text-primary transition-colors font-medium py-2"
                        onClick={() => setIsMenuOpen(false)}
                      >
                        <Icon className="h-4 w-4" />
                        {name}
                      </Link>
                    ))}
                    <button
                      onClick={() => {
                        handleLogout()
                        setIsMenuOpen(false)
                      }}
                      className="flex items-center gap-2 text-destructive hover:text-destructive/80 transition-colors font-medium py-2"
                    >
                      <LogOut className="h-4 w-4" />
                      {tCommon("logOut")}
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="flex items-center gap-2 text-foreground hover:text-primary transition-colors font-medium py-2"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <User className="h-4 w-4" />
                      {tCommon("logIn")}
                    </Link>
                    <Link
                      href="/register"
                      className="flex items-center gap-2 text-foreground hover:text-primary transition-colors font-medium py-2"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      {tCommon("signUp")}
                    </Link>
                    <Link
                      href="/settings"
                      className="flex items-center gap-2 text-foreground hover:text-primary transition-colors font-medium py-2"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      <Settings className="h-4 w-4" />
                      {t("settings")}
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
    {/* Skip target. One here saves an id on every page's loading, error and ready views. */}
    <span id="content" tabIndex={-1} className="block scroll-mt-40 outline-none" />
    </>
  )
}
