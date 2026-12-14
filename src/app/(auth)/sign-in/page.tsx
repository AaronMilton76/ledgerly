import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signInAction } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Sign in · Ledgerly" };

export default function SignInPage() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Track your spending and stay on budget.</CardDescription>
      </CardHeader>
      <CardContent>
        <AuthForm mode="sign-in" action={signInAction} />
      </CardContent>
    </Card>
  );
}
