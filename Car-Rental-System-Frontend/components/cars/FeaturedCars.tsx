'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { useEffect, useState } from 'react';

import { CarCard } from '@/components/cars/car-card';
import { Button } from '@/components/ui/button';
import { carsService, type Car } from '@/lib/cars';

export default function FeaturedCars() {
  const [featuredCars, setFeaturedCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(true);
  const t = useTranslations('featured');

  useEffect(() => {
    carsService
      .getFeaturedCars(3)
      .then(setFeaturedCars)
      // The home page should still render if the API is unreachable; the section
      // just stays empty rather than taking the page down with it.
      .catch(() => setFeaturedCars([]))
      .finally(() => setLoading(false));
  }, []);

  if (!loading && featuredCars.length === 0) return null;

  return (
    <section className="bg-muted border-y border-border py-16">
      <div className="container mx-auto px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-foreground">{t('title')}</h2>
            <p className="mt-3 text-lg text-muted-foreground max-w-2xl">{t('subtitle')}</p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/cars">{t('viewAll')}</Link>
          </Button>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading
            ? [1, 2, 3].map((n) => <div key={n} className="h-96 rounded-xl bg-border/60 animate-pulse" />)
            : featuredCars.map((car) => <CarCard key={car.id} car={car} featured />)}
        </div>
      </div>
    </section>
  );
}
