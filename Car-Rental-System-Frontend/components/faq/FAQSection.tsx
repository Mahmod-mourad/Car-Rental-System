'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';

const faqs = [1, 2, 3, 4, 5] as const;

export default function FAQSection() {
  const t = useTranslations('faq');
  const tCommon = useTranslations('common');

  return (
    <section className="border-t border-border py-16">
      <div className="container mx-auto px-4 grid lg:grid-cols-[1fr_2fr] gap-x-16 gap-y-8">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground">{t('title')}</h2>
          <p className="mt-3 text-lg text-muted-foreground">{t('subtitle')}</p>
          <p className="mt-8 mb-3 text-muted-foreground">{t('more')}</p>
          <Button variant="outline" asChild>
            <Link href="/contact">{tCommon('contactUs')}</Link>
          </Button>
        </div>

        <Accordion type="single" collapsible>
          {faqs.map((n) => (
            <AccordionItem key={n} value={`q${n}`}>
              <AccordionTrigger className="text-lg">{t(`q${n}`)}</AccordionTrigger>
              <AccordionContent className="text-base leading-relaxed text-muted-foreground max-w-prose">
                {t(`a${n}`)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
