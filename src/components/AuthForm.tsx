"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  loginAction,
  signupAction,
  type AuthState,
} from "@/lib/auth/actions";
import { Alert, Button, Input, Label } from "@/components/ui";

const initial: AuthState = {};

const DEMO_EMAIL = "demo@nutritrack.local";
const DEMO_PASSWORD = "demo1234";

export function AuthForm({
  mode,
  showDemoHint = false,
}: {
  mode: "login" | "signup";
  /** Local JSON mode: offer one-tap demo credentials. */
  showDemoHint?: boolean;
}) {
  const action = mode === "login" ? loginAction : signupAction;
  const [state, formAction, pending] = useActionState(action, initial);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPasswordLogin, setShowPasswordLogin] = useState(false);

  return (
    <form action={formAction} className="space-y-4">
      {mode === "signup" ? (
        <div>
          <Label htmlFor="name">Your name</Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            placeholder="Alex"
          />
          <p className="mt-1 text-xs text-slate-500">Shown on your Today screen.</p>
        </div>
      ) : null}
      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </div>

      {mode === "signup" ? (
        <>
          <div>
            <Label htmlFor="phone">Phone number</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              placeholder="9876543210 or +91 98765 43210"
            />
            <p className="mt-1 text-xs text-slate-500">
              India mobile OK — country code optional. Clinic can reach you here.
            </p>
          </div>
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
                  className="accent-teal-700"
                />
                Female
              </label>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Used for your nutrition profile. You can change it later.
            </p>
          </fieldset>
          <p className="rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-2 text-xs leading-relaxed text-teal-950">
            No password needed. Your account is created as soon as you submit —
            you&apos;ll continue to setup next. Coming back later? Use{" "}
            <Link
              href="/login"
              className="font-semibold text-teal-900 underline-offset-2 hover:underline"
            >
              Log in
            </Link>{" "}
            and request an email login link.
          </p>
        </>
      ) : null}

      {state.error ? <Alert>{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}

      {mode === "signup" ? (
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Creating account…" : "Create account"}
        </Button>
      ) : (
        <>
          <p className="rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-2 text-xs leading-relaxed text-teal-950">
            Already signed up? We email a one-time login link (no password). New
            here?{" "}
            <Link
              href="/signup"
              className="font-semibold text-teal-900 underline-offset-2 hover:underline"
            >
              Create an account
            </Link>{" "}
            — instant, no email wait.
          </p>
          <Button
            type="submit"
            name="intent"
            value="magic"
            disabled={pending}
            className="w-full"
          >
            {pending ? "Please wait…" : "Email me a login link"}
          </Button>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-3">
            <button
              type="button"
              className="w-full text-left text-sm font-medium text-slate-800"
              onClick={() => setShowPasswordLogin((v) => !v)}
              aria-expanded={showPasswordLogin}
            >
              {showPasswordLogin ? "Hide" : "Show"} clinic staff / password login
            </button>
            {showPasswordLogin ? (
              <div className="mt-3 space-y-3">
                <p className="text-xs leading-relaxed text-slate-600">
                  Doctors and admins use the password set when the clinic
                  provisioned their Supabase Auth user. Returning patients use
                  the email login link above.
                </p>
                <div>
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Clinic password"
                  />
                </div>
                <Button
                  type="submit"
                  name="intent"
                  value="password"
                  variant="secondary"
                  disabled={pending}
                  className="w-full"
                >
                  {pending ? "Please wait…" : "Log in with password"}
                </Button>
              </div>
            ) : null}
          </div>
        </>
      )}

      {mode === "login" && showDemoHint ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/90 px-3 py-3">
          <p className="text-xs leading-relaxed text-slate-600">
            Trying the app without signing up? Use the local demo account
            (data stays on this machine until you connect Supabase).
          </p>
          <Button
            type="button"
            variant="secondary"
            className="mt-2 w-full !min-h-11 text-sm"
            onClick={() => {
              setEmail(DEMO_EMAIL);
              setPassword(DEMO_PASSWORD);
              setShowPasswordLogin(true);
            }}
          >
            Fill demo login
          </Button>
        </div>
      ) : null}

      {mode === "login" && !showDemoHint ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 text-xs leading-relaxed text-slate-600">
          Cloud auth is on — <span className="font-medium">demo@</span> /{" "}
          <span className="font-medium">coach@nutritrack.local</span> will not
          work here.{" "}
          <Link
            href="/signup"
            className="font-semibold text-teal-800 underline-offset-2 hover:underline"
          >
            Create an account
          </Link>
          , or set <span className="font-medium">DATA_MODE=local</span> in{" "}
          <span className="font-medium">.env.local</span> and restart for demos.
        </p>
      ) : null}

      <p className="text-center text-sm text-slate-600">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link
              href="/signup"
              className="font-semibold text-teal-800 underline-offset-2 hover:underline"
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-teal-800 underline-offset-2 hover:underline"
            >
              Log in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
