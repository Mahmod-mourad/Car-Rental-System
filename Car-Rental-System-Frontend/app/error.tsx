"use client"

import { useEffect } from "react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"

// No header here: if the header is what failed, it would fail again.
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("errorPage")

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="container mx-auto px-4 py-16">
      <h1 className="text-3xl font-bold text-foreground mb-2">{t("title")}</h1>
      <p className="text-muted-foreground leading-relaxed mb-6">{t("body")}</p>
      <Button onClick={reset}>{t("retry")}</Button>
    </main>
  )
}
