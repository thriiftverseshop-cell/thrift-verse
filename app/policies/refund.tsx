import { CustomHeader } from "@/components/navigation/CustomHeader";
import { Typography } from "@/components/ui/Typography";
import React from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { colors } from "@/constants/tokens";

const SUPPORT_EMAIL = "thriiftverse.shop@gmail.com";

// Return windows by product category, counted from confirmed delivery.
const RETURN_WINDOWS: { categories: string; window: string }[] = [
  {
    categories: "Clothing, Shoes, Accessories & Jewelry, Bags, Books, Other",
    window: "2 Days",
  },
  { categories: "Toys, Home & Garden", window: "3 Days" },
  { categories: "Electronics, Sports", window: "5 Days" },
  { categories: "Furniture, Automotive", window: "7 Days" },
  { categories: "Beauty & Health", window: "Final Sale" },
];

export default function RefundScreen() {
  return (
    <View className="flex-1 bg-white">
      <CustomHeader title="Return & Refund Policy" showBackButton />

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View className="px-6 py-4">
          <Typography
            variation="caption"
            className="mb-6"
            style={{ color: colors.inkSoft }}
          >
            Effective date: July 14, 2026
          </Typography>

          <Section title="1. Overview">
            As a marketplace hosting independent thrift sellers, we recognize
            that different categories of pre-owned, vintage, and second-hand
            items require tailored return and refund parameters. The rules below
            apply to every order placed on Thriftverse.
          </Section>

          <Section title="2. Return Windows by Category">
            You may request a return within the window for the item&apos;s
            category, counted from confirmed delivery:
          </Section>

          {/* Category window table */}
          <View className="mb-6 rounded-xl border border-slate-200 overflow-hidden">
            {RETURN_WINDOWS.map((row, index) => (
              <View
                key={row.categories}
                className={`flex-row items-center px-4 py-3 ${
                  index % 2 === 0 ? "bg-slate-50" : "bg-white"
                }`}
              >
                <Typography
                  variation="body-sm"
                  className="flex-1 leading-5"
                  style={{ color: colors.inkSoft }}
                >
                  {row.categories}
                </Typography>
                <Typography
                  variation="body-sm"
                  className="ml-3 font-sans-semibold"
                  style={{ color: colors.ink }}
                >
                  {row.window}
                </Typography>
              </View>
            ))}
          </View>

          <Section title="3. Significantly Not As Described (SNAD)">
            If an item arrives with unlisted damage, incorrect dimensions,
            structural failures, or authenticity issues, you are eligible for a
            return within 48 hours of confirmed delivery, regardless of the
            category window above. For verified SNAD claims, Thriftverse or the
            seller covers the return shipping.
          </Section>

          <Section title="4. Return Requirements">
            All return claims must be accompanied by:{"\n\n"}• Photographic
            evidence clearly showing the discrepancy{"\n"}• The original
            packaging{"\n"}• The attached Thriftverse security tag{"\n\n"}
            Claims raised without this evidence, or after the return window has
            closed, may be declined.
          </Section>

          <Section title="5. Change of Mind">
            Where a change-of-mind return is permitted within the
            category&apos;s window, the buyer is responsible for return shipping
            and the original shipping cost is deducted from the refund.
          </Section>

          <Section title="6. Non-Returnable Items">
            The following are final sale and cannot be returned:{"\n\n"}• Beauty
            & Health products (final sale){"\n"}• Intimate apparel, swimwear, and
            pierced earrings{"\n"}• Electronics with liquid damage or software
            modification{"\n"}• Any item that fails hygiene requirements
          </Section>

          <Section title="7. Refund Processing">
            Once your return is received and verified, refunds are processed
            within 3 to 5 business days.{"\n\n"}Refunds are issued to your
            original payment method or credited to your Thriftverse digital
            wallet, based on your preference. For prepaid orders (e.g. eSewa or
            FonePay), refunds are returned to the original payment method or your
            wallet. For Cash on Delivery (COD) orders, since no online payment
            was captured, approved refunds are credited to your Thriftverse
            wallet or arranged with our team.{"\n\n"}Shipping charges are
            non-refundable unless the return is the direct result of a verified
            seller error or listing misrepresentation.
          </Section>

          <Section title="8. How to Request a Return">
            Contact us within the applicable return window with your order ID and
            photographic evidence of the issue. Our team will review your claim
            and guide you through the return.
          </Section>

          <Section title="9. Contact Us">
            For return or refund questions, reach us at:
          </Section>

          <Pressable
            onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
            className="flex-row items-center gap-2 bg-slate-50 p-4 rounded-lg -mt-2"
          >
            <Typography variation="body-sm" style={{ color: colors.ink }}>
              {SUPPORT_EMAIL}
            </Typography>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mb-6">
      <Typography variation="h5" className="mb-2" style={{ color: colors.ink }}>
        {title}
      </Typography>
      <Typography
        variation="body-sm"
        className="leading-6"
        style={{ color: colors.inkSoft }}
      >
        {children}
      </Typography>
    </View>
  );
}
