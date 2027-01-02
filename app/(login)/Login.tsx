"use client";

import { useActionState } from "react";
import type { ComponentProps } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EMAIL_MAX_LENGTH } from "@/lib/auth/constants";
import type { ActionState } from "@/lib/auth/middleware";
import { PASSWORD_MAX_INPUT_LENGTH } from "@/lib/auth/password-policy";
import { signIn, signUp } from "./actions";
import { AuthFrame } from "./AuthFrame";

type AuthMode = "signin" | "signup";

type LoginFieldProps = { id: string; label: string } & ComponentProps<typeof Input>;

function LoginField({
  id,
  label,
  ...inputProps
}: LoginFieldProps) {
  return (
    <div>
      <Label htmlFor={id} className="mb-2">
        {label}
      </Label>
      <Input id={id} name={id} {...inputProps} />
    </div>
  );
}

type SubmitButtonProps = { isPending: boolean; mode: AuthMode };

function SubmitButton({ isPending, mode }: SubmitButtonProps) {
  const t = useTranslations("Login");
  const label = mode === "signin" ? t("signIn") : t("signUp");
  return (
    <Button type="submit" size="lg" className="w-full" disabled={isPending}>
      {isPending ? (
        <>
          <Loader2 className="animate-spin" />
          {t("loading")}
        </>
      ) : (
        label
      )}
    </Button>
  );
}

type ModeSwitchProps = {
  mode: AuthMode;
  params: Record<string, string | null>;
};

function ModeSwitch({
  mode,
  params,
}: ModeSwitchProps) {
  const t = useTranslations("Login");
  const query = new URLSearchParams(
    Object.entries(params).filter((entry): entry is [string, string] => !!entry[1]),
  ).toString();
  const path = mode === "signin" ? "/sign-up" : "/sign-in";
  const href = query ? `${path}?${query}` : path;

  return (
    <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
      <p className="text-sm text-body-copy">
        {mode === "signin" ? t("newUser") : t("existingUser")}
      </p>
      <Button asChild variant="outline" className="h-auto min-h-10 shrink py-2 text-center whitespace-normal">
        <Link href={href}>
          {mode === "signin" ? t("createAccount") : t("existingAccount")}
        </Link>
      </Button>
    </div>
  );
}

type FormMessagesProps = { state: ActionState };

function FormMessages({ state }: FormMessagesProps) {
  return (
    <>
      {!!state?.error && (
        <div className="text-danger text-sm">{state.error}</div>
      )}
      {!!state?.success && (
        <div className="text-success text-sm" role="status">{state.success}</div>
      )}
    </>
  );
}

type LoginFormProps = {
  mode: AuthMode;
  state: ActionState;
  formAction: (formData: FormData) => void;
  isPending: boolean;
  hidden: { redirect: string | null; priceId: string | null; inviteId: string | null };
};

function LoginForm({
  mode,
  state,
  formAction,
  isPending,
  hidden,
}: LoginFormProps) {
  const t = useTranslations("Login");
  return (
    <form className="space-y-5" action={formAction}>
      <input type="hidden" name="redirect" value={hidden.redirect || ""} />
      <input type="hidden" name="priceId" value={hidden.priceId || ""} />
      <input type="hidden" name="inviteId" value={hidden.inviteId || ""} />
      <LoginField
        id="email"
        label={t("email")}
        type="email"
        autoComplete="email"
        defaultValue={state.email}
        required
        maxLength={EMAIL_MAX_LENGTH}
        placeholder={t("emailPlaceholder")}
      />

      {mode === "signin" && (
        <LoginField
          id="password"
          label={t("password")}
          type="password"
          autoComplete="current-password"
          required
          minLength={8}
          maxLength={PASSWORD_MAX_INPUT_LENGTH}
          placeholder={t("passwordPlaceholder")}
        />
      )}

      <FormMessages state={state} />

      <SubmitButton isPending={isPending} mode={mode} />
    </form>
  );
}

type LoginProps = { mode?: AuthMode };

export function Login({ mode = "signin" }: LoginProps) {
  const t = useTranslations("Login");
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");
  const priceId = searchParams.get("priceId");
  const inviteId = searchParams.get("inviteId");
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    mode === "signin" ? signIn : signUp,
    { error: "" },
  );

  return (
    <AuthFrame title={mode === "signin" ? t("signInTitle") : t("signUpTitle")}>
      <LoginForm
        mode={mode}
        state={state}
        formAction={formAction}
        isPending={isPending}
        hidden={{ redirect, priceId, inviteId }}
      />
      <ModeSwitch mode={mode} params={{ redirect, priceId, inviteId }} />
    </AuthFrame>
  );
}
