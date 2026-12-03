'use client';

import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';

const testimonials = [
  { key: 't1', rating: 5 },
  { key: 't2', rating: 5 },
  { key: 't3', rating: 4 },
] as const;

/** First letters of the first two words. The non-joiner stops Arabic letters connecting. */
function initials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('‌');
}

export default function TestimonialsSection() {
  const t = useTranslations('testimonials');

  return (
    <section className="py-16">
      <div className="container mx-auto px-4">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">{t('title')}</h2>
        <p className="mt-3 text-lg text-muted-foreground max-w-2xl">{t('subtitle')}</p>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {testimonials.map(({ key, rating }) => (
            <figure key={key} className="flex flex-col rounded-xl border border-border bg-card p-6">
              <div className="flex gap-0.5" role="img" aria-label={t('ratingLabel', { rating })}>
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`h-4 w-4 ${i < rating ? 'text-amber-500 fill-current' : 'text-muted-foreground/40'}`}
                  />
                ))}
              </div>

              <blockquote className="mt-4 mb-6 flex-1">
                <p className="text-foreground leading-relaxed">&ldquo;{t(`${key}Body`)}&rdquo;</p>
              </blockquote>

              <figcaption className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarFallback aria-hidden="true">{initials(t(`${key}Name`))}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-semibold text-foreground">{t(`${key}Name`)}</div>
                  <div className="text-sm text-muted-foreground">{t(`${key}Role`)}</div>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
