import {
  BagIcon,
  CalendarIcon,
  CheckmarkSealFillIcon,
  GearIcon,
  HelpIcon,
  LinkIcon,
  LockIcon,
  MailIcon,
  PencilIcon,
  RightArrowIcon,
  UserIcon,
} from "@/components/icons";
import { AuthScreenLayout } from "@/components/layouts/AuthScreenLayout";
import { Typography } from "@/components/ui/Typography/Typography";
import { useRouter } from "expo-router";
import React from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { colors } from "@/constants/tokens";

// Icon mapping for policy sections
const SECTION_ICON_MAP: Record<string, React.ReactNode> = {
  "info.circle": <HelpIcon width={24} height={24} color={colors.ink} />,
  gear: <GearIcon width={24} height={24} color={colors.ink} />,
  "square.on.square": <LinkIcon width={24} height={24} color={colors.ink} />,
  "lock.shield": <LockIcon width={24} height={24} color={colors.ink} />,
  "checkmark.shield": (
    <CheckmarkSealFillIcon width={24} height={24} color={colors.ink} />
  ),
  calendar: <CalendarIcon width={24} height={24} color={colors.ink} />,
  "person.circle": <UserIcon width={24} height={24} color={colors.ink} />,
  "pencil.circle": <PencilIcon width={24} height={24} color={colors.ink} />,
  envelope: <MailIcon width={24} height={24} color={colors.ink} />,
  bag: <BagIcon width={24} height={24} color={colors.ink} />,
};

