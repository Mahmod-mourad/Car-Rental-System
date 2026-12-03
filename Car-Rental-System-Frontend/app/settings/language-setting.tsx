"use client"

import { useOptimistic, useState, useTransition } from "react"
import { useLocale, useTranslations } from "next-intl"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { isLocale, type Locale } from "@/i18n/config"
import { setLocale } from "./actions"

// Each name is written in its own language and font, whatever the page is set to.
const OPTIONS = [
  { value: "en", key: "english", dir: "ltr", font: "font-(family-name:--font-plex)" },
  { value: "ar", key: "arabic", dir: "rtl", font: "font-(family-name:--font-plex-arabic)" },
] as const

export function LanguageSetting() {
  const locale = useLocale()
  const t = useTranslations("settings")
  const [isPending, startTransition] = useTransition()
  // Falls back to the page's language by itself if saving fails.
  const [choice, setChoice] = useOptimistic(locale)
  const [result, setResult] = useState<Locale | "failed" | null>(null)

  const choose = (next: string) => {
    if (isPending || !isLocale(next)) return

    setResult(null)
    startTransition(async () => {
      setChoice(next)
      try {
        // Setting the cookie in a server action re-renders the page in the new language.
        await setLocale(next)
        setResult(next)
      } catch (error) {
        console.error("Failed to save the language:", error)
        setResult("failed")
      }
    })
  }

  return (
    <fieldset>
      <legend id="language-title" className="text-lg font-semibold text-foreground">
        {t("languageTitle")}
      </legend>
      <p id="language-hint" className="text-sm text-muted-foreground leading-relaxed mt-1 mb-4">
        {t("languageHint")}
      </p>
      {/* aria-disabled, because a truly disabled radio would drop keyboard focus. */}
      <RadioGroup
        value={choice}
        onValueChange={choose}
        aria-labelledby="language-title"
        aria-describedby="language-hint"
        aria-disabled={isPending}
        className="aria-disabled:opacity-60"
      >
        {OPTIONS.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md border px-4 py-2 has-data-[state=checked]:border-primary"
          >
            <RadioGroupItem value={option.value} />
            <span lang={option.value} dir={option.dir} className={option.font}>
              {t(option.key)}
            </span>
          </label>
        ))}
      </RadioGroup>
      <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm text-muted-foreground">
        {result === "failed" ? (
          <span className="text-destructive">{t("saveFailed")}</span>
        ) : (
          // Only once the page is in that language, so the old one never announces it.
          result === locale && t("saved")
        )}
      </p>
    </fieldset>
  )
}
