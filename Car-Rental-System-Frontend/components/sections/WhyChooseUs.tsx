'use client';

import { ShieldCheck, Clock, Tag, Headphones, Car, MapPin, Award, Wrench } from 'lucide-react';
import { useTranslations } from 'next-intl';

const features = [
  { key: 'insurance', Icon: ShieldCheck },
  { key: 'hours', Icon: Clock },
  { key: 'price', Icon: Tag },
  { key: 'support', Icon: Headphones },
  { key: 'fleet', Icon: Car },
  { key: 'delivery', Icon: MapPin },
  { key: 'award', Icon: Award },
  { key: 'service', Icon: Wrench },
] as const;

export default function WhyChooseUs() {
  const t = useTranslations('why');

  return (
    <section className="border-t border-border py-16">
      <div className="container mx-auto px-4">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">{t('title')}</h2>
        <p className="mt-3 text-lg text-muted-foreground max-w-2xl">{t('subtitle')}</p>

        <ul className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-8">
          {features.map(({ key, Icon }) => (
            <li key={key} className="flex gap-4">
              <Icon className="h-5 w-5 mt-1 shrink-0 text-primary" />
              <div>
                <h3 className="text-lg font-semibold text-foreground">{t(`${key}Title`)}</h3>
                <p className="mt-1 text-muted-foreground leading-relaxed max-w-prose">{t(`${key}Body`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
