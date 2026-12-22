import PageLayout from '@/_components/common/PageLayout';
import { Check, Megaphone, Receipt, Truck, Wallet } from 'lucide-react';
import Link from 'next/link';

/**
 * What selling on Thriftverse costs. There is one charge: a fee on each sale,
 * whose rate depends on the seller (store / influencer / personal closet) and
 * is set in admin Settings → Payments (migration 085). No rate is written here
 * on purpose: the admin can change them, and this page must never go stale.
 * The seller sees the exact rate on every order in the app.
 */

const free = [
  { title: 'Opening a store', detail: 'Free' },
  { title: 'Listing items', detail: 'Free, as many as you like' },
  { title: 'Your own link', detail: 'Free: yourname.thriftverse.shop' },
  { title: 'Monthly fee', detail: 'None' },
];

const covers = [
  {
    icon: Wallet,
    title: 'Payments',
    body: 'The eSewa transaction fee on every online payment.',
  },
  {
    icon: Truck,
    title: 'Delivery support',
    body: 'NCM delivery support, including the return when a cash-on-delivery buyer is not home.',
  },
  {
    icon: Megaphone,
    title: 'Promotion',
    body: 'Ads and campaigns that bring buyers to Thriftverse and to your items.',
  },
];

const rules = [
  'It is worked out on the item price. Delivery is never part of it.',
  'The rate depends on how you sell: stores, influencers and personal closets each have their own rate.',
  'Every order in the app shows the item price, the fee with its rate, and what you receive.',
  'The rate is fixed when the order is placed. If rates change later, orders you already have keep theirs.',
  'If you give a discount code, the fee is on the discounted price. If Thriftverse runs the offer or the free delivery, Thriftverse pays for it and you are paid on the full price.',
];

const faqs = [
  {
    question: 'Do I pay anything before I sell?',
    answer:
      'No. Opening a store, listing items and keeping them up is free, for as long as you like. You only pay the fee when an item sells.',
  },
  {
    question: 'Do buyers pay the fee?',
    answer:
      'No. Buyers pay the item price and delivery. The fee comes out of the sale, not out of the buyer’s pocket.',
  },
  {
    question: 'Where can I see my rate?',
    answer:
      'On every order in the Thriftverse app, next to the Thriftverse fee line, along with exactly what you receive.',
  },
  {
    question: 'How do I get paid?',
    answer:
      'Payments are settled to your registered payment details after the order completes. You add these during seller setup in the app.',
  },
];

export default function PricingPage() {
  return (
    <PageLayout
      title="Pricing"
      description="Free to open a store and list your items. A small fee only when something sells."
    >
      <div className="mx-auto max-w-4xl space-y-16">
        <section>
          <h2 className="font-heading text-primary mb-6 text-2xl font-bold">
            Free to start
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {free.map((item) => (
              <div
                key={item.title}
                className="border-border bg-surface flex items-start gap-3 rounded-2xl border p-5"
              >
                <Check className="text-secondary mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="text-primary font-semibold">{item.title}</p>
                  <p className="text-primary/70 text-sm">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="border-border from-secondary/5 to-accent-2/5 rounded-2xl border bg-gradient-to-br p-8">
          <div className="mb-4 flex items-center gap-3">
            <Receipt className="text-secondary h-6 w-6" />
            <h2 className="font-heading text-primary text-2xl font-bold">
              A small fee, only when an item sells
            </h2>
          </div>
          <ul className="space-y-3">
            {rules.map((rule) => (
              <li key={rule} className="flex items-start gap-3">
                <Check className="text-secondary mt-0.5 h-5 w-5 shrink-0" />
                <span className="text-primary/80">{rule}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="font-heading text-primary mb-6 text-2xl font-bold">
            What the fee pays for
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {covers.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="border-border bg-surface rounded-2xl border p-6"
              >
                <Icon className="text-secondary mb-3 h-6 w-6" />
                <h3 className="font-heading text-primary mb-2 text-lg font-bold">
                  {title}
                </h3>
                <p className="text-primary/70 text-sm">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-heading text-primary mb-6 text-2xl font-bold">
            Questions
          </h2>
          <div className="space-y-4">
            {faqs.map((faq) => (
              <div
                key={faq.question}
                className="border-border bg-surface rounded-xl border p-6"
              >
                <h3 className="font-heading text-primary mb-2 text-lg font-bold">
                  {faq.question}
                </h3>
                <p className="text-primary/70">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="from-primary to-accent-1 text-surface rounded-2xl bg-gradient-to-br p-10 text-center">
          <h2 className="font-heading mb-3 text-3xl font-bold">
            Open your store for free
          </h2>
          <p className="text-surface/90 mx-auto mb-6 max-w-xl">
            Stores are opened in the Thriftverse app. It takes an afternoon and
            costs nothing.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/qr-redirect"
              className="bg-secondary text-primary inline-flex h-12 items-center rounded-full px-6 font-semibold"
            >
              Get the app
            </Link>
            <Link
              href="/seller-guide"
              className="border-surface/40 text-surface inline-flex h-12 items-center rounded-full border px-6 font-semibold"
            >
              Read the seller guide
            </Link>
          </div>
        </section>
      </div>
    </PageLayout>
  );
}
