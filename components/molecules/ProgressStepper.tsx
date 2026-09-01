import React from 'react';
import { View } from 'react-native';
import { Typography } from '@/components/ui/Typography';
import { colors, fonts } from "@/constants/tokens";

export interface StepperStep {
  id: number;
  label: string;
}

interface ProgressStepperProps {
  steps: StepperStep[];
  currentStep: number;
}

export const ProgressStepper: React.FC<ProgressStepperProps> = ({ steps, currentStep }) => {
  return (
    <View className="flex-row items-start justify-between py-6">
      {steps.map((step, index) => {
        const isActive = currentStep === step.id;
        const isCompleted = currentStep > step.id;
        const isLast = index === steps.length - 1;

        const circleColor = isCompleted
          ? 'bg-ink-soft'
          : isActive
          ? 'bg-brand-amber'
          : 'bg-line-strong';

        const textColor = isActive
          ? 'text-brand-amber'
          : isCompleted
          ? 'text-ink-soft'
          : 'text-line-strong';

        return (
          <View key={step.id} className="flex-1 flex-row items-start">
            <View className="items-center flex-1">
              {/* Circle */}
              <View
                className={`w-9 h-9 rounded-full justify-center items-center mb-2 ${circleColor} ${
                  isActive ? 'border-2 border-brand-amber' : ''
                }`}>
                <Typography
                  variation="label"
                  style={{ color: isActive || isCompleted ? colors.white : colors.ink, fontSize: 14 }}>
                  {isCompleted ? '✓' : step.id}
                </Typography>
              </View>

              {/* Label */}
              <Typography
                variation="caption"
                className="text-center"
                style={{
                  color: isActive
                    ? colors.caramel
                    : isCompleted
                      ? colors.inkSoft
                      : colors.inkFaint,
                  fontFamily: isActive ? fonts.semibold : fonts.regular,
                }}>
                {step.label}
              </Typography>
            </View>

            {/* Connector Line */}
            {!isLast && (
              <View
                className={`h-0.5 flex-[0.5] mt-[17px] -mx-2 ${
                  isCompleted ? 'bg-ink-soft' : 'bg-line-strong'
                }`}
              />
            )}
          </View>
        );
      })}
    </View>
  );
};
