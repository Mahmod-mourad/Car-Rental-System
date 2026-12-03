import { useLocale, useTranslations } from "next-intl"
import type { Locale } from "@/i18n/config"

// Plain "ar-SA" would print Hijri dates and Arabic-Indic digits.
const TAGS: Record<Locale, string> = { en: "en-GB", ar: "ar-SA-u-ca-gregory-nu-latn" }

const DATE: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }

export function useFormat() {
  const tag = TAGS[useLocale()]
  const t = useTranslations("common")

  const number = (value: number) => new Intl.NumberFormat(tag).format(value)

  const price = (value: number) =>
    t("price", { amount: new Intl.NumberFormat(tag, { maximumFractionDigits: 2 }).format(value) })

  const formatDate = (value: string | Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(tag, options).format(new Date(value))

  /** Date-only values such as booking dates. Read as UTC so they can't slip back a day. */
  const day = (value: string | Date) => formatDate(value, { ...DATE, timeZone: "UTC" })

  /** The day a moment fell on in Riyadh: member since, joined. */
  const date = (value: string | Date) => formatDate(value, { ...DATE, timeZone: "Asia/Riyadh" })

  const timestamp = (value: string | Date) =>
    formatDate(value, { ...DATE, hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" })

  return { number, price, day, date, timestamp }
}
