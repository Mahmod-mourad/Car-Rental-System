import { useCallback } from "react"
import { useTranslations, type MessageKeys, type Messages, type NestedKeyOf } from "next-intl"
import { ApiError } from "@/lib/api-client"

type ErrorKey = keyof Messages["errors"]
type MessageKey = MessageKeys<Messages, NestedKeyOf<Messages>>

const BY_MESSAGE: Record<string, ErrorKey> = {
  "Invalid email or password": "invalidCredentials",
  "This account has been deactivated": "accountDisabled",
  "Account no longer exists": "accountGone",
  "An account with that email already exists": "emailTaken",
  "The vehicle is already booked for the selected dates": "datesTaken",
  "Vehicle is not available for booking": "carUnavailable",
  "start_date cannot be in the past": "startInPast",
  "end_date must be after start_date": "endBeforeStart",
  "start_date and end_date must be valid dates": "invalidDates",
  "Booking is already cancelled": "alreadyCancelled",
  "Cannot cancel a completed booking": "cannotCancelCompleted",
  "Cannot pay for a cancelled booking": "cannotPayCancelled",
  "This booking is already paid in full": "alreadyPaid",
  "Booking not found": "bookingNotFound",
  "Vehicle not found": "carNotFound",
  "Notification not found": "notificationNotFound",
}

// These carry an id, so only the start of the message is fixed.
const BY_PREFIX: [string, ErrorKey][] = [
  ["Cannot change status from", "cannotChangeStatus"],
  ["Booking with ID", "bookingNotFound"],
  ["Vehicle with ID", "carNotFound"],
]

const BY_STATUS: Record<number, ErrorKey> = {
  400: "validation",
  401: "unauthorized",
  403: "forbidden",
  404: "notFound",
  409: "conflict",
}

function errorKey(error: unknown): ErrorKey | undefined {
  // fetch rejects with a TypeError when the server can't be reached.
  if (error instanceof TypeError) return "network"
  if (!(error instanceof ApiError)) return undefined

  return (
    BY_MESSAGE[error.message] ??
    BY_PREFIX.find(([prefix]) => error.message.startsWith(prefix))?.[1] ??
    BY_STATUS[error.status]
  )
}

/** Turns a caught error into translated text, so raw API text never reaches the screen. */
export function useErrorMessage() {
  const t = useTranslations()

  return useCallback(
    (error: unknown, fallbackKey: MessageKey) => {
      const key = errorKey(error)
      return key ? t(`errors.${key}`) : t(fallbackKey)
    },
    [t],
  )
}
