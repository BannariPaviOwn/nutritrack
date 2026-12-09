"use server";

import { isAdminEmail } from "@/lib/auth/admin-emails";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listBodyLogs } from "@/lib/data/body";
import { getProfile } from "@/lib/data/profiles";

export type OnboardingStatus = {
  complete: boolean;
  hasCompleteMeasures: boolean;
  hasHeight: boolean;
  hasGender: boolean;
  hasWeight: boolean;
  hasFoodLikes: boolean;
};

function isCompleteBodyLog(log: {
  waist_in: number;
  hip_in: number;
  thigh_in: number | null;
}): boolean {
  return (
    log.waist_in > 0 &&
    log.hip_in > 0 &&
    log.thigh_in != null &&
    log.thigh_in > 0
  );
}

/** Admins/doctors skip patient height/weight/food onboarding. */
const ADMIN_ONBOARDING_SKIP: OnboardingStatus = {
  complete: true,
  hasCompleteMeasures: true,
  hasHeight: true,
  hasGender: true,
  hasWeight: true,
  hasFoodLikes: true,
};

/**
 * First-time setup: gender, height, starting weight, and food preferences.
 * Body circumference measures remain optional (still offered on onboarding).
 * Doctors listed in ADMIN_EMAILS are treated as complete (no patient funnel).
 */
export async function getOnboardingStatus(): Promise<OnboardingStatus> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      complete: false,
      hasCompleteMeasures: false,
      hasHeight: false,
      hasGender: false,
      hasWeight: false,
      hasFoodLikes: false,
    };
  }

  if (isAdminEmail(user.email)) {
    return ADMIN_ONBOARDING_SKIP;
  }

  const [profile, logs] = await Promise.all([getProfile(), listBodyLogs(400)]);
  const hasCompleteMeasures = logs.some(isCompleteBodyLog);
  const hasHeight = profile?.height_cm != null && profile.height_cm > 0;
  const hasGender = profile?.gender === "male" || profile?.gender === "female";
  const hasWeight =
    profile?.starting_weight_kg != null && profile.starting_weight_kg > 0;
  const hasFoodLikes = Boolean(profile?.food_likes?.trim());

  return {
    complete: hasGender && hasHeight && hasWeight && hasFoodLikes,
    hasCompleteMeasures,
    hasHeight,
    hasGender,
    hasWeight,
    hasFoodLikes,
  };
}
