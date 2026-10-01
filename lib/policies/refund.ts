import type { PolicyDoc } from "./types";

/** Return & Refund Policy — the windows the checkout and claim flows enforce. */
export const REFUND_POLICY: PolicyDoc = {
  title: "Return & Refund Policy",
  intro:
    "Different kinds of pre-owned items need different return rules. Here is the window for each category, what counts as not-as-described, and how an approved refund is paid.",
  updated: "Effective date: July 14, 2026",
  contactLead: "For return or refund questions, reach us at:",
  sections: [
    {
      title: "1. Overview",
      blocks: [
        {
          kind: "text",
          text: "As a marketplace hosting independent thrift sellers, we recognize that different categories of pre-owned, vintage, and second-hand items require tailored return and refund parameters. The rules below apply to every order placed on Thriftverse.",
        },
      ],
    },
    {
      title: "2. Return Windows by Category",
      blocks: [
        {
          kind: "text",
          text: "You may request a return within the window for the item's category, counted from confirmed delivery:",
        },
        {
          kind: "facts",
          facts: [
            { label: "Clothing, Shoes, Accessories & Jewelry, Bags, Books, Other", value: "2 days" },
            { label: "Toys, Home & Garden", value: "3 days" },
            { label: "Electronics, Sports", value: "5 days" },
            { label: "Furniture, Automotive", value: "7 days" },
            { label: "Beauty & Health", value: "Final sale" },
          ],
        },
      ],
    },
    {
      title: "3. Significantly Not As Described (SNAD)",
      blocks: [
        {
          kind: "text",
          text: "If an item arrives with unlisted damage, incorrect dimensions, structural failures, or authenticity issues, you are eligible for a return within 48 hours of confirmed delivery, regardless of the category window above. For verified SNAD claims, Thriftverse or the seller covers the return shipping.",
        },
      ],
    },
    {
      title: "4. Return Requirements",
      blocks: [
        { kind: "text", text: "All return claims must be accompanied by:" },
        {
          kind: "bullets",
          items: ["Photographic evidence clearly showing the discrepancy", "The original packaging", "The attached Thriftverse security tag"],
        },
        { kind: "text", text: "Claims raised without this evidence, or after the return window has closed, may be declined." },
      ],
    },
    {
      title: "5. Change of Mind",
      blocks: [
        {
          kind: "text",
          text: "Where a change-of-mind return is permitted within the category's window, the buyer is responsible for return shipping and the original shipping cost is deducted from the refund.",
        },
      ],
    },
    {
      title: "6. Non-Returnable Items",
      blocks: [
        { kind: "text", text: "The following are final sale and cannot be returned:" },
        {
          kind: "bullets",
          items: [
            "Beauty & Health products (final sale)",
            "Intimate apparel, swimwear, and pierced earrings",
            "Electronics with liquid damage or software modification",
            "Any item that fails hygiene requirements",
          ],
        },
      ],
    },
    {
      title: "7. Refund Processing",
      blocks: [
        { kind: "text", text: "Once your return is received and verified, refunds are processed within 3 to 5 business days." },
        {
          kind: "text",
          text: "Refunds are issued to your original payment method or credited to your Thriftverse digital wallet, based on your preference. For prepaid orders (e.g. eSewa or FonePay), refunds are returned to the original payment method or your wallet. For Cash on Delivery (COD) orders, since no online payment was captured, approved refunds are credited to your Thriftverse wallet or arranged with our team.",
        },
        {
          kind: "text",
          text: "Shipping charges are non-refundable unless the return is the direct result of a verified seller error or listing misrepresentation.",
        },
      ],
    },
    {
      title: "8. How to Request a Return",
      blocks: [
        {
          kind: "text",
          text: "Contact us within the applicable return window with your order ID and photographic evidence of the issue. Our team will review your claim and guide you through the return.",
        },
        { kind: "link", label: "Report an issue", href: "/settings/report-issue" },
      ],
    },
  ],
};
