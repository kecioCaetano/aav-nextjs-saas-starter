"use client";

import { useUser } from "@/hooks/use-user";
import { SignUpLink } from "./SignUpLink";

export function UserLink() {
  const { data: user } = useUser();
  return user ? null : <SignUpLink />;
}
