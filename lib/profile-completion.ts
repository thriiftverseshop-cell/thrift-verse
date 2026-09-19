/**
 * How complete a profile is — the ring on the Home and Profile avatars and the
 * "Complete your profile" card. No React, no network.
 *
 * Every step is a field on the Edit profile screen, so "complete your profile"
 * always lands somewhere the user can finish it. Optional extras (closet photo,
 * store name, Instagram) don't count.
 */

import { profileFields, type ProfileFields } from "@/lib/profile-form";

export interface ProfileStep {
  key: string;
  /** Lower-case noun for "Add your …" copy. */
  label: string;
  done: boolean;
}

export interface ProfileCompletion {
  steps: ProfileStep[];
  doneCount: number;
  total: number;
  /** 0–1. */
  progress: number;
  /** Whole number, 0–100. */
  percent: number;
  isComplete: boolean;
  missing: ProfileStep[];
}

const filled = (value: string | null) => !!value && value.trim().length > 0;

// Most useful first — the order the card lists what's missing.
const STEPS: { key: string; label: string; isDone: (fields: ProfileFields) => boolean }[] = [
  { key: "photo", label: "photo", isDone: (f) => filled(f.imageUri) },
  { key: "bio", label: "bio", isDone: (f) => filled(f.bio) },
  { key: "phone", label: "phone number", isDone: (f) => filled(f.phoneNumber) },
  { key: "district", label: "district", isDone: (f) => filled(f.district) },
  { key: "address", label: "address", isDone: (f) => filled(f.address) },
  { key: "name", label: "name", isDone: (f) => filled(f.name) },
  { key: "username", label: "username", isDone: (f) => filled(f.username) },
];

export function getProfileCompletion(profile: unknown): ProfileCompletion {
  const fields = profileFields(profile);
  const steps = STEPS.map(({ key, label, isDone }) => ({ key, label, done: isDone(fields) }));
  const doneCount = steps.filter((step) => step.done).length;
  const progress = doneCount / steps.length;

  return {
    steps,
    doneCount,
    total: steps.length,
    progress,
    // Floor, so an unfinished profile never rounds up to 100%.
    percent: Math.floor(progress * 100),
    isComplete: doneCount === steps.length,
    missing: steps.filter((step) => !step.done),
  };
}

/** "Add your photo, bio and phone number." — at most three names, then "+ N more". */
export function missingStepsLine(missing: ProfileStep[]): string {
  if (missing.length === 0) return "Your profile is complete.";
  const labels = missing.map((step) => step.label);
  if (labels.length === 1) return `Add your ${labels[0]}.`;
  if (labels.length <= 3) return `Add your ${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}.`;
  return `Add your ${labels.slice(0, 3).join(", ")} and ${labels.length - 3} more.`;
}
