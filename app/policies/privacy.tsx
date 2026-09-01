import {
  CalendarIcon,
  CheckmarkSealFillIcon,
  GearIcon,
  HelpIcon,
  LinkIcon,
  LockIcon,
  MailIcon,
  PencilIcon,
  UserIcon,
} from "@/components/icons";
import { AuthScreenLayout } from "@/components/layouts/AuthScreenLayout";
import { Typography } from "@/components/ui/Typography/Typography";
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
};

export default function PrivacyScreen() {
  return (
    <AuthScreenLayout
      showHeader
      headerTitle="Privacy Policy"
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
              At Thriftverse, your privacy is our priority. This policy outlines
              how we collect, use, and protect your personal information within
              our sustainable fashion marketplace.
            </Typography>
          </View>

          <Typography variation="caption" className="mb-8 text-slate-400">
            LAST UPDATED: JULY 2026
          </Typography>

          {/* 1. Introduction */}
          <SectionWithIcon title="1. Introduction" icon="info.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Welcome to Thriftverse. We respect your privacy and are committed
              to protecting your personal data. This privacy policy explains how
              we collect, use, and safeguard your information when you use our
              platform to buy, sell, and manage a thrift store.
            </Typography>
          </SectionWithIcon>

          {/* 2. Information We Collect */}
          <SectionWithIcon title="2. Information We Collect" icon="info.circle">
            <View className="mb-4">
              <Typography
                variation="body-sm"
                className="font-semibold text-slate-800 mb-2"
              >
                Information You Provide
              </Typography>
              <Typography
                variation="body-sm"
                className="leading-6 text-slate-600"
              >
                • Account information (name, email, password){"\n"}• Store
                information (username, bio, profile photo or logo){"\n"}• Contact
                details (phone number and delivery/shipping address){"\n"}•
                Product listings (photos, descriptions, prices){"\n"}• Verification
                documents, if you apply to get verified (a government-issued ID,
                and a PAN number and document for store owners){"\n"}• A public
                social media link submitted for verification{"\n"}• Payment
                details processed through our gateways (e.g. eSewa, FonePay){"\n"}
                • Communication and content (messages, support requests, reviews,
                and product comments)
              </Typography>
            </View>

            <View>
              <Typography
                variation="body-sm"
                className="font-semibold text-slate-800 mb-2"
              >
                Information We Collect Automatically
              </Typography>
              <Typography
                variation="body-sm"
                className="leading-6 text-slate-600"
              >
                • Usage data (screens visited, features used){"\n"}• Device
                information (device type, app version, IP address){"\n"}•
                Push-notification tokens (to deliver order and account
                notifications){"\n"}• Analytics data via our analytics provider
                (e.g. PostHog){"\n"}• ThriftCoin balance and transaction history
                {"\n"}• Referral and program participation data
              </Typography>
            </View>
          </SectionWithIcon>

          {/* 3. How We Use Your Information */}
          <SectionWithIcon title="3. How We Use Your Information" icon="gear">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              • Provide and maintain your storefront and orders{"\n"}• Process
              payments and, where used, Cash on Delivery{"\n"}• Operate the
              ThriftCoin program, rewards, and offer codes{"\n"}• Verify seller
              identity and review verification requests{"\n"}• Coordinate
              shipping and delivery with courier partners{"\n"}• Send order
              updates, transactional messages, and push notifications{"\n"}•
              Prevent fraud and ensure platform security{"\n"}• Improve our
              platform and provide customer support
            </Typography>
          </SectionWithIcon>

          {/* 4. Information Sharing */}
          <SectionWithIcon title="4. Information Sharing" icon="square.on.square">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              We do not sell your personal information. We may share your data
              with:{"\n\n"}• Payment processors (e.g. eSewa, FonePay) to process
              transactions{"\n"}• Courier partners (e.g. Nepal Can Move) to
              deliver your orders{"\n"}• Service providers for cloud hosting,
              analytics, and email{"\n"}• Authorities when required by law or to
              protect our rights{"\n\n"}Please note that your store profile,
              product listings, and reviews are publicly visible.
            </Typography>
          </SectionWithIcon>

          {/* 5. Verification & Sensitive Documents */}
          <SectionWithIcon
            title="5. Verification &amp; Sensitive Documents"
            icon="checkmark.shield"
          >
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              If you request store or closet verification, the government-issued
              ID, PAN details, and documents you submit are used solely to
              confirm your identity and eligibility. Access is restricted to
              authorized reviewers, documents are stored securely, and they are
              never shown publicly or sold. You can decline verification; it is
              optional.
            </Typography>
          </SectionWithIcon>

          {/* 6. Notifications & Communications */}
          <SectionWithIcon
            title="6. Notifications &amp; Communications"
            icon="envelope"
          >
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              We use your device&apos;s push-notification token to send order
              updates, delivery status, and account alerts. You can turn off push
              notifications in your device settings, and you may opt out of
              marketing messages while still receiving essential transactional
              messages.
            </Typography>
          </SectionWithIcon>

          {/* 7. Data Security */}
          <SectionWithIcon title="7. Data Security" icon="lock.shield">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              We implement industry-standard security measures to protect your
              data, including:{"\n\n"}• Encryption of data in transit and at rest
              {"\n"}• Regular security reviews and updates{"\n"}• Access controls
              and authentication{"\n"}• Secure payment processing through
              certified gateways
            </Typography>
          </SectionWithIcon>

          {/* 8. Your Rights */}
          <SectionWithIcon title="8. Your Rights" icon="checkmark.shield">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              You have the right to:{"\n\n"}• Access your personal data{"\n"}•
              Correct inaccurate information{"\n"}• Request deletion of your data
              {"\n"}• Export your data{"\n"}• Opt out of marketing communications
              {"\n"}• Object to certain data processing
            </Typography>
          </SectionWithIcon>

          {/* 9. Data Retention */}
          <SectionWithIcon title="9. Data Retention" icon="calendar">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              We retain your information as long as your account is active or as
              needed to provide services. After account deletion, we may retain
              certain information — such as order and transaction records — for
              legal compliance, dispute resolution, and fraud prevention.
            </Typography>
          </SectionWithIcon>

          {/* 10. Children's Privacy */}
          <SectionWithIcon title="10. Children's Privacy" icon="person.circle">
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              Thriftverse is not intended for users under 18 years of age. We do
              not knowingly collect information from children. If we discover we
              have collected data from a child, we will delete it immediately.
            </Typography>
          </SectionWithIcon>

          {/* 11. Changes to This Policy */}
          <SectionWithIcon
            title="11. Changes to This Policy"
            icon="pencil.circle"
          >
            <Typography variation="body-sm" className="leading-6 text-slate-600">
              We may update this privacy policy from time to time. We will notify
              you of significant changes via email or in-app notification. Your
              continued use of Thriftverse after changes constitutes acceptance.
            </Typography>
          </SectionWithIcon>

          {/* 12. Contact Us */}
          <SectionWithIcon title="12. Contact Us" icon="envelope">
            <Typography
              variation="body-sm"
              className="leading-6 text-slate-600 mb-3"
            >
              If you have questions about this privacy policy or your data,
              please contact us at:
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
