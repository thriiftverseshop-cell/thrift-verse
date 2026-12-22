/**
 * Single source for the /faqs content.
 *
 * Extracted out of the page component so the visible accordion and the FAQPage
 * JSON-LD in app/faqs/layout.tsx can never drift apart. Structured data that
 * does not match what a user sees on the page is a rich-results violation.
 *
 * Several answers here were corrected while extracting them, because the
 * originals contradicted the rest of the site and would have been published as
 * authoritative answers to both Google and AI assistants:
 *
 *  - "Thriftverse doesn't charge any commission on sales" - the landing page,
 *    pricing page and seller copy all state a commission is taken on sale.
 *  - "You handle shipping directly with your customers... your preferred
 *    courier" - every order ships through NCM.
 *  - "sign up for a free account" - there is no web signup; stores are created
 *    in the mobile app.
 *  - "free plan up to 10 products / Pro plan" - plans are BASIC/SILVER/GOLD.
 *
 * Where an exact figure was not verifiable in the codebase (commission rate,
 * per-plan limits) the answer points at /pricing rather than inventing one.
 */

export interface FaqEntry {
  question: string
  answer: string
}

export interface FaqCategory {
  category: string
  questions: FaqEntry[]
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    category: 'Buying on Thriftverse',
    questions: [
      {
        question: 'How do I buy thrift clothes on Thriftverse?',
        answer:
          'Browse the marketplace, open any item, and check out. You do not need an account or the app to buy. The whole flow works in your browser. Every item is one-of-a-kind, so if something fits and you like it, it is the only one.',
      },
      {
        question: 'What payment methods can I use?',
        answer:
          'You can pay by eSewa or choose cash on delivery. All prices are in Nepalese rupees (NPR).',
      },
      {
        question: 'How much do thrift clothes cost in Nepal?',
        answer:
          'Most preloved clothing on Thriftverse costs between NPR 300 and NPR 1,500. Branded jackets, denim and genuine vintage typically run NPR 1,500 to NPR 4,000 depending on the label and its condition.',
      },
      {
        question: 'Are the photos of the actual item?',
        answer:
          'Yes. Sellers photograph the specific item they are selling and record its condition before listing. There are no stock photos and nothing is dropshipped.',
      },
    ],
  },
  {
    category: 'Shipping & Orders',
    questions: [
      {
        question: 'How does delivery work?',
        answer:
          'Every order ships through NCM, which covers all of Nepal. Inside Kathmandu Valley delivery is usually 1-2 days; most other cities are 2-4 days, and far-western districts can take 4-5.',
      },
      {
        question: 'Can I track my order?',
        answer:
          'Yes. A tracking code is emailed to you as soon as the seller drops the parcel with NCM, and you can check status any time on the Track Order page using your order code.',
      },
      {
        question: 'Can I buy from a seller in another city?',
        answer:
          'Yes. Sellers ship nationwide through NCM, so you can order from a Kathmandu, Pokhara or Butwal seller wherever you are in Nepal.',
      },
    ],
  },
  {
    category: 'Returns & Refunds',
    questions: [
      {
        question: 'Can I return a thrift item?',
        answer:
          'Return windows are category-specific and start from delivery: 2 days for clothing, shoes, bags, accessories and books; 3 days for toys and home and garden; 5 days for electronics and sports; 7 days for furniture and automotive. Beauty and health items are final sale.',
      },
      {
        question: 'How long do refunds take?',
        answer:
          'Approved refunds are processed within 3 to 5 business days. The full conditions, exclusions and per-category rules are on the Return & Refund Policy page.',
      },
      {
        question: 'What if the item does not match the listing?',
        answer:
          'Contact us within your category’s return window with your order code and photographs. Undisclosed damage or a significant mismatch with the listing is a valid ground for return.',
      },
    ],
  },
  {
    category: 'Selling on Thriftverse',
    questions: [
      {
        question: 'How do I start selling on Thriftverse?',
        answer:
          'Download the Thriftverse mobile app and create your store there. You choose a username and get your own storefront address at yourname.thriftverse.shop. Setup takes an afternoon.',
      },
      {
        question: 'What does it cost to sell?',
        answer:
          'Opening a store is free, with no listing fee and no monthly fee. Thriftverse takes a small fee only when an item sells, which covers the eSewa transaction fee, delivery support including failed cash-on-delivery returns, and product promotion. The rate depends on how you sell: stores, influencers and personal closets each have their own rate, and every order in the app shows the fee taken.',
      },
      {
        question: 'How do I get paid?',
        answer:
          'Payments are settled to your registered payment details after the order completes. You add these during seller onboarding in the app.',
      },
      {
        question: 'How do I ship an order I have sold?',
        answer:
          'You get an email and a push notification when an order comes in. Pack the item, generate the NCM shipping label from the app, tape it on, and drop the parcel at your nearest NCM branch. NCM handles the rest.',
      },
      {
        question: 'What is a subdomain and how does it work?',
        answer:
          'Your subdomain is your own store address on Thriftverse. Choose "vintage" and your store lives at vintage.thriftverse.shop, a link you can put in an Instagram or TikTok bio that will not disappear like a story.',
      },
    ],
  },
  {
    category: 'Account & Security',
    questions: [
      {
        question: 'Is it safe to buy secondhand online in Nepal?',
        answer:
          'Seller stores are reviewed before they are listed, payment goes through eSewa or cash on delivery rather than direct bank transfers, and every order is tracked end to end with a published return policy.',
      },
      {
        question: 'Can I change my subdomain later?',
        answer:
          'Subdomain changes are limited so that links sellers have already shared keep working. Contact support if you need to change yours and we can discuss options.',
      },
      {
        question: 'How do I delete my account?',
        answer:
          'You can request account deletion from the Delete Account page or from your settings in the app. Deletion is permanent and removes your data from the platform.',
      },
    ],
  },
]

/** Flattened list for FAQPage JSON-LD. */
export const FAQ_ENTRIES: FaqEntry[] = FAQ_CATEGORIES.flatMap(
  (category) => category.questions
)
