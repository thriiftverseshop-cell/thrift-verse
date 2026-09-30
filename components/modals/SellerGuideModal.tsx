import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import Typography from "@/components/ui/Typography";
import React from "react";
import { Linking, TouchableOpacity, View } from "react-native";
import { ArrowUpRightIcon } from "@/components/icons";
import { alpha, colors } from "@/constants/tokens";

const STEPS = [
  {
    num: "1",
    title: "Order Arrives",
    desc: "Check buyer details and prepare the item.",
    color: colors.warning,
    bg: colors.warningFill,
  },
  {
    num: "2",
    title: "Send to NCM",
    desc: "Create an NCM delivery order and drop your parcel at a branch.",
    color: colors.info,
    bg: colors.infoFill,
  },
  {
    num: "3",
    title: "NCM Delivers",
    desc: "NCM handles delivery to the buyer's address. Track status here.",
    color: colors.refund,
    bg: colors.refundFill,
  },
  {
    num: "4",
    title: "Earnings Confirmed",
    desc: "Once delivered, your earnings are confirmed for withdrawal.",
    color: colors.success,
    bg: colors.successFill,
  },
];

interface SellerGuideModalProps {
  visible: boolean;
  onClose: () => void;
}

export function SellerGuideModal({ visible, onClose }: SellerGuideModalProps) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Order Handling Guide"
      subtitle="How to fulfill a Thriftverse order"
      footer={<Button label="Got it" variant="primary" onPress={onClose} noShadow />}
    >
      <View className="gap-4">
        {STEPS.map((step) => (
          <View key={step.num} className="flex-row items-start gap-3.5">
            <View
              className="w-8 h-8 rounded-full items-center justify-center"
              style={{ backgroundColor: step.bg }}
            >
              <Typography variation="label" style={{ color: step.color }}>
                {step.num}
              </Typography>
            </View>
            <View className="flex-1">
              <Typography variation="label" className="text-brand-espresso">
                {step.title}
              </Typography>
              <Typography
                variation="body-sm"
                className="text-brand-espresso/60 mt-0.5"
              >
                {step.desc}
              </Typography>
            </View>
          </View>
        ))}
      </View>

      <TouchableOpacity
        onPress={() =>
          Linking.openURL(
            "https://www.thriftverse.shop/blogs/how-to-handle-orders",
          )
        }
        className="flex-row items-center justify-center gap-1.5 mt-6"
        activeOpacity={0.7}
      >
        <Typography variation="body-sm" className="text-brand-espresso/50">
          Read full guide
        </Typography>
        <ArrowUpRightIcon width={12} height={12} color={alpha(colors.ink, 0.4)} />
      </TouchableOpacity>
    </BottomSheet>
  );
}
