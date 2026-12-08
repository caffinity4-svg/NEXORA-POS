"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Sparkles, Send, X, ArrowRight, Minimize2 } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";
import { askNexoraAi, getLiveAppSnapshot, type AiLinkAction } from "@/lib/ai-brain";

interface MiniMessage {
  role: "user" | "ai";
  text: string;
  links?: AiLinkAction[];
}

export function AiCopilotWidget() {
  const pathname = usePathname();
  const { language } = useAuthStore();
  const isBn = language === "bn";

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<MiniMessage[]>([
    {
      role: "ai",
      text: isBn
        ? "আসসালামু আলাইকুম! আমি NEXORA AI। পুরো সফটওয়্যার সম্পর্কে যেকোনো প্রশ্ন করুন — কোথায় কী আছে, আজকে কী সেল হচ্ছে, বা কী বাজার লাগবে!"
        : "Hello! I am NEXORA AI. Ask me anything about the entire software — where features live, live sales, low stock/bazar needed, or step-by-step help!",
      links: [
        { label: "Full AI Advisor", labelBn: "পূর্ণাঙ্গ এআই পেজ", href: "/ai" },
      ],
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  // Hide floating widget on the dedicated /ai page
  if (pathname === "/ai") return null;

  const sendQuery = (text: string) => {
    const q = text.trim();
    if (!q) return;
    setInput("");

    const snap = getLiveAppSnapshot();
    const reply = askNexoraAi(q, isBn);

    const answerText = reply
      ? isBn
        ? reply.textBn
        : reply.text
      : isBn
      ? `📊 **${snap.businessName} লাইভ সারসংক্ষেপ**:\n• মোট সেলস: ৳${snap.totalSales.toFixed(0)} (${snap.totalOrders} অর্ডার)\n• ওপেন বিল: ${snap.openBillsCount}টি\n• লো স্টক: ${snap.lowStockItems.length}টি | পেন্ডিং বাজার: ${snap.pendingRequisitions.length}টি\n\n💡 আরও বিস্তারিত জানতে জিজ্ঞেস করুন: "কোথায় কী আছে?", "ক্যাশ ড্রয়ার সেটআপ", "কী কী বাজার লাগবে?", বা "আজকে কত সেল?"`
      : `📊 **${snap.businessName} Live Pulse**:\n• Total Sales: ৳${snap.totalSales.toFixed(0)} (${snap.totalOrders} orders)\n• Open Bills: ${snap.openBillsCount}\n• Low Stock: ${snap.lowStockItems.length} | Pending Bazar: ${snap.pendingRequisitions.length}\n\n💡 Try asking: "Where is everything?", "How to setup cash drawer?", "What bazar is needed?", or "Today's sales?"`;

    setMessages((prev) => [
      ...prev,
      { role: "user", text: q },
      {
        role: "ai",
        text: answerText.replace(/\*\*/g, ""),
        links: reply?.links || [{ label: "Open Full AI Advisor", labelBn: "পূর্ণাঙ্গ এআই খুলুন", href: "/ai" }],
      },
    ]);
  };

  const quickChips = isBn
    ? ["কোথায় কী আছে?", "আজকে কত সেল?", "কী কী বাজার লাগবে?", "ড্রয়ার সেটআপ"]
    : ["Where is everything?", "Today's sales?", "What bazar needed?", "Cash drawer setup"];

  return (
    <div className="fixed bottom-5 right-5 z-40 print:hidden">
      {open ? (
        <div className="w-[340px] sm:w-[380px] h-[480px] rounded-2xl bg-navy-900 border border-purple-500/40 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 flex items-center justify-between text-white">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5" />
              <div>
                <p className="text-xs font-extrabold leading-tight">NEXORA AI Assistant</p>
                <p className="text-[10px] text-purple-100">
                  {isBn ? "লাইভ ডাটা ও সফটওয়্যার গাইড" : "Live Data & Software Guide"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                href="/ai"
                className="text-[10px] font-bold px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 transition-all"
              >
                {isBn ? "বড় পেজ" : "Expand"}
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/20"
                title="Minimize"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/20"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-navy-950/80 text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={cn(
                  "p-2.5 rounded-xl whitespace-pre-line leading-relaxed max-w-[90%]",
                  m.role === "user"
                    ? "ml-auto bg-gold-500 text-navy-950 font-semibold"
                    : "mr-auto bg-navy-800 text-slate-200 border border-navy-700"
                )}
              >
                <p>{m.text}</p>
                {m.links && m.links.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-navy-700">
                    {m.links.map((lk) => (
                      <Link
                        key={lk.href + lk.label}
                        href={lk.href}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-purple-500/20 hover:bg-purple-500 text-purple-300 hover:text-white text-[10px] font-bold transition-all"
                      >
                        <span>{isBn && lk.labelBn ? lk.labelBn : lk.label}</span>
                        <ArrowRight className="w-2.5 h-2.5" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {/* Quick Chips */}
          <div className="px-3 py-1.5 bg-navy-900 border-t border-navy-800 flex gap-1.5 overflow-x-auto">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendQuery(chip)}
                className="px-2.5 py-1 rounded-full bg-navy-800 hover:bg-purple-500/20 border border-navy-700 text-[10px] text-slate-300 hover:text-purple-300 whitespace-nowrap transition-all"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="p-2.5 bg-navy-900 border-t border-navy-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isBn ? "যেকোনো প্রশ্ন লিখুন..." : "Ask anything about POS..."}
              className="flex-1 px-3 py-2 rounded-xl bg-navy-950 border border-navy-700 text-white text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-2xl shadow-purple-500/30 border border-purple-400/40 transition-all hover:scale-105"
        >
          <Sparkles className="w-4 h-4 text-gold-400" />
          <span>{isBn ? "AI সাহায্য নিন" : "Ask NEXORA AI"}</span>
        </button>
      )}
    </div>
  );
}
