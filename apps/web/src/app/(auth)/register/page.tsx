import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Register Business" };

export default function RegisterPage() {
  return (
    <div className="bg-white dark:bg-navy-800 rounded-2xl p-8 shadow-pos">
      <h1 className="text-navy-900 dark:text-white text-2xl font-bold mb-1">
        Start your free trial
      </h1>
      <p className="text-gray-500 dark:text-navy-300 text-sm mb-6">
        Set up your business on NEXORA POS in seconds
      </p>
      <RegisterForm />
    </div>
  );
}
