import {
  SettingsCard,
  SettingsDivider,
  SettingsSectionHeader,
} from "@/components/settings";
import { ChartBarFillIcon, MailIcon } from "@/components/icons";
import { PrivacyRow } from "./PrivacyRow";
import React from "react";
import { ActivityIndicator, Switch, View } from "react-native";
import { colors } from "@/constants/tokens";

interface PreferencesSectionProps {
  loaded: boolean;
  marketingEnabled: boolean;
  analyticsEnabled: boolean;
  onMarketingToggle: (val: boolean) => void;
  onAnalyticsToggle: (val: boolean) => void;
}

export function PreferencesSection({
  loaded,
  marketingEnabled,
  analyticsEnabled,
  onMarketingToggle,
  onAnalyticsToggle,
}: PreferencesSectionProps) {
  return (
    <View className="gap-2">
      <SettingsSectionHeader title="Preferences" />
      <SettingsCard>
        {loaded ? (
          <>
            <PrivacyRow
              icon={<MailIcon width={18} height={18} color={colors.ink} />}
              title="Marketing Emails"
              subtitle="Deals, product drops & seller tips"
              right={
                <Switch
                  value={marketingEnabled}
                  onValueChange={onMarketingToggle}
                  trackColor={{ false: colors.line, true: colors.ink }}
                  thumbColor={colors.white}
                  ios_backgroundColor={colors.line}
                />
              }
            />
            <SettingsDivider />
            <PrivacyRow
              icon={<ChartBarFillIcon width={18} height={18} color={colors.ink} />}
              title="Usage Analytics"
              subtitle="Anonymous data that improves the app"
              right={
                <Switch
                  value={analyticsEnabled}
                  onValueChange={onAnalyticsToggle}
                  trackColor={{ false: colors.line, true: colors.ink }}
                  thumbColor={colors.white}
                  ios_backgroundColor={colors.line}
                />
              }
            />
          </>
        ) : (
          <View className="py-8 items-center">
            <ActivityIndicator color={colors.ink} />
          </View>
        )}
      </SettingsCard>
    </View>
  );
}
