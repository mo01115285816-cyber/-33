import React, { useState, useRef, useEffect, startTransition } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Sparkles, Send, RefreshCw, ChevronRight, HelpCircle, 
  BookOpen, ShieldCheck, Heart, AlertCircle, Bot
} from "lucide-react";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

type SakeenahAIScreenProps = {
  onBack: () => void;
};

// Elegant inline markdown parser that safely translates bullet lists, bold text, and links
const parseMarkdown = (text: string) => {
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    let cleanLine = line.trim();
    if (!cleanLine) return <div key={lineIdx} className="h-2" />;

    // Check for sub-headers
    if (cleanLine.startsWith("###")) {
      return (
        <h4 key={lineIdx} className="text-[15px] font-bold text-[#2b1a10] mt-3 mb-1">
          {cleanLine.replace("###", "").trim()}
        </h4>
      );
    }
    if (cleanLine.startsWith("##")) {
      return (
        <h3 key={lineIdx} className="text-[16px] font-bold text-[#2b1a10] mt-4 mb-1.5">
          {cleanLine.replace("##", "").trim()}
        </h3>
      );
    }

    // Check for lists
    const isBullet = cleanLine.startsWith("-") || cleanLine.startsWith("*");
    if (isBullet) {
      cleanLine = cleanLine.substring(1).trim();
    }

    const renderInlineElements = (str: string) => {
      const elements: React.ReactNode[] = [];
      let currentStr = str;
      let keyCounter = 0;

      while (currentStr.length > 0) {
        const boldIdx = currentStr.indexOf("**");
        const linkIdx = currentStr.indexOf("[");

        if (boldIdx === -1 && linkIdx === -1) {
          elements.push(<span key={keyCounter++}>{currentStr}</span>);
          break;
        }

        // Process bold first if it comes first
        if (boldIdx !== -1 && (linkIdx === -1 || boldIdx < linkIdx)) {
          if (boldIdx > 0) {
            elements.push(<span key={keyCounter++}>{currentStr.substring(0, boldIdx)}</span>);
          }
          const nextBoldIdx = currentStr.indexOf("**", boldIdx + 2);
          if (nextBoldIdx !== -1) {
            const boldText = currentStr.substring(boldIdx + 2, nextBoldIdx);
            elements.push(
              <strong key={keyCounter++} className="font-bold text-[#2b1a10]">
                {boldText}
              </strong>
            );
            currentStr = currentStr.substring(nextBoldIdx + 2);
          } else {
            elements.push(<span key={keyCounter++}>**</span>);
            currentStr = currentStr.substring(boldIdx + 2);
          }
        } 
        // Process link
        else if (linkIdx !== -1 && (boldIdx === -1 || linkIdx < boldIdx)) {
          if (linkIdx > 0) {
            elements.push(<span key={keyCounter++}>{currentStr.substring(0, linkIdx)}</span>);
          }
          const endTextIdx = currentStr.indexOf("]", linkIdx);
          const startUrlIdx = currentStr.indexOf("(", endTextIdx);
          const endUrlIdx = currentStr.indexOf(")", startUrlIdx);

          if (endTextIdx !== -1 && startUrlIdx === endTextIdx + 1 && endUrlIdx !== -1) {
            const linkText = currentStr.substring(linkIdx + 1, endTextIdx);
            const linkUrl = currentStr.substring(startUrlIdx + 1, endUrlIdx);
            elements.push(
              <a
                key={keyCounter++}
                href={linkUrl}
                target="_blank"
                rel="noreferrer"
                referrerPolicy="no-referrer"
                className="text-[#b88a4f] underline font-bold hover:text-[#deab65] transition-colors inline"
              >
                {linkText}
              </a>
            );
            currentStr = currentStr.substring(endUrlIdx + 1);
          } else {
            elements.push(<span key={keyCounter++}>[</span>);
            currentStr = currentStr.substring(linkIdx + 1);
          }
        }
      }

      return elements;
    };

    if (isBullet) {
      return (
        <div key={lineIdx} className="flex items-start gap-2 text-[14px] leading-relaxed text-[#2b1a10] my-1 pr-1">
          <span className="text-[#b88a4f] mt-1 shrink-0 select-none">•</span>
          <span className="flex-1 text-right">{renderInlineElements(cleanLine)}</span>
        </div>
      );
    }

    return (
      <p key={lineIdx} className="text-[14px] leading-relaxed text-[#2b1a10] mb-2 text-right">
        {renderInlineElements(cleanLine)}
      </p>
    );
  });
};

