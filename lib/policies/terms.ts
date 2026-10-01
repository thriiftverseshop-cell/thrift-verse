import type { PolicyDoc } from "./types";

/** Terms & Conditions — wording unchanged from the August 2026 revision. */
export const TERMS_OF_SERVICE: PolicyDoc = {
  title: "Terms & Conditions",
  intro:
    "These Terms and Conditions govern your use of our mobile application and services. By accessing or using Thriftverse, you accept and agree to be bound by these terms.",
  updated: "Last updated: August 2026",
  contactLead: "For questions about these terms, contact us at:",
  sections: [
    {
      title: "1. Acceptance of Terms",
      blocks: [
        {
          kind: "text",
          text: "By accessing and using Thriftverse, you accept and agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our platform.",
        },
      ],
    },
    {
      title: "2. Description of Service",
      blocks: [
        {
          kind: "text",
          text: "Thriftverse is a marketplace where users create and manage their own thrift stores and sell pre-owned, vintage, and secondhand goods. We facilitate transactions between sellers and buyers, including payments, shipping coordination, and buyer protection features described below.",
        },
      ],
    },
    {
      title: "3. Product Categories",
      blocks: [
        {
          kind: "text",
          text: "Thriftverse specializes in pre-owned, vintage, and secondhand goods across categories including Clothing, Shoes, Accessories, Bags, Jewelry, Home & Decor, Electronics (in working condition), Books, and Other compliant items.",
        },
        {
          kind: "text",
          text: "All products must be authentic, accurately described, and comply with our Prohibited Items policy. Sellers are responsible for ensuring their listings meet these requirements.",
        },
      ],
    },
    {
      title: "4. User Accounts",
      blocks: [
        {
          kind: "bullets",
          heading: "Account creation",
          items: [
            "You must be at least 18 years old to create an account",
            "You must provide accurate and complete information",
            "You are responsible for maintaining account security",
            "You are responsible for all activities under your account",
          ],
        },
        {
          kind: "text",
          text: "Account termination: we reserve the right to suspend or terminate accounts that violate these terms, engage in fraudulent activity, or for any other reason at our discretion.",
        },
      ],
    },
    {
      title: "5. Seller Responsibilities",
      blocks: [
        { kind: "text", text: "As a seller you agree to:" },
        {
          kind: "bullets",
          items: [
            "Provide accurate descriptions and photos of items for sale",
            "Honor all sales and fulfill orders in a timely manner",
            "Ship items securely and on time",
            "Comply with all applicable laws and regulations",
            "Not sell prohibited, illegal, or counterfeit items",
            "Be responsive to buyer questions and refund requests",
            "Maintain accurate inventory and pricing",
          ],
        },
      ],
    },
    {
      title: "6. Prohibited Items",
      blocks: [
        { kind: "text", text: "The following items are prohibited:" },
        {
          kind: "bullets",
          items: [
            "Illegal drugs, weapons, or controlled substances",
            "Counterfeit or replica items",
            "Stolen goods",
            "Items that infringe intellectual property rights",
            "Adult content or services",
            "Live animals",
            "Hazardous materials",
          ],
        },
      ],
    },
    {
      title: "7. Payments & Fees",
      blocks: [
        {
          kind: "text",
          text: "Buyers can pay by eSewa, FonePay, or Cash on Delivery (COD) where supported. Prepaid payments are processed through the respective gateway, and standard gateway fees may apply. Thriftverse applies a small platform fee on completed sales; the remaining amount is the seller's earning. Sellers are responsible for determining and paying any applicable taxes on their sales.",
        },
      ],
    },
    {
      title: "8. ThriftCoin",
      blocks: [
        {
          kind: "text",
          text: "ThriftCoin is a virtual, promotional credit within Thriftverse. You may earn ThriftCoins through eligible orders, rewards, and promotions, receive them as an onboarding or review bonus, or purchase a top-up via eSewa. ThriftCoins can be applied toward eligible purchases.",
        },
        {
          kind: "text",
          text: "ThriftCoins have no independent cash value, are non-transferable, and cannot be exchanged or withdrawn for cash. Balances cannot go below zero. Thriftverse may grant, adjust, or reverse ThriftCoins to correct errors, run promotions, or address abuse, and may change the program at any time.",
        },
      ],
    },
    {
      title: "9. Offer Codes & Promotions",
      blocks: [
        {
          kind: "text",
          text: "Sellers may create an offer code for their store, and Thriftverse may issue platform-wide promotional codes. Only one offer code can be applied per order, and discounts apply to the product subtotal, not shipping. Codes are subject to their stated conditions (validity period or usage limits) and may be modified or withdrawn at any time. Codes obtained or used fraudulently may be voided.",
        },
      ],
    },
    {
      title: "10. Store & Closet Verification",
      blocks: [
        {
          kind: "text",
          text: "Verification is optional and helps buyers trust your store. To be verified you may be asked to submit a government-issued ID, a PAN number and document (for store owners), a public social media link, and to meet basic quality requirements (clear profile/logo, address and contact number, and a minimum number of listings). Thriftverse reviews submissions and may approve, reject, or later revoke verification at its discretion. Submitted documents are used only to verify your account and are handled per our Privacy Policy.",
        },
        { kind: "link", label: "Read the Privacy Policy", href: "/policies/privacy" },
      ],
    },
    {
      title: "11. Shipping & Delivery",
      blocks: [
        {
          kind: "text",
          text: "Orders are delivered through courier partners, including Nepal Can Move (NCM). Sellers must dispatch items within the stated handling window; failure to do so may result in cancellation and refund to the buyer. Tracking updates appear in the order details once the parcel is scanned. Delivery timelines provided by couriers are estimates and may vary.",
        },
      ],
    },
    {
      title: "12. Returns & Refunds",
      blocks: [
        {
          kind: "text",
          text: "Returns and refunds on Thriftverse are governed by our Return & Refund Policy, which forms part of these terms. It sets the return window for each product category, what qualifies as Significantly Not As Described (SNAD), which items are final sale, and how approved refunds are paid out.",
        },
        {
          kind: "text",
          text: "By listing an item, sellers agree to honour that policy, to respond to return requests raised within the applicable window, and to accept returns for items that are not as described. By placing an order, buyers agree to raise any claim within the window for the item's category, with the photographic evidence the policy requires.",
        },
        {
          kind: "text",
          text: "Approved refunds are issued to the original payment method or your Thriftverse wallet. Thriftverse may withhold or reverse a seller's payout for an order under an open return claim, and may deduct an approved refund from that seller's earnings.",
        },
        { kind: "link", label: "Read the Return & Refund Policy", href: "/policies/refund" },
      ],
    },
    {
      title: "13. Reviews & Ratings",
      blocks: [
        {
          kind: "text",
          text: "Buyers may rate and review a seller after a completed order. Reviews must be honest, based on a genuine transaction, and free of abusive, misleading, or unlawful content. Thriftverse may remove reviews that violate these terms and may reward genuine reviews with ThriftCoins as part of a promotion.",
        },
      ],
    },
    {
      title: "14. Referral & Founder Programs",
      blocks: [
        {
          kind: "text",
          text: "Thriftverse may offer referral rewards and an invitation-based Founder Circle with benefits such as a verified badge, reduced fees, or promotions. Participation and rewards are subject to program rules, availability, and anti-abuse checks. Thriftverse may modify, suspend, or end these programs, or withhold rewards obtained through fraud or manipulation.",
        },
      ],
    },
    {
      title: "15. Intellectual Property",
      blocks: [
        {
          kind: "text",
          text: "You retain ownership of content you upload to Thriftverse. By uploading content, you grant us a license to display, store, and distribute it as necessary to provide our services. You represent that you have all necessary rights to the content you upload.",
        },
      ],
    },
    {
      title: "16. Disputes",
      blocks: [
        {
          kind: "text",
          text: "Disputes between buyers and sellers should be resolved directly between the parties. Thriftverse may assist in dispute resolution, including through our return and refund process, but is not obligated to do so. We reserve the right to suspend accounts involved in disputes until resolution.",
        },
      ],
    },
    {
      title: "17. Limitation of Liability",
      blocks: [
        { kind: "text", text: 'Thriftverse provides the platform "as is" without warranties of any kind. We are not liable for:' },
        {
          kind: "bullets",
          items: [
            "Disputes between buyers and sellers",
            "Quality or accuracy of product listings",
            "Shipping delays or issues",
            "Payment processing errors",
            "Loss of data or business interruption",
          ],
        },
      ],
    },
    {
      title: "18. Indemnification",
      blocks: [
        {
          kind: "text",
          text: "You agree to indemnify and hold Thriftverse harmless from any claims, damages, or expenses arising from your use of the platform, your violation of these terms, or your violation of any rights of others.",
        },
      ],
    },
    {
      title: "19. Changes to Terms",
      blocks: [
        {
          kind: "text",
          text: "We may modify these terms at any time. We will notify users of significant changes via email or in-app notification. Continued use of Thriftverse after changes constitutes acceptance of the new terms.",
        },
      ],
    },
    {
      title: "20. Governing Law",
      blocks: [{ kind: "text", text: "These terms are governed by the laws of Nepal. Any disputes shall be resolved in the courts of Butwal, Nepal." }],
    },
  ],
};
