"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { 
  MapPin, 
  Phone, 
  Mail, 
  Clock, 
  Send,
} from "lucide-react"
import { toast } from "@/hooks/use-toast"
import { SITE, telHref } from "@/lib/site"

const BRANCHES = ["riyadh", "jeddah", "dammam"] as const
const QUESTIONS = ["1", "2", "3", "4"] as const

export default function ContactPage() {
  const t = useTranslations("contact")
  const tEnums = useTranslations("enums")
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const contactInfo = [
    {
      key: "address",
      value: t("addressValue"),
      icon: MapPin,
      link: "https://maps.google.com",
    },
    {
      key: "phone",
      value: <bdi dir="ltr">{SITE.phone}</bdi>,
      icon: Phone,
      link: telHref(SITE.phone),
    },
    {
      key: "email",
      value: <bdi dir="ltr">{SITE.email}</bdi>,
      icon: Mail,
      link: `mailto:${SITE.email}`,
    },
    {
      key: "hours",
      value: t("hoursValue"),
      icon: Clock,
    },
  ] as const

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      // Simulate form submission
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      toast({
        title: t("sentTitle"),
        description: t("sentBody"),
      })

      // Reset form
      setFormData({
        name: "",
        email: "",
        phone: "",
        subject: "",
        message: "",
      })
    } catch {
      toast({
        title: t("failedTitle"),
        description: t("failedBody"),
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main>
        <section className="bg-muted border-b border-border py-12 lg:py-16">
          <div className="container mx-auto px-4">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground leading-tight">
              {t("title")}
            </h1>
            <p className="mt-5 text-lg text-muted-foreground leading-relaxed max-w-2xl">{t("intro")}</p>

            <ul className="mt-10 pt-6 border-t border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {contactInfo.map((info) => (
                <li key={info.key} className="flex gap-3">
                  <info.icon className="h-5 w-5 mt-0.5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground">{t(info.key)}</div>
                    {"link" in info ? (
                      <a
                        href={info.link}
                        className="text-muted-foreground hover:text-primary hover:underline break-words"
                        target={info.link.startsWith('http') ? '_blank' : undefined}
                        rel={info.link.startsWith('http') ? 'noopener noreferrer' : undefined}
                      >
                        {info.value}
                      </a>
                    ) : (
                      <p className="text-muted-foreground">{info.value}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="py-16">
          <div className="container mx-auto px-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-2xl leading-tight">{t("formTitle")}</CardTitle>
                <CardDescription>{t("formBody")}</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">{t("nameLabel")}</Label>
                      <Input
                        id="name"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                        placeholder={t("namePlaceholder")}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">{t("emailLabel")}</Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        placeholder={t("emailPlaceholder")}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="phone">{t("phoneLabel")}</Label>
                      <Input
                        id="phone"
                        name="phone"
                        type="tel"
                        dir="ltr"
                        className="text-start"
                        value={formData.phone}
                        onChange={handleInputChange}
                        placeholder={t("phonePlaceholder")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subject">{t("subjectLabel")}</Label>
                      <Input
                        id="subject"
                        name="subject"
                        value={formData.subject}
                        onChange={handleInputChange}
                        placeholder={t("subjectPlaceholder")}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="message">{t("messageLabel")}</Label>
                    <Textarea
                      id="message"
                      name="message"
                      value={formData.message}
                      onChange={handleInputChange}
                      placeholder={t("messagePlaceholder")}
                      rows={6}
                      required
                    />
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        {t("sending")}
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        {t("send")}
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="bg-muted border-y border-border py-16">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">{t("branchesTitle")}</h2>
            <p className="mt-3 text-lg text-muted-foreground">{t("branchesBody")}</p>
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {BRANCHES.map((branch) => (
                <Card key={branch} className="gap-4">
                  <CardHeader>
                    <CardTitle as="h3" className="text-xl leading-tight">{tEnums(`city.${branch}`)}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-start gap-3">
                      <MapPin className="h-4 w-4 shrink-0 text-muted-foreground mt-1" />
                      <p className="text-muted-foreground">{t(`${branch}Address`)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <a
                        href={telHref(SITE.branches[branch].phone)}
                        className="text-muted-foreground hover:text-primary hover:underline"
                      >
                        <bdi dir="ltr">{SITE.branches[branch].phone}</bdi>
                      </a>
                    </div>
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <a
                        href={`mailto:${SITE.branches[branch].email}`}
                        className="min-w-0 break-words text-muted-foreground hover:text-primary hover:underline"
                      >
                        <bdi dir="ltr">{SITE.branches[branch].email}</bdi>
                      </a>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">{t("faqTitle")}</h2>
            <p className="mt-3 text-lg text-muted-foreground">{t("faqBody")}</p>
            <dl className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-8">
              {QUESTIONS.map((n) => (
                <div key={n}>
                  <dt className="text-lg font-semibold text-foreground">{t(`q${n}`)}</dt>
                  <dd className="mt-2 text-muted-foreground leading-relaxed max-w-prose">{t(`a${n}`)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