export const SakeenahAIScreen = React.memo(function SakeenahAIScreen({ onBack }: SakeenahAIScreenProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const presetQuestions = [
    "ما حكم قراءة سورة الكهف يوم الجمعة؟",
    "ما هي شروط صحة الصلاة؟",
    "أذكر حديث شريف في صحيح البخاري عن فضل الذكر",
    "كيف تكون صلاة قيام الليل بالتفصيل؟"
  ];

  // Auto scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = {
      id: Math.random().toString(),
      role: "user",
      content: trimmed,
      timestamp: new Date()
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsLoading(true);

    try {
      const history = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content
      }));

      const res = await fetch("/api/sakeenah-ai/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ messages: history })
      });

      if (!res.ok) {
        throw new Error("Failed to call Sakeenah AI");
      }

      const data = await res.json();
      
      const aiMsg: Message = {
        id: Math.random().toString(),
        role: "assistant",
        content: data.text || "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.",
        timestamp: new Date()
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      console.error("Sakeenah AI error:", error);
      const errorMsg: Message = {
        id: Math.random().toString(),
        role: "assistant",
        content: "عذراً، لم أتمكن من الاتصال بالخادم الشرعي حالياً. يرجى التأكد من اتصالك بالإنترنت والمحاولة مجدداً.",
        timestamp: new Date()
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
  };

  return (
    <div dir="rtl" className="mx-auto w-full max-w-[390px] px-5 pt-24 pb-28 font-sans bg-[#ece7de] min-h-screen relative flex flex-col overflow-hidden">
      
      {/* Background soft ambient shapes */}
      <div className="absolute top-[-20%] right-[-10%] w-[300px] h-[300px] bg-[#b88a4f]/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[250px] h-[250px] bg-[#deab65]/5 rounded-full blur-[100px] pointer-events-none" />

      {/* ── FLOATING TOP HEADER ── */}
      <div className="fixed top-6 left-5 right-5 flex items-center justify-between z-45 pointer-events-none">
        {/* Right Element (in RTL): Title Capsule */}
        <div className="cut-crystal-capsule px-5 h-10 rounded-full shadow-md flex items-center justify-center pointer-events-auto">
          <Sparkles size={16} className="text-[#b88a4f] ml-1.5 animate-pulse" fill="currentColor" />
          <span className="text-[14.5px] font-bold text-[#2b1a10] whitespace-nowrap pt-0.5">سكينة AI</span>
        </div>

        {/* Left Elements: Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {messages.length > 0 && (
            <button
              onClick={clearChat}
              className="w-10 h-10 cut-crystal-capsule rounded-full flex items-center justify-center shadow-md text-[#7f6a55] hover:text-red-600 transition-colors cursor-pointer"
              aria-label="مسح المحادثة"
              title="مسح المحادثة"
            >
              <RefreshCw size={15} />
            </button>
          )}

          <button
            onClick={() => setShowInfo(!showInfo)}
            className="w-10 h-10 cut-crystal-capsule rounded-full flex items-center justify-center shadow-md text-[#7f6a55] hover:text-[#b88a4f] transition-colors cursor-pointer"
            aria-label="معلومات القواعد الشرعية"
          >
            <HelpCircle size={18} />
          </button>

          <button
            onClick={onBack}
            className="w-10 h-10 cut-crystal-capsule rounded-full flex items-center justify-center shadow-md text-[#2b1a10] active:scale-95 transition-transform cursor-pointer"
            aria-label="رجوع"
          >
            <ChevronRight size={20} className="mr-0.5" />
          </button>
        </div>
      </div>

      {/* ── MAIN CHAT AREA / EMPTY STATE ── */}
      <div className="flex-1 flex flex-col justify-between relative z-10">
        
        {/* Info Banner Popup */}
        <AnimatePresence>
          {showInfo && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-4 p-4 cut-crystal-panel rounded-2xl shadow-md text-[#2b1a10] relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-12 h-12 bg-[#b88a4f]/5 rounded-full -mr-4 -mt-4 pointer-events-none" />
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={20} className="text-[#b88a4f] shrink-0 mt-0.5" />
                <div className="text-right">
                  <h4 className="text-[14px] font-bold leading-tight">القواعد الشرعية الحاكمة للذكاء الاصطناعي</h4>
                  <p className="text-[11.5px] text-[#7f6a55] font-bold mt-1 leading-relaxed">
                    يتم التحقق من الإجابات بشكل صارم وحصري من كتاب الله، وصحيح الإمام البخاري وصحيح الإمام مسلم. لا يدخل في الإجابات أي قياس عقلي مجرد أو تخمينات لتفادي الفتاوى المجهولة. في حال عدم وجود نص قاطع سيجيبك النموذج بـ "أنا مش عارف وأسف" فوراً.
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {messages.length === 0 ? (
          /* Empty State */
          <div className="flex-1 flex flex-col justify-center items-center py-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4, type: "spring" }}
              className="text-center flex flex-col items-center space-y-4 max-w-[320px]"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-[24px] bg-gradient-to-br from-[#deab65] to-[#b88a4f] text-white shadow-[0_8px_24px_rgba(184,138,79,0.3)]">
                <Bot size={34} strokeWidth={1.5} />
              </div>

              <div>
                <h3 className="text-[20px] font-bold text-[#2b1a10]">ملاذك الآمن للأسئلة الشرعية</h3>
                <p className="text-[12.5px] text-[#7f6a55] font-bold mt-1.5 leading-relaxed">
                  تحدث بحرية تامة وبخصوصية مطلقة دون حرج. سأجيبك بدقة ومسؤولية من القرآن الكريم وصحيح البخاري ومسلم فقط.
                </p>
              </div>

              {/* Security Label */}
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/25 px-3 py-1 text-[11px] font-bold text-emerald-700">
                <ShieldCheck size={14} className="text-emerald-600" />
                <span>خصوصية تامة وسرية مشفرة بنسبة ١٠٠٪</span>
              </div>

              {/* Quick Preset Cards */}
              <div className="w-full pt-4 space-y-2">
                <p className="text-[11px] font-bold text-[#7f6a55] tracking-wider text-right pr-1">أسئلة مقترحة شائعة:</p>
                {presetQuestions.map((q, idx) => (
                  <motion.button
                    key={idx}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSendMessage(q)}
                    className="w-full text-right p-3 cut-crystal-panel hover:scale-[1.015] rounded-2xl text-[12.5px] font-bold text-[#2b1a10] transition-all flex items-center justify-between gap-2 group cursor-pointer"
                  >
                    <span>{q}</span>
                    <Sparkles size={13} className="text-[#b88a4f] opacity-40 group-hover:opacity-100 transition-opacity shrink-0" />
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </div>
        ) : (
          /* Active Chat Thread */
          <div className="flex-1 overflow-y-auto max-h-[60vh] px-1 space-y-3.5 mb-4 scrollbar-thin hide-scrollbar">
            {messages.map((m) => {
              const isUser = m.role === "user";
              return (
                <div
                  key={m.id}
                  className={`flex ${isUser ? "justify-start" : "justify-end"} w-full`}
                >
                  <div
                    className={`p-3.5 rounded-[22px] shadow-md max-w-[85%] text-right ${
                      isUser
                        ? "bg-gradient-to-br from-[#2b1a10] to-[#3a2517] text-[#fff9f1] rounded-br-sm"
                        : "cut-crystal-panel text-[#2b1a10] rounded-bl-sm"
                    }`}
                  >
                    {!isUser && (
                      <div className="flex items-center gap-1.5 mb-1.5 border-b border-[#e6dccf]/30 pb-1.5">
                        <Bot size={14} className="text-[#b88a4f]" />
                        <span className="text-[10.5px] font-bold text-[#b88a4f]">سكينة AI</span>
                      </div>
                    )}
                    
                    <div className="whitespace-pre-wrap">
                      {isUser ? (
                        <p className="text-[14px] leading-relaxed font-bold">{m.content}</p>
                      ) : (
                        parseMarkdown(m.content)
                      )}
                    </div>
                    
                    <div className="mt-1.5 text-[9px] opacity-50 font-bold">
                      {m.timestamp.toLocaleTimeString("ar-EG", {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </div>
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex justify-end w-full">
                <div className="p-3.5 cut-crystal-panel rounded-[22px] rounded-bl-sm max-w-[85%] shadow-md">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Bot size={14} className="text-[#b88a4f] animate-spin" />
                    <span className="text-[10.5px] font-bold text-[#b88a4f]">يتحقق سكينة من الوحي والأحاديث...</span>
                  </div>
                  <div className="flex items-center gap-1 py-1 px-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#b88a4f] animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#b88a4f] animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#b88a4f] animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}

        {/* ── BOTTOM INPUT FIELD BAR ── */}
        <div className="bg-transparent pt-2 pb-1 sticky bottom-0 z-20">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage(inputValue);
            }}
            className="flex items-center gap-2 cut-crystal-input rounded-full p-1.5 shadow-md"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="اسأل عن أي أمر فقهي أو شرعي..."
              disabled={isLoading}
              className="flex-1 text-right bg-transparent border-none outline-none px-4 text-[13.5px] font-bold text-[#2b1a10] placeholder-[#7f6a55]/60 disabled:opacity-50"
            />
            
            <motion.button
              whileTap={{ scale: 0.94 }}
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                inputValue.trim() && !isLoading
                  ? "bg-[#b88a4f] text-white"
                  : "bg-[#e8dfd4] text-[#7f6a55]/50"
              }`}
              aria-label="إرسال السؤال"
            >
              <Send size={15} className="rotate-180" />
            </motion.button>
          </form>
          <div className="text-center mt-2 flex items-center justify-center gap-1 text-[10px] text-[#7f6a55]/80 font-bold">
            <AlertCircle size={10} className="text-[#b88a4f]" />
            <span>الإجابات تقتصر بدقة على القرآن الكريم والبخاري ومسلم.</span>
          </div>
        </div>

      </div>
    </div>
  );
});

export default SakeenahAIScreen;
