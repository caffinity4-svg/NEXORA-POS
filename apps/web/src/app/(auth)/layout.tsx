import { BrandLogo } from "@/components/brand-logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <BrandLogo size={44} />
            <span className="text-white text-2xl font-bold tracking-tight">NEXORA POS</span>
          </div>
          <p className="text-navy-300 text-sm">One Platform. Every Business.</p>
        </div>
        {children}
      </div>
    </div>
  );
}
