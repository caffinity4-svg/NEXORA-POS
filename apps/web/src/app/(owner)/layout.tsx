import { OwnerSidebar } from "@/components/layout/owner-sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { SubscriptionLockGuard } from "@/components/auth/subscription-lock-guard";
import { ModuleAccessGuard } from "@/components/auth/module-access-guard";
import { AiCopilotWidget } from "@/components/ai/ai-copilot-widget";

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <SubscriptionLockGuard>
      <div className="flex h-screen bg-gray-50 dark:bg-navy-950">
        <OwnerSidebar />
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <TopBar />
          <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-6">
            <ModuleAccessGuard>{children}</ModuleAccessGuard>
          </main>
        </div>
        <AiCopilotWidget />
      </div>
    </SubscriptionLockGuard>
  );
}
