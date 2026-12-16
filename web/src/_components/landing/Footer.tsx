import { appConfig } from '@/config/appConfig';
import { Facebook, Instagram } from 'lucide-react';
import Link from 'next/link';

interface FooterLink {
  label: string;
  href: string;
}

const helpLinks: FooterLink[] = [
  { label: 'Track order', href: '/track-order' },
  { label: 'Returns & refunds', href: '/return-refund-policy' },
  { label: 'Help', href: '/help' },
  { label: 'FAQs', href: '/faqs' },
  { label: 'Contact', href: '/contact' },
  { label: 'Looking for?', href: '/requests' },
  { label: 'Start selling', href: '/start-selling' },
  { label: 'Seller guide', href: '/seller-guide' },
  ...(appConfig.showPricing ? [{ label: 'Pricing', href: '/pricing' }] : []),
  { label: 'How it works', href: '/home#how-it-works' },
  { label: 'Stories', href: '/success-stories' },
  { label: 'Journal', href: '/blogs' },
];

const legalLinks: FooterLink[] = [
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
  { label: 'Cookies', href: '/cookies' },
  { label: 'Business information', href: '/business-info' },
];

const socialLinks = [
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/thriftverse.shop/',
    icon: <Instagram className="h-5 w-5" aria-hidden />,
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/profile.php?id=61576514767983',
    icon: <Facebook className="h-5 w-5" aria-hidden />,
  },
  {
    label: 'TikTok',
    href: 'https://www.tiktok.com/@thriftverse.shop',
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5.8 20.1a6.34 6.34 0 0 0 10.86-4.43V8.86a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.84-.29Z" />
      </svg>
    ),
  },
];

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-border border-t">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center gap-6 px-5 pt-10 pb-12 text-center">
        <nav aria-label="Help and selling">
          <LinkRow links={helpLinks} />
        </nav>

        <ul className="flex items-center gap-2">
          {socialLinks.map((social) => (
            <li key={social.label}>
              <a
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={social.label}
                className="bg-fill text-primary hover:bg-primary/10 flex h-11 w-11 items-center justify-center rounded-full transition-colors"
              >
                {social.icon}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex flex-col items-center gap-3">
          <nav aria-label="Legal">
            <LinkRow links={legalLinks} />
          </nav>

          {/* Registration details, shown on every page as Nepali e-commerce
              rules expect - kept bilingual as registered. */}
          <div className="text-muted max-w-3xl space-y-1 text-xs leading-relaxed">
            <p>
              © {currentYear} Thriftverse · दर्ता नं. / Reg. No. २६४८९.०८२.८३ ·
              PAN No. १३८३३४५८५
            </p>
            <p>
              घरेलु तथा साना उद्योग कार्यालय, रुपन्देही · बुटवल-११, देवीनगर ·
              गुनासो सुनवाई / Grievance{' '}
              <a
                href="tel:+9779700046319"
                className="hover:text-primary underline-offset-2 hover:underline"
              >
                9700046319
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function LinkRow({ links }: { links: FooterLink[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-[22px] gap-y-1">
      {links.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            prefetch={false}
            className="text-muted hover:text-primary inline-block py-1.5 text-[13px] transition-colors"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
