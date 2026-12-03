import { useTranslations } from "next-intl"
import { Footer } from "@/components/layout/footer"
import { Header } from "@/components/layout/header"
import { Card, CardContent } from "@/components/ui/card"
import { LanguageSetting } from "./language-setting"

export default function SettingsPage() {
  const t = useTranslations("settings")

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 flex-1">
        <div className="max-w-xl">
          <h1 className="text-3xl font-bold text-foreground mb-2">{t("title")}</h1>
          <p className="text-muted-foreground leading-relaxed mb-6">{t("subtitle")}</p>
          <Card>
            <CardContent>
              <LanguageSetting />
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  )
}
