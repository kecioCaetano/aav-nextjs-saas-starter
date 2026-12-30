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
import { AuthHeader } from "./AuthHeader";

const inputClassName =
  "appearance-none rounded-sm relative block w-full px-3 py-2 border border-gray-300 dark:border-input placeholder-gray-500 dark:placeholder:text-muted-foreground text-heading focus:outline-none focus:ring-brand-500 focus:border-brand-500 focus:z-10 sm:text-sm";

type AuthMode = "signin" | "signup";

type LoginFieldProps = { id: string; label: string } & ComponentProps<typeof Input>;

function LoginField({
  id,
  label,
  ...inputProps
}: LoginFieldProps) {
  return (
    <div>
      <Label
        htmlFor={id}
        className="block text-sm font-medium text-label"
      >
        {label}
      </Label>
      <div className="mt-1">
        <Input id={id} name={id} className={inputClassName} {...inputProps} />
      </div>
    </div>
  );
}

type SubmitButtonProps = { isPending: boolean; mode: AuthMode };

function SubmitButton({ isPending, mode }: SubmitButtonProps) {
  const t = useTranslations("Login");
  const label = mode === "signin" ? t("signIn") : t("signUp");
  return (
    <Button
      type="submit"
      className="w-full flex justify-center items-center py-2 px-4 border border-transparent rounded-sm shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500"
      disabled={isPending}
    >
      {isPending ? (
        <>
          <Loader2 className="animate-spin mr-2 h-4 w-4" />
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
    <div className="mt-6">
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-field-border" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="px-2 bg-gray-50 dark:bg-background text-hint">
            {mode === "signin" ? t("newUser") : t("existingUser")}
          </span>
        </div>
      </div>

      <div className="mt-6">
        <Link
          href={href}
          className="w-full flex justify-center py-2 px-4 border border-field-border rounded-sm shadow-sm text-sm font-medium text-label bg-white dark:bg-card hover:bg-gray-50 dark:hover:bg-accent focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500"
        >
          {mode === "signin" ? t("createAccount") : t("existingAccount")}
        </Link>
      </div>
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
        <div className="text-green-600 text-sm" role="status">{state.success}</div>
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
    <form className="space-y-6" action={formAction}>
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
    <main className="min-h-[100dvh] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50 dark:bg-background">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <AuthHeader />
        <h1 className="mt-6 text-center text-3xl font-extrabold text-heading">
          {mode === "signin" ? t("signInTitle") : t("signUpTitle")}
        </h1>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <LoginForm
          mode={mode}
          state={state}
          formAction={formAction}
          isPending={isPending}
          hidden={{ redirect, priceId, inviteId }}
        />
        <ModeSwitch mode={mode} params={{ redirect, priceId, inviteId }} />
      </div>
    </main>
  );
}
