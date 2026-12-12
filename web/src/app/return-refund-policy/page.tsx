import PageLayout from '@/_components/common/PageLayout';
import {
  RETURN_POLICY_CATEGORIES,
  RETURN_POLICY_EFFECTIVE_DATE,
} from '@/lib/constants/return-policy';
import {
  Ban,
  Camera,
  CheckCircle2,
  Clock,
  Mail,
  ShieldAlert,
  Truck,
  Wallet,
} from 'lucide-react';
import { buildPageMetadata } from '@/lib/seo/metadata';

export const metadata = buildPageMetadata({
  title: 'Return & Refund Policy',
  description:
    'Return windows by category, which items qualify, what is excluded and how fast refunds arrive when you buy preloved on Thriftverse in Nepal.',
  path: '/return-refund-policy',
});

const GENERAL_RULES = [
  {
    icon: ShieldAlert,
    title: 'Significantly Not As Described (SNAD)',
    body: 'Regardless of category-specific rules, if an item arrives with unlisted damage, incorrect dimensions, structural failures, or authenticity issues, the buyer is eligible for a return within 48 hours of confirmed delivery.',
  },
  {
    icon: Camera,
    title: 'Proof Requirements',
    body: 'All return claims must be accompanied by photographic evidence showing the discrepancy alongside original packaging and the attached Thriftverse security tag (where applicable).',
  },
  {
    icon: Truck,
    title: 'Return Shipping',
    body: 'For SNAD items, sellers or the platform covers return logistics. For “Change of Mind” returns (where permitted below), return shipping costs are deducted from the buyer’s final refund.',
  },
];

