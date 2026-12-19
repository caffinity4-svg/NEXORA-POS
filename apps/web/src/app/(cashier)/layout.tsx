import { TopBar } from "@/components/layout/top-bar";
import { SubscriptionLockGuard } from "@/components/auth/subscription-lock-guard";

export default function CashierLayout({ children }: { children: React.ReactNode }) {
  return (
    <SubscriptionLockGuard>
      <div className="flex flex-col min-h-screen lg:h-screen bg-gray-50 dark:bg-navy-950 lg:overflow-hidden">
        <TopBar />
        <main className="flex-1 min-w-0 flex flex-col lg:overflow-hidden">{children}</main>
      </div>
    </SubscriptionLockGuard>
  );
}
