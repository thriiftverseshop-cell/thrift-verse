import type { PolicyDoc } from "./types";

/** Privacy Policy — wording unchanged from the July 2026 revision. */
export const PRIVACY_POLICY: PolicyDoc = {
  title: "Privacy Policy",
  intro:
    "At Thriftverse, your privacy is our priority. This policy outlines how we collect, use, and protect your personal information within our sustainable fashion marketplace.",
  updated: "Last updated: July 2026",
  contactLead: "If you have questions about this privacy policy or your data, please contact us at:",
  sections: [
    {
      title: "1. Introduction",
      blocks: [
        {
          kind: "text",
          text: "Welcome to Thriftverse. We respect your privacy and are committed to protecting your personal data. This privacy policy explains how we collect, use, and safeguard your information when you use our platform to buy, sell, and manage a thrift store.",
        },
      ],
    },
    {
      title: "2. Information We Collect",
      blocks: [
        {
          kind: "bullets",
          heading: "Information you provide",
          items: [
            "Account information (name, email, password)",
            "Store information (username, bio, profile photo or logo)",
            "Contact details (phone number and delivery/shipping address)",
            "Product listings (photos, descriptions, prices)",
            "Verification documents, if you apply to get verified (a government-issued ID, and a PAN number and document for store owners)",
            "A public social media link submitted for verification",
            "Payment details processed through our gateways (e.g. eSewa, FonePay)",
            "Communication and content (messages, support requests, reviews, and product comments)",
          ],
        },
        {
          kind: "bullets",
          heading: "Information we collect automatically",
          items: [
            "Usage data (screens visited, features used)",
            "Device information (device type, app version, IP address)",
            "Push-notification tokens (to deliver order and account notifications)",
            "Analytics data via our analytics provider (e.g. PostHog)",
            "ThriftCoin balance and transaction history",
            "Referral and program participation data",
          ],
        },
      ],
    },
    {
      title: "3. How We Use Your Information",
      blocks: [
        {
          kind: "bullets",
          items: [
            "Provide and maintain your storefront and orders",
            "Process payments and, where used, Cash on Delivery",
            "Operate the ThriftCoin program, rewards, and offer codes",
            "Verify seller identity and review verification requests",
            "Coordinate shipping and delivery with courier partners",
            "Send order updates, transactional messages, and push notifications",
            "Prevent fraud and ensure platform security",
            "Improve our platform and provide customer support",
          ],
        },
      ],
    },
    {
      title: "4. Information Sharing",
      blocks: [
        { kind: "text", text: "We do not sell your personal information. We may share your data with:" },
        {
          kind: "bullets",
          items: [
            "Payment processors (e.g. eSewa, FonePay) to process transactions",
            "Courier partners (e.g. Nepal Can Move) to deliver your orders",
            "Service providers for cloud hosting, analytics, and email",
            "Authorities when required by law or to protect our rights",
          ],
        },
        { kind: "text", text: "Please note that your store profile, product listings, and reviews are publicly visible." },
      ],
    },
    {
      title: "5. Verification & Sensitive Documents",
      blocks: [
        {
          kind: "text",
          text: "If you request store or closet verification, the government-issued ID, PAN details, and documents you submit are used solely to confirm your identity and eligibility. Access is restricted to authorized reviewers, documents are stored securely, and they are never shown publicly or sold. You can decline verification; it is optional.",
        },
      ],
    },
    {
      title: "6. Notifications & Communications",
      blocks: [
        {
          kind: "text",
          text: "We use your device's push-notification token to send order updates, delivery status, and account alerts. You can turn off push notifications in your device settings, and you may opt out of marketing messages while still receiving essential transactional messages.",
        },
      ],
    },
    {
      title: "7. Data Security",
      blocks: [
        { kind: "text", text: "We implement industry-standard security measures to protect your data, including:" },
        {
          kind: "bullets",
          items: [
            "Encryption of data in transit and at rest",
            "Regular security reviews and updates",
            "Access controls and authentication",
            "Secure payment processing through certified gateways",
          ],
        },
      ],
    },
    {
      title: "8. Your Rights",
      blocks: [
        { kind: "text", text: "You have the right to:" },
        {
          kind: "bullets",
          items: [
            "Access your personal data",
            "Correct inaccurate information",
            "Request deletion of your data",
            "Export your data",
            "Opt out of marketing communications",
            "Object to certain data processing",
          ],
        },
        { kind: "link", label: "Manage your data", href: "/settings/data-privacy" },
      ],
    },
    {
      title: "9. Data Retention",
      blocks: [
        {
          kind: "text",
          text: "We retain your information as long as your account is active or as needed to provide services. After account deletion, we may retain certain information — such as order and transaction records — for legal compliance, dispute resolution, and fraud prevention.",
        },
      ],
    },
    {
      title: "10. Children's Privacy",
      blocks: [
        {
          kind: "text",
          text: "Thriftverse is not intended for users under 18 years of age. We do not knowingly collect information from children. If we discover we have collected data from a child, we will delete it immediately.",
        },
      ],
    },
    {
      title: "11. Changes to This Policy",
      blocks: [
        {
          kind: "text",
          text: "We may update this privacy policy from time to time. We will notify you of significant changes via email or in-app notification. Your continued use of Thriftverse after changes constitutes acceptance.",
        },
      ],
    },
  ],
};
