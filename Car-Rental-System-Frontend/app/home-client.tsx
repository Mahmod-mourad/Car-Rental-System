'use client';

import { useTranslations } from 'next-intl';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRight, Car, Mail, Shield, Star, Search, Users } from "lucide-react";
import Link from "next/link";
import WhyChooseUs from '@/components/sections/WhyChooseUs';
import FeaturedCars from '@/components/cars/FeaturedCars';
import TestimonialsSection from '@/components/testimonials/TestimonialsSection';
import FAQSection from '@/components/faq/FAQSection';
import { useFormat } from '@/hooks/use-format';

const CITIES = ['riyadh', 'jeddah', 'dammam', 'makkah', 'madina'] as const;
const TYPES = ['sedan', 'suv', 'luxury'] as const;
const FIELD = 'w-full h-11 data-[size=default]:h-11';

export default function HomeClient() {
  const t = useTranslations('home');
  const tCommon = useTranslations('common');
  const tEnums = useTranslations('enums');
  const { number } = useFormat();

  const stats = [
    { key: 'statCars', value: `${number(500)}+` },
    { key: 'statCustomers', value: `${number(10000)}+` },
    { key: 'statSupport', value: '24/7' },
    { key: 'statInsurance', value: '100%' },
  ] as const;

  const popular = [tEnums('city.riyadh'), tEnums('city.jeddah'), tEnums('category.suv'), t('economy')];

  return (
    <main>
      <section className="bg-muted border-b border-border py-12 lg:py-20">
        <div className="container mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-12 items-center">
            <div>
              <h1 className="text-4xl sm:text-5xl xl:text-6xl font-bold tracking-tight text-foreground leading-tight">
                {t('heroTitle')}
                <span className="block text-primary">{t('heroTitleAccent')}</span>
              </h1>
              <p className="mt-5 text-lg text-muted-foreground leading-relaxed max-w-lg">
                {t('heroBody')}
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Button size="lg" asChild>
                  <Link href="/cars">
                    <Car />
                    {tCommon('browseCars')}
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link href="/about">{t('learnMore')}</Link>
                </Button>
              </div>

              <dl className="mt-10 pt-6 border-t border-border grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4 text-sm">
                {stats.map(({ key, value }) => (
                  <div key={key} className="flex flex-col-reverse justify-end">
                    <dt className="text-muted-foreground">{t(key)}</dt>
                    <dd className="text-base font-semibold text-foreground">
                      <bdi dir="ltr">{value}</bdi>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <img
              src="/luxury-car-rental-hero.png"
              alt={t('heroImageAlt')}
              className="w-full h-auto rounded-xl object-cover"
              onError={(e) => {
                // Stops a missing placeholder from firing this again and again.
                if (!e.currentTarget.src.endsWith('/placeholder.svg')) {
                  e.currentTarget.src = '/placeholder.svg';
                }
              }}
            />
          </div>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container mx-auto px-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl leading-tight">{t('searchTitle')}</CardTitle>
              <p className="text-muted-foreground">{t('searchBody')}</p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="search-location">{t('pickupLocation')}</Label>
                  <Select>
                    <SelectTrigger id="search-location" className={FIELD}>
                      <SelectValue placeholder={t('chooseCity')} />
                    </SelectTrigger>
                    <SelectContent>
                      {CITIES.map((city) => (
                        <SelectItem key={city} value={city}>{tEnums(`city.${city}`)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="search-pickup">{t('pickupDate')}</Label>
                  <Input id="search-pickup" type="date" className={FIELD} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="search-return">{t('returnDate')}</Label>
                  <Input id="search-return" type="date" className={FIELD} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="search-type">{t('carType')}</Label>
                  <Select defaultValue="all">
                    <SelectTrigger id="search-type" className={FIELD}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('allTypes')}</SelectItem>
                      {TYPES.map((type) => (
                        <SelectItem key={type} value={type}>{tEnums(`category.${type}`)}</SelectItem>
                      ))}
                      <SelectItem value="sports">{t('sports')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="search-budget">{t('budget')}</Label>
                  <Select defaultValue="any">
                    <SelectTrigger id="search-budget" className={FIELD}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="any">{t('anyBudget')}</SelectItem>
                      <SelectItem value="economy">{t('budgetEconomy')}</SelectItem>
                      <SelectItem value="mid">{t('budgetMid')}</SelectItem>
                      <SelectItem value="luxury">{t('budgetLuxury')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button className="w-full h-11">
                    <Search />
                    {t('search')}
                  </Button>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">{t('popular')}</span>
                {popular.map((label) => (
                  <Button key={label} type="button" variant="secondary" size="sm">
                    {label}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <WhyChooseUs />

      <FeaturedCars />

      <TestimonialsSection />

      <FAQSection />

      <section className="bg-muted border-t border-border py-16 lg:py-20">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
            {t('ctaTitle')}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground leading-relaxed mx-auto max-w-2xl">
            {t('ctaBody')}
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Button size="lg" asChild>
              <Link href="/cars">
                {t('ctaButton')}
                <ArrowRight className="rtl:-scale-x-100" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/contact">
                <Mail />
                {tCommon('contactUs')}
              </Link>
            </Button>
          </div>

          <ul className="mt-12 pt-8 border-t border-border flex flex-col sm:flex-row sm:flex-wrap items-start sm:justify-center gap-x-10 gap-y-5 text-start">
            <li className="flex gap-3">
              <Users className="h-5 w-5 mt-0.5 text-primary" />
              <div>
                <div className="font-medium text-foreground">{t('trustCustomers', { count: number(10000) })}</div>
                <div className="text-sm text-muted-foreground">{t('trustCustomersHint')}</div>
              </div>
            </li>
            <li className="flex gap-3">
              <Star className="h-5 w-5 mt-0.5 text-primary" />
              <div>
                <div className="font-medium text-foreground"><bdi dir="ltr">4.9/5</bdi></div>
                <div className="text-sm text-muted-foreground">{t('trustRating')}</div>
              </div>
            </li>
            <li className="flex gap-3">
              <Shield className="h-5 w-5 mt-0.5 text-primary" />
              <div>
                <div className="font-medium text-foreground"><bdi dir="ltr">100%</bdi></div>
                <div className="text-sm text-muted-foreground">{t('trustInsurance')}</div>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </main>
  );
}
