'use client';

import Link from 'next/link';
import { Car, Phone, Mail, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { SITE, telHref } from '@/lib/site';

export function Footer() {
  const t = useTranslations('footer');
  const tNav = useTranslations('nav');
  const tCommon = useTranslations('common');
  const currentYear = new Date().getFullYear();

  const links = [
    {
      title: t('explore'),
      items: [
        { name: tNav('home'), href: '/' },
        { name: tNav('cars'), href: '/cars' },
        { name: tNav('about'), href: '/about' },
        { name: tNav('contact'), href: '/contact' },
      ],
    },
    {
      title: t('account'),
      items: [
        { name: tNav('bookings'), href: '/bookings' },
        { name: tNav('profile'), href: '/profile' },
        { name: tNav('settings'), href: '/settings' },
      ],
    },
  ];

  const contactInfo = [
    { icon: Phone, text: SITE.phone, href: telHref(SITE.phone) },
    { icon: Mail, text: SITE.email, href: `mailto:${SITE.email}` },
  ];

  return (
    <footer className="bg-gray-900 text-gray-300 pt-12 pb-8">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Company Info */}
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-2">
              <div className="bg-primary p-2 rounded-lg">
                <Car className="h-6 w-6 text-white" />
              </div>
              <span className="text-2xl font-bold text-white">
                {tCommon('brand')}
              </span>
            </Link>
            <p className="text-gray-400 text-sm leading-relaxed">{t('blurb')}</p>
          </div>

          {/* Quick Links */}
          {links.map((section) => (
            <div key={section.title} className="space-y-4">
              <h2 className="text-white font-semibold">{section.title}</h2>
              <ul className="space-y-3">
                {section.items.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-gray-400 hover:text-white hover:underline text-sm"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Contact Info */}
          <div className="space-y-4">
            <h2 className="text-white font-semibold">{t('contact')}</h2>
            <ul className="space-y-4">
              {contactInfo.map((info) => (
                <li key={info.href} className="flex items-start gap-3">
                  <info.icon className="h-5 w-5 mt-0.5 text-blue-400" />
                  <a href={info.href} className="text-sm text-gray-400 hover:text-white">
                    <bdi dir="ltr">{info.text}</bdi>
                  </a>
                </li>
              ))}
              <li className="flex items-start gap-3">
                <MapPin className="h-5 w-5 mt-0.5 text-blue-400" />
                <span className="text-sm text-gray-400">{tNav('location')}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-gray-800 mt-12 pt-8 text-center md:text-start">
          <p className="text-gray-400 text-sm">{t('rights', { year: currentYear })}</p>
        </div>
      </div>
    </footer>
  );
}
