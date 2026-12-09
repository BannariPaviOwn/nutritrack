"use client";

import { useActionState, useState } from "react";
import {
  updateProfileAction,
  type ProfileActionState,
} from "@/lib/data/profiles";
import type { Profile, WeightUnit } from "@/lib/types";
import { HeightFields } from "@/components/HeightFields";
import { UnitToggle } from "@/components/UnitToggle";
import { Alert, Button, Input, Label, Textarea } from "@/components/ui";
import { normalizeWeightUnit, toDisplayWeight } from "@/lib/units";

const initial: ProfileActionState = {};

const WEIGHT_OPTIONS = [
  { value: "kg" as const, label: "Kg" },
  { value: "lb" as const, label: "Lb" },
];

/** Gender, height, weight, and food preferences for first-time setup. */
export function OnboardingBasicsForm({
  profile,
  requireGender,
  requireHeight,
  requireWeight,
  requireFoodLikes,
}: {
  profile: Profile;
  requireGender: boolean;
  requireHeight: boolean;
  requireWeight: boolean;
  requireFoodLikes: boolean;
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initial);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(
    normalizeWeightUnit(profile.weight_unit),
  );

  const startDisplay =
    profile.starting_weight_kg != null
      ? toDisplayWeight(profile.starting_weight_kg, weightUnit)
      : "";

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="name" value={profile.name} />
      <input type="hidden" name="next" value="/onboarding" />
      <input type="hidden" name="require_food_likes" value={requireFoodLikes ? "1" : "0"} />
      <input
        type="hidden"
        name="require_starting_weight"
        value={requireWeight ? "1" : "0"}
      />
      {profile.target_weight_kg != null ? (
        <input
          type="hidden"
          name="target_weight_kg"
          value={profile.target_weight_kg}
        />
      ) : null}
      {profile.daily_calorie_goal != null ? (
        <input
          type="hidden"
          name="daily_calorie_goal"
          value={profile.daily_calorie_goal}
        />
      ) : null}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-800">1 · About you</h3>
        {requireGender || !profile.gender ? (
          <fieldset>
            <legend className="mb-1.5 block text-sm font-medium text-slate-700">
              Gender
            </legend>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-900">
                <input
                  type="radio"
                  name="gender"
                  value="male"
                  required
                  defaultChecked={profile.gender === "male"}
                  className="accent-teal-700"
                />
                Male
              </label>
              <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-900">
                <input
                  type="radio"
                  name="gender"
                  value="female"
                  required
                  defaultChecked={profile.gender === "female"}
                  className="accent-teal-700"
                />
                Female
              </label>
            </div>
          </fieldset>
        ) : (
          <input type="hidden" name="gender" value={profile.gender} />
        )}
      </section>

      <section className="space-y-3 border-t border-slate-100 pt-4">
        <h3 className="text-sm font-semibold text-slate-800">
          2 · Height &amp; weight
        </h3>
        <p className="text-xs text-slate-500">
          Used for BMI. Pick the units you use day to day.
        </p>

        {requireHeight || profile.height_cm == null ? (
          <HeightFields
            heightCm={profile.height_cm}
            heightUnit={profile.height_unit ?? "cm"}
            required
          />
        ) : (
          <>
            <input type="hidden" name="height_cm" value={profile.height_cm} />
            <input
              type="hidden"
              name="height_unit"
              value={profile.height_unit ?? "cm"}
            />
          </>
        )}

        <UnitToggle
          name="weight_unit"
          legend="Weight unit"
          value={weightUnit}
          options={WEIGHT_OPTIONS}
          onChange={setWeightUnit}
        />

        <div>
          <Label htmlFor="starting_weight_value">
            Current weight ({weightUnit})
            {requireWeight ? "" : " (optional)"}
          </Label>
          <Input
            key={`start-${weightUnit}`}
            id="starting_weight_value"
            name="starting_weight_value"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="1"
            max={weightUnit === "lb" ? 1100 : 500}
            required={requireWeight}
            defaultValue={startDisplay}
            placeholder={weightUnit === "lb" ? "154" : "70"}
          />
        </div>
      </section>

      <section className="space-y-3 border-t border-slate-100 pt-4">
        <h3 className="text-sm font-semibold text-slate-800">
          3 · Food preferences
        </h3>
        <p className="text-xs text-slate-500">
          A short list is enough — favorites help personalize later tips.
        </p>

        <div>
          <Label htmlFor="food_likes">
            Foods you like / prefer
            {requireFoodLikes ? "" : " (optional)"}
          </Label>
          <Textarea
            id="food_likes"
            name="food_likes"
            rows={3}
            required={requireFoodLikes}
            defaultValue={profile.food_likes ?? ""}
            placeholder="e.g. oats, dal, leafy greens, yogurt, eggs"
          />
        </div>

        <div>
          <Label htmlFor="food_dislikes">Foods you avoid (optional)</Label>
          <Textarea
            id="food_dislikes"
            name="food_dislikes"
            rows={2}
            defaultValue={profile.food_dislikes ?? ""}
            placeholder="e.g. fried snacks, sugary drinks"
          />
        </div>
      </section>

      {state.error ? <Alert>{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Save and continue"}
      </Button>
    </form>
  );
}
