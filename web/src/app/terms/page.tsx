import PageLayout from '@/_components/common/PageLayout';
import { SITE_URL } from '@/lib/seo/site';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'Terms and conditions for buying and selling preloved items on Thriftverse.',
  alternates: { canonical: `${SITE_URL}/terms` },
};

export default function TermsOfServicePage() {
  return (
    <PageLayout
      title="Terms of Service"
      description="Terms and conditions for using Thriftverse"
    >
      <div className="prose prose-primary mx-auto max-w-4xl py-12">
        <p className="text-primary/70 italic">Last Updated: December 2026</p>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            1. Acceptance of Terms
          </h2>
          <p className="text-primary/80 mb-4 leading-relaxed">
            By accessing and using Thriftverse, you accept and agree to be bound
            by these Terms of Service. If you do not agree to these terms,
            please do not use our platform.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            2. Description of Service
          </h2>
          <p className="text-primary/80 mb-4 leading-relaxed">
            Thriftverse provides a platform that enables users to create and
            manage their own thrift stores with unique subdomain URLs. We
            facilitate e-commerce transactions between sellers and buyers
            through integration with eSewa payment gateway.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            3. Product Categories
          </h2>
          <p className="text-primary/80 mb-3 leading-relaxed">
            Thriftverse is a marketplace specializing in pre-owned, vintage, and
            secondhand goods. Our platform supports the sale of products within
            the following categories:
          </p>
          <ul className="text-primary/80 mb-4 list-disc space-y-2 pl-6">
            <li>
              <strong>Clothing</strong> - Apparel items including tops, bottoms,
              dresses, outerwear, and other wearable garments
            </li>
            <li>
              <strong>Shoes</strong> - Footwear of all types including casual,
              formal, athletic, and specialty shoes
            </li>
            <li>
              <strong>Accessories</strong> - Fashion accessories such as belts,
              scarves, hats, sunglasses, and similar items
            </li>
            <li>
              <strong>Bags</strong> - Handbags, backpacks, purses, wallets, and
              other carrying accessories
            </li>
            <li>
              <strong>Jewelry</strong> - Costume and fashion jewelry including
              necklaces, bracelets, earrings, and rings
            </li>
            <li>
              <strong>Home &amp; Decor</strong> - Household items, decorative
              pieces, furniture, and home accessories
            </li>
            <li>
              <strong>Electronics</strong> - Consumer electronics, gadgets, and
              related accessories in working condition
            </li>
            <li>
              <strong>Books</strong> - Printed books, textbooks, magazines, and
              other reading materials
            </li>
            <li>
              <strong>Other</strong> - Miscellaneous items that do not fall into
              the above categories but comply with our policies
            </li>
          </ul>
          <p className="text-primary/80 mb-4 leading-relaxed">
            All products listed on Thriftverse must be authentic, accurately
            described, and comply with our Prohibited Items policy. Sellers are
            responsible for ensuring their listings meet these requirements.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            4. User Accounts
          </h2>
          <h3 className="font-heading text-primary mb-3 text-xl font-semibold">
            4.1 Account Creation
          </h3>
          <ul className="text-primary/80 mb-4 list-disc space-y-2 pl-6">
            <li>You must be at least 18 years old to create an account</li>
            <li>You must provide accurate and complete information</li>
            <li>You are responsible for maintaining account security</li>
            <li>You are responsible for all activities under your account</li>
          </ul>

          <h3 className="font-heading text-primary mb-3 text-xl font-semibold">
            4.2 Account Termination
          </h3>
          <p className="text-primary/80 mb-4 leading-relaxed">
            We reserve the right to suspend or terminate accounts that violate
            these terms, engage in fraudulent activity, or for any other reason
            at our discretion.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            5. Seller Responsibilities
          </h2>
          <p className="text-primary/80 mb-3 leading-relaxed">
            As a seller on Thriftverse, you agree to:
          </p>
          <ul className="text-primary/80 mb-4 list-disc space-y-2 pl-6">
            <li>Provide accurate descriptions and photos of items for sale</li>
            <li>Honor all sales and fulfill orders in a timely manner</li>
            <li>Handle shipping and delivery to customers</li>
            <li>Comply with all applicable laws and regulations</li>
            <li>Not sell prohibited, illegal, or counterfeit items</li>
            <li>Be responsible for customer service and dispute resolution</li>
            <li>Maintain accurate inventory and pricing</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            6. Prohibited Items
          </h2>
          <p className="text-primary/80 mb-3 leading-relaxed">
            The following items are prohibited from being sold on Thriftverse:
          </p>
          <ul className="text-primary/80 mb-4 list-disc space-y-2 pl-6">
            <li>Illegal drugs, weapons, or controlled substances</li>
            <li>Counterfeit or replica items</li>
            <li>Stolen goods</li>
            <li>Items that infringe on intellectual property rights</li>
            <li>Adult content or services</li>
            <li>Live animals</li>
            <li>Hazardous materials</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            7. Payments and Fees
          </h2>
          <h3 className="font-heading text-primary mb-3 text-xl font-semibold">
            7.1 Fees for Sellers
          </h3>
          <p className="text-primary/80 mb-4 leading-relaxed">
            Opening a store and listing items on Thriftverse is free. There is
            no subscription, listing fee or monthly fee.
          </p>

          <h3 className="font-heading text-primary mb-3 text-xl font-semibold">
            7.2 Transaction Processing
          </h3>
          <p className="text-primary/80 mb-4 leading-relaxed">
            All customer payments are processed through eSewa or cash on
            delivery. Thriftverse keeps a fee on each completed sale, worked out
            on the item price (delivery is not included). The rate depends on
            the seller&apos;s account type (store, influencer or personal
            closet). The rate that applies is fixed when the order is placed
            and is shown with the order; a later change to the rates applies
            only to orders placed after it.
          </p>

          <h3 className="font-heading text-primary mb-3 text-xl font-semibold">
            7.3 Taxes
          </h3>
          <p className="text-primary/80 mb-4 leading-relaxed">
            Sellers are responsible for determining and paying all applicable
            taxes on their sales. Thriftverse is not responsible for tax
            compliance.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            8. Intellectual Property
          </h2>
          <p className="text-primary/80 mb-4 leading-relaxed">
            You retain ownership of content you upload to Thriftverse. By
            uploading content, you grant us a license to display, store, and
            distribute it as necessary to provide our services. You represent
            that you have all necessary rights to the content you upload.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            9. Disputes
          </h2>
          <p className="text-primary/80 mb-4 leading-relaxed">
            Disputes between buyers and sellers should be resolved directly
            between the parties. Thriftverse may assist in dispute resolution
            but is not obligated to do so. We reserve the right to suspend
            accounts involved in disputes until resolution.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            10. Limitation of Liability
          </h2>
          <p className="text-primary/80 mb-4 leading-relaxed">
            Thriftverse provides the platform &quot;as is&quot; without
            warranties of any kind. We are not liable for:
          </p>
          <ul className="text-primary/80 mb-4 list-disc space-y-2 pl-6">
            <li>Disputes between buyers and sellers</li>
            <li>Quality or accuracy of product listings</li>
            <li>Shipping delays or issues</li>
            <li>Payment processing errors</li>
            <li>Loss of data or business interruption</li>
          </ul>
          <p className="text-primary/80 mb-4 leading-relaxed">
            Our total liability shall not exceed the fees paid by you in the
            past 12 months.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            11. Indemnification
          </h2>
          <p className="text-primary/80 mb-4 leading-relaxed">
            You agree to indemnify and hold Thriftverse harmless from any
            claims, damages, or expenses arising from your use of the platform,
            your violation of these terms, or your violation of any rights of
            others.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            12. Changes to Terms
          </h2>
          <p className="text-primary/80 mb-4 leading-relaxed">
            We may modify these terms at any time. We will notify users of
            significant changes via email. Continued use of Thriftverse after
            changes constitutes acceptance of the new terms.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            13. Governing Law
          </h2>
          <p className="text-primary/80 mb-4 leading-relaxed">
            These terms are governed by the laws of Nepal. Any disputes shall be
            resolved in the courts of Butwal, Nepal.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="font-heading text-primary mb-4 text-2xl font-bold">
            14. Contact Information
          </h2>
          <p className="text-primary/80 mb-4 leading-relaxed">
            For questions about these terms, contact us at:
          </p>
          <div className="bg-surface border-border rounded-lg border p-6">
            <p className="text-primary/80">
              <strong>Email:</strong> thriiftverse.shop@gmail.com
            </p>
          </div>
        </section>
      </div>
    </PageLayout>
  );
}
