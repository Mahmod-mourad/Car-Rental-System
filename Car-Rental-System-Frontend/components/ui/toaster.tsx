"use client"

import { useLocale, useTranslations } from "next-intl"
import { directionOf } from "@/i18n/config"
import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

export function Toaster() {
  const { toasts } = useToast()
  const label = useTranslations("nav")("notifications")
  const rtl = directionOf(useLocale()) === "rtl"

  return (
    <ToastProvider label={label} swipeDirection={rtl ? "left" : "right"}>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        return (
          <Toast key={id} {...props}>
            <div className="grid gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport label={label} />
    </ToastProvider>
  )
}
