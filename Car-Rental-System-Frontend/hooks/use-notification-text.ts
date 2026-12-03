import { useLocale, useTranslations } from "next-intl"
import type { Notification } from "@/lib/notifications"

/** The title and body to show for a notification in the current language. */
export function useNotificationText() {
  const locale = useLocale()
  const t = useTranslations("notifications")

  // The API stores finished English sentences, so Arabic shows a general line per type.
  return ({ type, title, body }: Notification) =>
    locale === "en" ? { title, body } : { title: t(`titles.${type}`), body: t(`bodies.${type}`) }
}
