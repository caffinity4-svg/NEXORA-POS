export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-gold-500 flex items-center justify-center">
              <span className="text-navy-900 font-bold text-lg">N</span>
            </div>
            <span className="text-white text-2xl font-bold tracking-tight">NEXORA POS</span>
          </div>
          <p className="text-navy-300 text-sm">One Platform. Every Business.</p>
        </div>
        {children}
      </div>
    </div>
  );
}