export default function TermsScreen() {
  const router = useRouter();

  return (
    <AuthScreenLayout
      showHeader
      headerTitle="Terms & Conditions"
      headerAlignment="center"
      backgroundColor={colors.canvasSunk}
      showBackButton
    >
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View className="px-6 py-6">
          {/* Header */}
          <View className="mb-6">
            <Typography variation="body" className="leading-6 text-slate-600">
              Welcome to Thriftverse. These Terms and Conditions govern your use
              of our mobile application and services. By accessing or using
              Thriftverse, you accept and agree to be bound by these terms.
            </Typography>
          </View>

          <Typography variation="caption" className="mb-8 text-slate-400">
            LAST UPDATED: AUGUST 2026
          </Typography>

          {/* 1. Acceptance of Terms */}
          <SectionWithIcon title="1. Acceptance of Terms" icon="checkmark.shield">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              By accessing and using Thriftverse, you accept and agree to be
              bound by these Terms of Service. If you do not agree to these
              terms, please do not use our platform.
            </Typography>
          </SectionWithIcon>

          {/* 2. Description of Service */}
          <SectionWithIcon title="2. Description of Service" icon="info.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Thriftverse is a marketplace where users create and manage their
              own thrift stores and sell pre-owned, vintage, and secondhand
              goods. We facilitate transactions between sellers and buyers,
              including payments, shipping coordination, and buyer protection
              features described below.
            </Typography>
          </SectionWithIcon>

          {/* 3. Product Categories */}
          <SectionWithIcon title="3. Product Categories" icon="info.circle">
            <Typography
              variation="body-sm"
              className="leading-6 mb-3 text-slate-600"
            >
              Thriftverse specializes in pre-owned, vintage, and secondhand
              goods across categories including Clothing, Shoes, Accessories,
              Bags, Jewelry, Home &amp; Decor, Electronics (in working
              condition), Books, and Other compliant items.{"\n\n"}All products
              must be authentic, accurately described, and comply with our
              Prohibited Items policy. Sellers are responsible for ensuring their
              listings meet these requirements.
            </Typography>
          </SectionWithIcon>

          {/* 4. User Accounts */}
          <SectionWithIcon title="4. User Accounts" icon="person.circle">
            <View className="mb-4">
              <Typography
                variation="body-sm"
                className="font-semibold text-slate-800 mb-2"
              >
                Account Creation
              </Typography>
              <Typography
                variation="body-sm"
                className="leading-6 text-slate-600"
              >
                • You must be at least 18 years old to create an account{"\n"}•
                You must provide accurate and complete information{"\n"}• You are
                responsible for maintaining account security{"\n"}• You are
                responsible for all activities under your account
              </Typography>
            </View>
            <View>
              <Typography
                variation="body-sm"
                className="font-semibold text-slate-800 mb-2"
              >
                Account Termination
              </Typography>
              <Typography
                variation="body-sm"
                className="leading-6 text-slate-600"
              >
                We reserve the right to suspend or terminate accounts that
                violate these terms, engage in fraudulent activity, or for any
                other reason at our discretion.
              </Typography>
            </View>
          </SectionWithIcon>

          {/* 5. Seller Responsibilities */}
          <SectionWithIcon title="5. Seller Responsibilities" icon="person.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              As a seller you agree to:{"\n\n"}• Provide accurate descriptions
              and photos of items for sale{"\n"}• Honor all sales and fulfill
              orders in a timely manner{"\n"}• Ship items securely and on time
              {"\n"}• Comply with all applicable laws and regulations{"\n"}• Not
              sell prohibited, illegal, or counterfeit items{"\n"}• Be responsive
              to buyer questions and refund requests{"\n"}• Maintain accurate
              inventory and pricing
            </Typography>
          </SectionWithIcon>

          {/* 6. Prohibited Items */}
          <SectionWithIcon title="6. Prohibited Items" icon="lock.shield">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              The following items are prohibited:{"\n\n"}• Illegal drugs,
              weapons, or controlled substances{"\n"}• Counterfeit or replica
              items{"\n"}• Stolen goods{"\n"}• Items that infringe intellectual
              property rights{"\n"}• Adult content or services{"\n"}• Live
              animals{"\n"}• Hazardous materials
            </Typography>
          </SectionWithIcon>

          {/* 7. Payments and Fees */}
          <SectionWithIcon title="7. Payments &amp; Fees" icon="gear">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Buyers can pay by eSewa, FonePay, or Cash on Delivery (COD) where
              supported. Prepaid payments are processed through the respective
              gateway, and standard gateway fees may apply. Thriftverse applies a
              small platform fee on completed sales; the remaining amount is the
              seller&apos;s earning. Sellers are responsible for determining and
              paying any applicable taxes on their sales.
            </Typography>
          </SectionWithIcon>

          {/* 8. ThriftCoin */}
          <SectionWithIcon title="8. ThriftCoin" icon="checkmark.shield">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              ThriftCoin is a virtual, promotional credit within Thriftverse. You
              may earn ThriftCoins through eligible orders, rewards, and
              promotions, receive them as an onboarding or review bonus, or
              purchase a top-up via eSewa. ThriftCoins can be applied toward
              eligible purchases.{"\n\n"}ThriftCoins have no independent cash
              value, are non-transferable, and cannot be exchanged or withdrawn
              for cash. Balances cannot go below zero. Thriftverse may grant,
              adjust, or reverse ThriftCoins to correct errors, run promotions,
              or address abuse, and may change the program at any time.
            </Typography>
          </SectionWithIcon>

          {/* 9. Offer Codes & Promotions */}
          <SectionWithIcon title="9. Offer Codes &amp; Promotions" icon="square.on.square">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Sellers may create an offer code for their store, and Thriftverse
              may issue platform-wide promotional codes. Only one offer code can
              be applied per order, and discounts apply to the product subtotal,
              not shipping. Codes are subject to their stated conditions
              (validity period or usage limits) and may be modified or withdrawn
              at any time. Codes obtained or used fraudulently may be voided.
            </Typography>
          </SectionWithIcon>

          {/* 10. Store Verification */}
          <SectionWithIcon title="10. Store &amp; Closet Verification" icon="checkmark.shield">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Verification is optional and helps buyers trust your store. To be
              verified you may be asked to submit a government-issued ID, a PAN
              number and document (for store owners), a public social media link,
              and to meet basic quality requirements (clear profile/logo,
              address and contact number, and a minimum number of listings).
              Thriftverse reviews submissions and may approve, reject, or later
              revoke verification at its discretion. Submitted documents are used
              only to verify your account and are handled per our Privacy Policy.
            </Typography>
          </SectionWithIcon>

          {/* 11. Shipping & Delivery */}
          <SectionWithIcon title="11. Shipping &amp; Delivery" icon="info.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Orders are delivered through courier partners, including Nepal Can
              Move (NCM). Sellers must dispatch items within the stated handling
              window; failure to do so may result in cancellation and refund to
              the buyer. Tracking updates appear in the order details once the
              parcel is scanned. Delivery timelines provided by couriers are
              estimates and may vary.
            </Typography>
          </SectionWithIcon>

          {/* 12. Returns & Refunds — incorporated by reference. The return
              windows and eligibility rules live in one place (the Return &
              Refund Policy) so these terms can never drift out of sync with
              the policy the checkout and listing flows actually enforce. */}
          <SectionWithIcon title="12. Returns &amp; Refunds" icon="bag">
            <Typography
              variation="body-sm"
              className="leading-6 mb-3 text-slate-600"
            >
              Returns and refunds on Thriftverse are governed by our Return
              &amp; Refund Policy, which forms part of these terms. It sets the
              return window for each product category, what qualifies as
              Significantly Not As Described (SNAD), which items are final
              sale, and how approved refunds are paid out.{"\n\n"}By listing an
              item, sellers agree to honour that policy, to respond to return
              requests raised within the applicable window, and to accept
              returns for items that are not as described. By placing an order,
              buyers agree to raise any claim within the window for the
              item&apos;s category, with the photographic evidence the policy
              requires.{"\n\n"}Approved refunds are issued to the original
              payment method or your Thriftverse wallet. Thriftverse may
              withhold or reverse a seller&apos;s payout for an order under an
              open return claim, and may deduct an approved refund from that
              seller&apos;s earnings.
            </Typography>

            <Pressable
              onPress={() => router.push("/policies/refund")}
              className="flex-row items-center justify-between gap-2 bg-slate-50 p-4 rounded-lg"
            >
              <View className="flex-row items-center gap-2 flex-1">
                <BagIcon width={16} height={16} color={colors.ink} />
                <Typography variation="body-sm" className="text-slate-800">
                  Read the Return &amp; Refund Policy
                </Typography>
              </View>
              <RightArrowIcon width={16} height={16} color={colors.ink} />
            </Pressable>
          </SectionWithIcon>

          {/* 13. Reviews & Ratings */}
          <SectionWithIcon title="13. Reviews &amp; Ratings" icon="pencil.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Buyers may rate and review a seller after a completed order.
              Reviews must be honest, based on a genuine transaction, and free of
              abusive, misleading, or unlawful content. Thriftverse may remove
              reviews that violate these terms and may reward genuine reviews with
              ThriftCoins as part of a promotion.
            </Typography>
          </SectionWithIcon>

          {/* 14. Referral & Founder Programs */}
          <SectionWithIcon title="14. Referral &amp; Founder Programs" icon="person.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Thriftverse may offer referral rewards and an invitation-based
              Founder Circle with benefits such as a verified badge, reduced
              fees, or promotions. Participation and rewards are subject to
              program rules, availability, and anti-abuse checks. Thriftverse may
              modify, suspend, or end these programs, or withhold rewards obtained
              through fraud or manipulation.
            </Typography>
          </SectionWithIcon>

          {/* 15. Intellectual Property */}
          <SectionWithIcon title="15. Intellectual Property" icon="lock.shield">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              You retain ownership of content you upload to Thriftverse. By
              uploading content, you grant us a license to display, store, and
              distribute it as necessary to provide our services. You represent
              that you have all necessary rights to the content you upload.
            </Typography>
          </SectionWithIcon>

          {/* 16. Disputes */}
          <SectionWithIcon title="16. Disputes" icon="info.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Disputes between buyers and sellers should be resolved directly
              between the parties. Thriftverse may assist in dispute resolution,
              including through our return and refund process, but is not
              obligated to do so. We reserve the right to suspend accounts
              involved in disputes until resolution.
            </Typography>
          </SectionWithIcon>

          {/* 17. Limitation of Liability */}
          <SectionWithIcon title="17. Limitation of Liability" icon="lock.shield">
            <Typography
              variation="body-sm"
              className="leading-6 mb-3 text-slate-600"
            >
              Thriftverse provides the platform &quot;as is&quot; without
              warranties of any kind. We are not liable for:
            </Typography>
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              • Disputes between buyers and sellers{"\n"}• Quality or accuracy of
              product listings{"\n"}• Shipping delays or issues{"\n"}• Payment
              processing errors{"\n"}• Loss of data or business interruption
            </Typography>
          </SectionWithIcon>

          {/* 18. Indemnification */}
          <SectionWithIcon title="18. Indemnification" icon="lock.shield">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              You agree to indemnify and hold Thriftverse harmless from any
              claims, damages, or expenses arising from your use of the platform,
              your violation of these terms, or your violation of any rights of
              others.
            </Typography>
          </SectionWithIcon>

          {/* 19. Changes to Terms */}
          <SectionWithIcon title="19. Changes to Terms" icon="pencil.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              We may modify these terms at any time. We will notify users of
              significant changes via email or in-app notification. Continued use
              of Thriftverse after changes constitutes acceptance of the new
              terms.
            </Typography>
          </SectionWithIcon>

          {/* 20. Governing Law */}
          <SectionWithIcon title="20. Governing Law" icon="info.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              These terms are governed by the laws of Nepal. Any disputes shall
              be resolved in the courts of Butwal, Nepal.
            </Typography>
          </SectionWithIcon>

          {/* 21. Contact Information */}
          <SectionWithIcon title="21. Contact Information" icon="envelope">
            <Typography
              variation="body-sm"
              className="leading-6 text-slate-600 mb-3"
            >
              For questions about these terms, contact us at:
            </Typography>

            <Pressable
              onPress={() =>
                Linking.openURL("mailto:thriiftverse.shop@gmail.com")
              }
              className="flex-row items-center gap-2 bg-slate-50 p-4 rounded-lg"
            >
              <MailIcon width={16} height={16} color={colors.ink} />
              <Typography variation="body-sm" className="text-slate-800">
                thriiftverse.shop@gmail.com
              </Typography>
            </Pressable>

            <Typography
              variation="body-sm"
              className="leading-6 text-slate-600 mt-4"
            >
              Grievance Officer: Binod Khatri{"\n"}
              Thriftverse, Butwal, Nepal
            </Typography>
          </SectionWithIcon>
        </View>
      </ScrollView>
    </AuthScreenLayout>
  );
}

function SectionWithIcon({
  title,
  icon,
  children,
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mb-8">
      <View className="flex-row items-center gap-3 mb-4">
        {SECTION_ICON_MAP[icon] || (
          <HelpIcon width={24} height={24} color={colors.ink} />
        )}
        <Typography variation="h4" className="font-sans-bold text-slate-800">
          {title}
        </Typography>
      </View>
      <View style={{ marginLeft: 36 }}>{children}</View>
    </View>
  );
}
