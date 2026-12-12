import React from 'react';
import { Bot, ShieldCheck } from 'lucide-react';
import { ChatInterface } from '../components/chatbot/ChatInterface.tsx';
import { useTimeWise } from '../context/TimeWiseContext.tsx';

export function AIAssistant() {
  const { geminiConfigured } = useTimeWise();

  const capabilities = [
    {
      title: 'Timetable Queries',
      items: ['Show me the CSE-A timetable', 'What classes are scheduled on Monday?'],
    },
    {
      title: 'Faculty & Room Availability',
      items: [
        'Is Dr. Priya available on Monday?',
        'Which classrooms are free on Monday at 10 AM?',
      ],
    },
    {
      title: 'Conflicts & Reporting',
      items: ['Are there any scheduling conflicts?', 'Summarize faculty workload'],
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-8.5rem)] min-h-[560px]">
      <div className="lg:col-span-8 xl:col-span-9 h-full min-h-[480px]">
        <ChatInterface />
      </div>

      <aside className="lg:col-span-4 xl:col-span-3 space-y-4 overflow-y-auto">
        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0A1628] dark:text-white">
                Assistant Capabilities
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {geminiConfigured
                  ? 'Powered by live AI + backend ground truth'
                  : 'Demo Mode Query Engine'}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {capabilities.map((cap) => (
              <div key={cap.title} className="space-y-1">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {cap.title}
                </div>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                  {cap.items.map((ex) => (
                    <li
                      key={ex}
                      className="rounded-lg bg-slate-50 dark:bg-slate-900/70 px-2.5 py-1.5 border border-slate-100 dark:border-slate-800"
                    >
                      "{ex}"
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0A1628] dark:text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Scheduling Safety Guardrails
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            TimeWise AI never fabricates availability, rooms, or timetable entries, never bypasses hard constraints, and requires explicit confirmation before applying schedule edits.
          </p>
        </div>
      </aside>
    </div>
  );
}
