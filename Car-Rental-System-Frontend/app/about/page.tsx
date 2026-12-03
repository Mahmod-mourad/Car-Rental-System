import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { 
  Car, 
  Shield, 
  Clock, 
  MapPin, 
  Phone, 
  Users, 
  Award,
  CheckCircle,
  Eye
} from "lucide-react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useFormat } from "@/hooks/use-format"

const FEATURES = [
  { key: "f1", icon: Car },
  { key: "f2", icon: Clock },
  { key: "f3", icon: Award },
  { key: "f4", icon: Phone },
  { key: "f5", icon: Shield },
  { key: "f6", icon: MapPin },
] as const

const TEAM = ["m1", "m2", "m3"] as const

/** First letters of the first two words. The non-joiner stops Arabic letters connecting. */
function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("\u200c")
}

export default function AboutPage() {
  const t = useTranslations("about")
  const tCommon = useTranslations("common")
  const { number } = useFormat()

  const stats = [
    { key: "statCars", value: `${number(500)}+`, icon: Car },
    { key: "statCustomers", value: `${number(10000)}+`, icon: Users },
    { key: "statYears", value: `${number(15)}+`, icon: Award },
    { key: "statCities", value: `${number(25)}+`, icon: MapPin },
  ] as const

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main>
        <section className="bg-muted border-b border-border py-12 lg:py-16">
          <div className="container mx-auto px-4">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground leading-tight max-w-3xl">
              {t("title")}
            </h1>
            <p className="mt-5 text-lg text-muted-foreground leading-relaxed max-w-2xl">{t("intro")}</p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Button size="lg" asChild>
                <Link href="/cars">{t("explore")}</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/contact">{tCommon("contactUs")}</Link>
              </Button>
            </div>

            <dl className="mt-10 pt-6 border-t border-border grid grid-cols-2 md:grid-cols-4 gap-6">
              {stats.map((stat) => (
                <div key={stat.key} className="flex items-start gap-3">
                  <stat.icon className="h-5 w-5 mt-1 shrink-0 text-primary" />
                  <div className="flex flex-col-reverse">
                    <dt className="text-sm text-muted-foreground">{t(stat.key)}</dt>
                    <dd className="text-xl font-semibold text-foreground"><bdi dir="ltr">{stat.value}</bdi></dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="py-16">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">{t("whyTitle")}</h2>
            <p className="mt-3 text-lg text-muted-foreground">{t("whySubtitle")}</p>
            <ul className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8">
              {FEATURES.map((feature) => (
                <li key={feature.key} className="flex gap-4">
                  <feature.icon className="h-5 w-5 mt-1 shrink-0 text-primary" />
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">{t(`${feature.key}Title`)}</h3>
                    <p className="mt-1 text-muted-foreground leading-relaxed">{t(`${feature.key}Body`)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-border py-16">
          <div className="container mx-auto px-4 grid grid-cols-1 lg:grid-cols-2 gap-12">
            {[
              { key: "vision", Icon: Eye },
              { key: "mission", Icon: CheckCircle },
            ].map(({ key, Icon }) => (
              <div key={key} className="flex gap-4">
                <Icon className="h-6 w-6 mt-1 shrink-0 text-primary" />
                <div>
                  <h2 className="text-2xl font-bold text-foreground">{t(`${key as "vision" | "mission"}Title`)}</h2>
                  <p className="mt-3 text-muted-foreground leading-relaxed max-w-prose">
                    {t(`${key as "vision" | "mission"}Body`)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-muted border-t border-border py-16">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">{t("teamTitle")}</h2>
            <p className="mt-3 text-lg text-muted-foreground">{t("teamSubtitle")}</p>
            <ul className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
              {TEAM.map((member) => (
                <li key={member} className="flex gap-4">
                  <Avatar className="h-12 w-12">
                    <AvatarFallback aria-hidden="true" className="bg-primary/10 text-primary font-semibold">
                      {initials(t(`${member}Name`))}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">{t(`${member}Name`)}</h3>
                    <p className="text-sm font-medium text-primary">{t(`${member}Role`)}</p>
                    <p className="mt-2 text-muted-foreground leading-relaxed">{t(`${member}Body`)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="py-16 bg-primary text-primary-foreground">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold tracking-tight">{t("ctaTitle")}</h2>
            <p className="mt-3 mb-8 text-lg">{t("ctaBody")}</p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button size="lg" variant="secondary" asChild>
                <Link href="/cars">{tCommon("bookNow")}</Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="bg-transparent border-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
                asChild
              >
                <Link href="/contact">{tCommon("contactUs")}</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
