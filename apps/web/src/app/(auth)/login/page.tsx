import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Login" };

export default function LoginPage() {
  return (
    <div className="bg-white dark:bg-navy-800 rounded-2xl p-8 shadow-pos">
      <h1 className="text-navy-900 dark:text-white text-2xl font-bold mb-1">Welcome back</h1>
      <p className="text-gray-500 dark:text-navy-300 text-sm mb-6">Sign in to your NEXORA account</p>
      <LoginForm />
    </div>
  );
}
