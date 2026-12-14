import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signUpAction } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Create account · Ledgerly" };

export default function SignUpPage() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Create your account</CardTitle>
        <CardDescription>Free budgeting for students. No bank login needed.</CardDescription>
      </CardHeader>
      <CardContent>
        <AuthForm mode="sign-up" action={signUpAction} />
      </CardContent>
    </Card>
  );
}
