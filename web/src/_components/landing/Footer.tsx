'use client';

import { appConfig } from '@/config/appConfig';
import { Facebook, Heart, Instagram } from 'lucide-react';
import Link from 'next/link';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-border bg-surface border-t">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <h3 className="font-heading text-primary mb-4 text-2xl font-bold">
              Thriftverse
            </h3>
            <p className="text-primary/70 mb-6 text-sm leading-relaxed">
              Empowering thrift entrepreneurs to build sustainable businesses,
              one vintage treasure at a time.
            </p>
            {/* Social Links */}
            <div className="flex gap-4">
              <a
                href="https://www.instagram.com/thriftverse.shop/"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-primary/5 text-primary hover:bg-secondary hover:text-surface flex h-10 w-10 items-center justify-center rounded-full transition-all duration-300 hover:scale-110"
                aria-label="Instagram"
              >
                <Instagram className="h-5 w-5" />
              </a>
              <a
                href="https://www.facebook.com/profile.php?id=61576514767983"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-primary/5 text-primary hover:bg-secondary hover:text-surface flex h-10 w-10 items-center justify-center rounded-full transition-all duration-300 hover:scale-110"
                aria-label="Facebook"
              >
                <Facebook className="h-5 w-5" />
              </a>
              <a
                href="https://www.tiktok.com/@thriftverse.shop"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-primary/5 text-primary hover:bg-secondary hover:text-surface flex h-10 w-10 items-center justify-center rounded-full transition-all duration-300 hover:scale-110"
                aria-label="TikTok"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5.8 20.1a6.34 6.34 0 0 0 10.86-4.43V8.86a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.84-.29Z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Platform */}
          <div>
            <h4 className="font-heading text-primary mb-4 text-sm font-bold tracking-wider uppercase">
              Platform
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  href="/#features"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Features
                </Link>
              </li>
              {appConfig.showPricing && (
                <li>
                  <Link
                    href="/pricing"
                    className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                  >
                    Pricing
                  </Link>
                </li>
              )}
              <li>
                <Link
                  href="/#how-it-works"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  How It Works
                </Link>
              </li>
              <li>
                <Link
                  href="/success-stories"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Success Stories
                </Link>
              </li>
              <li>
                <Link
                  href="/discover-thriftverse"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Discover Thriftverse
                </Link>
              </li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="font-heading text-primary mb-4 text-sm font-bold tracking-wider uppercase">
              Support
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  href="/help"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Help Center
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Contact Us
                </Link>
              </li>
              <li>
                <Link
                  href="/faqs"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  FAQs
                </Link>
              </li>
              <li>
                <Link
                  href="/seller-guide"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Seller Guide
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-heading text-primary mb-4 text-sm font-bold tracking-wider uppercase">
              Legal
            </h4>
            <ul className="space-y-3">
              <li>
                <Link
                  href="/privacy"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  href="/return-refund-policy"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Return &amp; Refund Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/cookies"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Cookie Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/business-info"
                  className="text-primary/70 hover:text-secondary text-sm transition-colors duration-200"
                >
                  Business Information
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Business / Registration Details */}
        <div className="border-border mt-12 border-t pt-8">
          <h4 className="font-heading text-primary mb-4 text-sm font-bold tracking-wider uppercase">
            Business Information · व्यवसाय विवरण
          </h4>
          <div className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <p className="text-primary/70">
              <span className="text-primary/50">दर्ता नं. / Reg. No.:</span>{' '}
              २६४८९.०८२.८३
            </p>
            <p className="text-primary/70">
              <span className="text-primary/50">दर्ता निकाय / Authority:</span>{' '}
              घरेलु तथा साना उद्योग कार्यालय, रुपन्देही
            </p>
            <p className="text-primary/70">
              <span className="text-primary/50">PAN No.:</span> १३८३३४५८५
            </p>
            <p className="text-primary/70">
              <span className="text-primary/50">ठेगाना / Address:</span>{' '}
              बुटवल-११, देवीनगर
            </p>
            <p className="text-primary/70 sm:col-span-2 lg:col-span-2">
              <span className="text-primary/50">
                गुनासो सुनवाई / Grievance:
              </span>{' '}
              <a
                href="tel:+9779700046319"
                className="hover:text-secondary transition-colors"
              >
                9700046319
              </a>
            </p>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-border mt-12 border-t pt-8">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <p className="text-primary/60 text-sm">
              © {currentYear} Thriftverse. All rights reserved.
            </p>
            <p className="text-primary/60 flex items-center gap-1 text-sm">
              Made with{' '}
              <Heart className="text-accent-2 fill-accent-2 h-4 w-4 animate-pulse" />{' '}
              for sustainable fashion
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
