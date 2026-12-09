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
  hasPhone: boolean;
  hasHealthConcerns: boolean;
  hasSurgeryAnswer: boolean;
  /** Basics (gender/height/weight/food) are done — next is health intake. */
  basicsComplete: boolean;
  /** Health intake (phone if missing + concerns + surgery answer) done. */
  healthIntakeComplete: boolean;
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

/** Admins/doctors skip patient height/weight/food/health onboarding. */
const ADMIN_ONBOARDING_SKIP: OnboardingStatus = {
  complete: true,
  hasCompleteMeasures: true,
  hasHeight: true,
  hasGender: true,
  hasWeight: true,
  hasFoodLikes: true,
  hasPhone: true,
  hasHealthConcerns: true,
  hasSurgeryAnswer: true,
  basicsComplete: true,
  healthIntakeComplete: true,
};

/**
 * First-time setup: gender, height, starting weight, food preferences,
 * then phone (if missing), health concerns, and prior fracture/surgery.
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
      hasPhone: false,
      hasHealthConcerns: false,
      hasSurgeryAnswer: false,
      basicsComplete: false,
      healthIntakeComplete: false,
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
  const hasPhone = Boolean(profile?.phone?.trim());
  const hasHealthConcerns = (profile?.health_concerns?.length ?? 0) > 0;
  const hasSurgeryAnswer = typeof profile?.prior_fracture_or_surgery === "boolean";

  const basicsComplete = hasGender && hasHeight && hasWeight && hasFoodLikes;
  const healthIntakeComplete = hasPhone && hasHealthConcerns && hasSurgeryAnswer;

  return {
    complete: basicsComplete && healthIntakeComplete,
    hasCompleteMeasures,
    hasHeight,
    hasGender,
    hasWeight,
    hasFoodLikes,
    hasPhone,
    hasHealthConcerns,
    hasSurgeryAnswer,
    basicsComplete,
    healthIntakeComplete,
  };
}
