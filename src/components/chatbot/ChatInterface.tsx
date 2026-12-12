import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import { chatbotService } from '../../services/chatbotService.ts';
import { useTimeWise } from '../../context/TimeWiseContext.tsx';
import type { ChatMessage } from '../../types/index.ts';

interface ChatInterfaceProps {
  compact?: boolean;
  onNavigate?: () => void;
}

const SUGGESTED_PROMPTS = [
  'Show me the CSE-A timetable',
  'Is Dr. Priya available on Monday?',
  'Which classrooms are free on Monday at 10 AM?',
  'Are there any scheduling conflicts?',
  'Summarize faculty workload',
  'Show classroom utilization',
];

export function ChatInterface({ compact = false, onNavigate }: ChatInterfaceProps) {
  const { geminiConfigured, addToast } = useTimeWise();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatbotService
      .getHistory()
      .then((hist) => setMessages(hist))
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setErrorMsg(null);
    setInput('');

    const optimisticUser: ChatMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      const reply = await chatbotService.sendMessage(trimmed);
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach TimeWise AI Assistant.';
      setErrorMsg(msg);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await chatbotService.clearHistory();
      setMessages([]);
      setErrorMsg(null);
      addToast({ type: 'info', title: 'Chat Cleared', message: 'Conversation history cleared.' });
    } catch {
      setMessages([]);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleLinkClick = (path: string) => {
    navigate(path);
    onNavigate?.();
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#0B1526] rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/50">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0A1628] via-[#1D4ED8] to-[#0EA5E9] text-white shadow-xs">
            <Bot className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              TimeWise AI Assistant
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {geminiConfigured
                ? 'Grounded Academic Scheduling Assistant'
                : 'DEMO MODE · Grounded Query Engine'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClear}
          disabled={messages.length === 0}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear chat
        </button>
      </div>

      {/* Demo mode disclosure */}
      {!geminiConfigured && (
        <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-300">
          <strong>DEMO MODE:</strong> Live AI model key is not configured. Responses use predefined grounded queries over your live institutional data.
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F4F7FB]/70 dark:bg-[#070E1A]/60">
        {messages.length === 0 ? (
          <div className="py-6 text-center max-w-lg mx-auto space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-sky-400 border border-blue-100 dark:border-blue-900/60">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Ask TimeWise about schedules, rooms, faculty, or conflicts
              </h4>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                All answers are strictly verified against your backend timetable, availability matrix, and constraint validation engine.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {SUGGESTED_PROMPTS.slice(0, compact ? 4 : 6).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuery(prompt)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-sky-500 hover:text-[#1D4ED8] dark:hover:text-sky-400 rounded-xl transition-colors text-left"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-sky-400 border border-blue-200/70 dark:border-blue-900/60 mt-0.5">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-[#0A1628] to-[#1D4ED8] text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100 shadow-xs'
                }`}
              >
                {msg.isDemoMode && msg.role === 'assistant' && (
                  <div className="mb-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    DEMO MODE RESPONSE
                  </div>
                )}

                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

                {msg.structuredCard && msg.structuredCard.rows.length > 0 && (
                  <div className="mt-3 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50/40 dark:bg-slate-950/40">
                    <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center justify-between">
                      <span>{msg.structuredCard.title}</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {msg.structuredCard.rows.length} rows
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                          <tr>
                            {Object.keys(msg.structuredCard.rows[0]).map((col) => (
                              <th key={col} className="px-3 py-1.5 font-medium whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                          {msg.structuredCard.rows.map((row, idx) => (
                            <tr key={idx}>
                              {Object.values(row).map((val, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="px-3 py-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums"
                                >
                                  {String(val)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {msg.role === 'assistant' && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {msg.links?.map((lk) => (
                        <button
                          key={lk.path + lk.label}
                          type="button"
                          onClick={() => handleLinkClick(lk.path)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] dark:text-sky-400 hover:underline"
                        >
                          {lk.label}
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                      title="Copy response"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {msg.suggestedFollowUps.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendQuery(q)}
                        className="px-2.5 py-1 text-[11px] font-medium text-[#1D4ED8] dark:text-sky-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors text-left"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 mt-0.5">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-sky-400 border border-blue-200/70 dark:border-blue-900/60">
              <Bot className="h-4 w-4" />
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400">
              Checking schedules and hard constraints...
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuery(input);
        }}
        className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1526] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about CSE-A timetable, Dr. Priya's availability, free labs, or conflicts..."
          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-all whitespace-nowrap shrink-0"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
