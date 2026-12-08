import { SubscriptionLockGuard } from "@/components/auth/subscription-lock-guard";

export default function KitchenLayout({ children }: { children: React.ReactNode }) {
  return (
    <SubscriptionLockGuard>
      <div className="min-h-screen bg-navy-950 text-white flex flex-col">
        {children}
      </div>
    </SubscriptionLockGuard>
  );
}
