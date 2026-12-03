import Link from "next/link"
import { useTranslations } from "next-intl"
import { Footer } from "@/components/layout/footer"
import { Header } from "@/components/layout/header"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  const t = useTranslations("notFound")

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="container mx-auto px-4 py-16 flex-1">
        <h1 className="text-3xl font-bold text-foreground mb-2">{t("title")}</h1>
        <p className="text-muted-foreground leading-relaxed mb-6">{t("body")}</p>
        <Button asChild>
          <Link href="/">{t("home")}</Link>
        </Button>
      </main>
      <Footer />
    </div>
  )
}
