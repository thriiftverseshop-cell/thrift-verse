import { useAuth } from "@/contexts/AuthContext";
import { getProfileCompletion, type ProfileCompletion } from "@/lib/profile-completion";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import { useCallback } from "react";

/**
 * The signed-in user's profile completion, plus the way to finish it (Edit
 * profile). `completion` is null for guests and until the profile has loaded,
 * so the ring never flashes on before we know.
 */
export function useProfileCompletion(): {
  completion: ProfileCompletion | null;
  openEditProfile: () => void;
} {
  const router = useRouter();
  const { isGuest } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);

  const openEditProfile = useCallback(() => router.push("/settings/edit-profile" as never), [router]);

  return {
    completion: isGuest || !profile ? null : getProfileCompletion(profile),
    openEditProfile,
  };
}
