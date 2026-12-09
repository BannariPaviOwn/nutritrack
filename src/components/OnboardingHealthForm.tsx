"use client";

import { useActionState, useState } from "react";
import {
  updateHealthIntakeAction,
  type ProfileActionState,
} from "@/lib/data/profiles";
import { HEALTH_CONCERN_OPTIONS } from "@/lib/health-concerns";
import type { Profile } from "@/lib/types";
import { Alert, Button, Input, Label, Textarea } from "@/components/ui";

const initial: ProfileActionState = {};

/** Health concerns, prior surgery/fracture, and comments for patient intake. */
export function OnboardingHealthForm({
  profile,
  requirePhone,
  next = "/onboarding",
  submitLabel = "Save and continue",
  showPhoneField,
}: {
  profile: Profile;
  requirePhone: boolean;
  next?: string;
  submitLabel?: string;
  /** Override phone field visibility (default: show when required or missing). */
  showPhoneField?: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateHealthIntakeAction,
    initial,
  );
  const [hadSurgery, setHadSurgery] = useState<boolean | null>(
    profile.prior_fracture_or_surgery,
  );
  const selected = new Set(profile.health_concerns ?? []);
  const includePhone =
    showPhoneField ?? (requirePhone || !profile.phone);

  return (
    <form action={formAction} className="space-y-5">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <input
        type="hidden"
        name="require_phone"
        value={requirePhone ? "1" : "0"}
      />

      {includePhone ? (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-800">
            Phone number
          </h3>
          <div>
            <Label htmlFor="intake_phone">Mobile / WhatsApp</Label>
            <Input
              id="intake_phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required={requirePhone}
              defaultValue={profile.phone ?? ""}
              placeholder="9876543210 or +91 98765 43210"
            />
            <p className="mt-1 text-xs text-slate-500">
              Country code optional. Used so the clinic can reach you.
            </p>
          </div>
        </section>
      ) : profile.phone ? (
        <input type="hidden" name="phone" value={profile.phone} />
      ) : null}

      <section className="space-y-3 border-t border-slate-100 pt-4">
        <h3 className="text-sm font-semibold text-slate-800">
          What is the problem here?
        </h3>
        <p className="text-xs text-slate-500">
          Tick all that apply — helps tailor naturopathy guidance.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {HEALTH_CONCERN_OPTIONS.map((option) => (
            <label
              key={option.key}
              className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-900"
            >
              <input
                type="checkbox"
                name="health_concerns"
                value={option.key}
                defaultChecked={selected.has(option.key)}
                className="size-4 accent-teal-700"
              />
              {option.label}
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-3 border-t border-slate-100 pt-4">
        <h3 className="text-sm font-semibold text-slate-800">
          Any fracture or operations before?
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-900">
            <input
              type="radio"
              name="prior_fracture_or_surgery"
              value="yes"
              required
              defaultChecked={profile.prior_fracture_or_surgery === true}
              className="accent-teal-700"
              onChange={() => setHadSurgery(true)}
            />
            Yes
          </label>
          <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-900">
            <input
              type="radio"
              name="prior_fracture_or_surgery"
              value="no"
              required
              defaultChecked={profile.prior_fracture_or_surgery === false}
              className="accent-teal-700"
              onChange={() => setHadSurgery(false)}
            />
            No
          </label>
        </div>

        {hadSurgery ? (
          <div>
            <Label htmlFor="prior_surgery_notes">
              Briefly describe (year / what was done)
            </Label>
            <Textarea
              id="prior_surgery_notes"
              name="prior_surgery_notes"
              rows={3}
              required
              defaultValue={profile.prior_surgery_notes ?? ""}
              placeholder="e.g. Fractured wrist 2019; appendectomy 2015"
            />
          </div>
        ) : null}
      </section>

      <section className="space-y-3 border-t border-slate-100 pt-4">
        <h3 className="text-sm font-semibold text-slate-800">
          Anything else to add?
        </h3>
        <div>
          <Label htmlFor="intake_comments">Comments (optional)</Label>
          <Textarea
            id="intake_comments"
            name="intake_comments"
            rows={3}
            defaultValue={profile.intake_comments ?? ""}
            placeholder="Medications, allergies, other notes for the clinic"
          />
        </div>
      </section>

      {state.error ? <Alert>{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