export default function ReturnRefundPolicyPage() {
  return (
    <PageLayout
      title="Return & Refund Policy"
      description="Category-specific return windows, conditions, and refund rules for every item sold on Thriftverse."
    >
      <div className="mx-auto max-w-5xl">
        {/* Intro */}
        <section className="border-border bg-surface rounded-2xl border p-6 sm:p-8">
          <div className="border-secondary/30 bg-secondary/10 text-primary mb-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide uppercase">
            <Clock className="h-3.5 w-3.5" />
            Effective {RETURN_POLICY_EFFECTIVE_DATE}
          </div>
          <p className="text-primary/80 leading-relaxed">
            Welcome to Thriftverse. As a marketplace hosting independent thrift
            sellers across our website, mobile application, and digital
            storefronts, we recognize that different categories of pre-owned,
            vintage, and second-hand items require tailored return and refund
            parameters to balance buyer protection with seller viability. This
            policy defines the explicit return window, acceptable return
            conditions, and refund exclusions across all product categories.
          </p>
        </section>

        {/* At a glance */}
        <section className="mt-10">
          <h2 className="font-heading text-primary mb-4 text-xl font-bold">
            Return Windows at a Glance
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {RETURN_POLICY_CATEGORIES.map(
              ({ category, icon: Icon, window, finalSale }) => (
                <div
                  key={category}
                  className="border-border bg-surface flex items-center gap-3 rounded-xl border p-3"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      finalSale
                        ? 'bg-red-50 text-red-600'
                        : 'bg-secondary/15 text-primary'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-primary truncate text-sm font-semibold">
                      {category}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        finalSale ? 'text-red-600' : 'text-primary/60'
                      }`}
                    >
                      {window}
                    </p>
                  </div>
                </div>
              )
            )}
          </div>
        </section>

        {/* 1. General Marketplace Rules */}
        <section className="mt-12">
          <h2 className="font-heading text-primary mb-2 text-2xl font-bold">
            1. General Marketplace Rules
          </h2>
          <p className="text-primary/60 mb-6">
            These rules apply only to verified products in the marketplace.
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {GENERAL_RULES.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="border-border bg-surface rounded-2xl border p-5"
              >
                <div className="bg-primary/5 text-primary mb-4 flex h-10 w-10 items-center justify-center rounded-xl">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-heading text-primary mb-2 text-base font-bold">
                  {title}
                </h3>
                <p className="text-primary/70 text-sm leading-relaxed">
                  {body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Category Matrix */}
        <section className="mt-12">
          <h2 className="font-heading text-primary mb-2 text-2xl font-bold">
            2. Category-Specific Return &amp; Refund Matrix
          </h2>
          <p className="text-primary/60 mb-6">
            Find your product category below for its exact return window,
            accepted conditions, and what is never returnable.
          </p>

          {/* Table for desktop */}
          <div className="border-border bg-surface hidden overflow-hidden rounded-2xl border lg:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-primary text-surface">
                  <th className="px-5 py-4 text-sm font-semibold">Category</th>
                  <th className="w-36 px-5 py-4 text-sm font-semibold">
                    Return Window
                  </th>
                  <th className="px-5 py-4 text-sm font-semibold">
                    Eligible Conditions &amp; Requirements
                  </th>
                  <th className="px-5 py-4 text-sm font-semibold">
                    Non-Returnable / Exclusions
                  </th>
                </tr>
              </thead>
              <tbody>
                {RETURN_POLICY_CATEGORIES.map(
                  (
                    {
                      category,
                      icon: Icon,
                      window,
                      windowNote,
                      finalSale,
                      eligible,
                      exclusions,
                    },
                    index
                  ) => (
                    <tr
                      key={category}
                      className={`border-border/60 border-t align-top ${
                        index % 2 === 1 ? 'bg-background/60' : ''
                      }`}
                    >
                      <td className="px-5 py-5">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              finalSale
                                ? 'bg-red-50 text-red-600'
                                : 'bg-secondary/15 text-primary'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <span className="text-primary text-sm font-semibold">
                            {category}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-5">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                            finalSale
                              ? 'bg-red-50 text-red-700'
                              : 'bg-secondary/20 text-primary'
                          }`}
                        >
                          {window}
                        </span>
                        <span className="text-primary/50 mt-1.5 block text-xs">
                          {windowNote}
                        </span>
                      </td>
                      <td className="text-primary/75 px-5 py-5 text-sm leading-relaxed">
                        {eligible}
                      </td>
                      <td className="text-primary/75 px-5 py-5 text-sm leading-relaxed">
                        {exclusions}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>

          {/* Cards for mobile & tablet */}
          <div className="space-y-4 lg:hidden">
            {RETURN_POLICY_CATEGORIES.map(
              ({
                category,
                icon: Icon,
                window,
                windowNote,
                finalSale,
                eligible,
                exclusions,
              }) => (
                <div
                  key={category}
                  className="border-border bg-surface overflow-hidden rounded-2xl border"
                >
                  <div className="border-border/60 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          finalSale
                            ? 'bg-red-50 text-red-600'
                            : 'bg-secondary/15 text-primary'
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <h3 className="font-heading text-primary text-base font-bold">
                        {category}
                      </h3>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                          finalSale
                            ? 'bg-red-50 text-red-700'
                            : 'bg-secondary/20 text-primary'
                        }`}
                      >
                        {window}
                      </span>
                      <span className="text-primary/50 mt-1 block text-xs">
                        {windowNote}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4 px-4 py-4">
                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-green-700 uppercase">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Eligible conditions
                      </p>
                      <p className="text-primary/75 text-sm leading-relaxed">
                        {eligible}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-red-600 uppercase">
                        <Ban className="h-3.5 w-3.5" />
                        Non-returnable
                      </p>
                      <p className="text-primary/75 text-sm leading-relaxed">
                        {exclusions}
                      </p>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </section>

        {/* 3. Refund Processing */}
        <section className="mt-12">
          <h2 className="font-heading text-primary mb-2 text-2xl font-bold">
            3. Refund Processing Framework
          </h2>
          <p className="text-primary/60 mb-6">
            What happens once your return is on its way back to the seller.
          </p>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="border-border bg-surface rounded-2xl border p-5">
              <div className="bg-primary/5 text-primary mb-4 flex h-10 w-10 items-center justify-center rounded-xl">
                <Clock className="h-5 w-5" />
              </div>
              <h3 className="font-heading text-primary mb-2 text-base font-bold">
                3 to 5 Business Days
              </h3>
              <p className="text-primary/70 text-sm leading-relaxed">
                Once a return tracking number is verified or the seller confirms
                receipt and inspection of the item, refunds are processed within
                3 to 5 business days.
              </p>
            </div>

            <div className="border-border bg-surface rounded-2xl border p-5">
              <div className="bg-primary/5 text-primary mb-4 flex h-10 w-10 items-center justify-center rounded-xl">
                <Wallet className="h-5 w-5" />
              </div>
              <h3 className="font-heading text-primary mb-2 text-base font-bold">
                Your Choice of Refund
              </h3>
              <p className="text-primary/70 text-sm leading-relaxed">
                Refunds are distributed via the original payment method or
                credited to your Thriftverse digital wallet, based on your
                preference.
              </p>
            </div>

            <div className="border-border bg-surface rounded-2xl border p-5">
              <div className="bg-primary/5 text-primary mb-4 flex h-10 w-10 items-center justify-center rounded-xl">
                <Truck className="h-5 w-5" />
              </div>
              <h3 className="font-heading text-primary mb-2 text-base font-bold">
                Shipping Charges
              </h3>
              <p className="text-primary/70 text-sm leading-relaxed">
                Shipping charges are non-refundable unless the return is a
                direct result of a verified seller error or listing
                misrepresentation.
              </p>
            </div>
          </div>
        </section>

        {/* Contact */}
        <section className="border-border bg-surface mt-12 rounded-2xl border p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-primary mb-1 text-lg font-bold">
                Need to start a return?
              </h2>
              <p className="text-primary/70 text-sm">
                Contact us within your category&apos;s return window with your
                order ID and photographic evidence.
              </p>
            </div>
            <a
              href="mailto:thriiftverse.shop@gmail.com"
              className="bg-primary text-surface hover:bg-primary/90 inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors"
            >
              <Mail className="h-4 w-4" />
              thriiftverse.shop@gmail.com
            </a>
          </div>
        </section>
      </div>
    </PageLayout>
  );
}
