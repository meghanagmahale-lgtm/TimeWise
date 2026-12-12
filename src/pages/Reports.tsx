import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calendar, Download, FileText, Printer } from 'lucide-react';
import { reportService, type ReportsPayload } from '../services/reportService.ts';
import { timetableService } from '../services/timetableService.ts';
import { useTimeWise } from '../context/TimeWiseContext.tsx';

type ReportTab = 'overview' | 'weekly' | 'batch' | 'faculty' | 'rooms' | 'history';

export function Reports() {
  const { batches, settings, theme } = useTimeWise();
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [selectedBatchId, setSelectedBatchId] = useState(batches[0]?.id ?? '');

  useEffect(() => {
    setLoading(true);
    reportService
      .getReports()
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, []);

  const sessions = data?.timetable?.sessions ?? [];
  const classrooms = (data?.roomUtilization ?? []).filter((r) => r.type === 'Classroom');
  const labs = (data?.roomUtilization ?? []).filter((r) => r.type === 'Lab');

  const batchSessions = sessions.filter(
    (s) => !selectedBatchId || s.batchId === selectedBatchId
  );

  return (
    <div className="space-y-6">
      {/* Header & Export Toolbar */}
      <div className="no-print rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0A1628] dark:text-white">
            Reports & Institutional Exports
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live analytics computed from backend timetable schedules, workload metrics, and conflict logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            <Printer className="h-4 w-4" />
            Export PDF / Print
          </button>
          <a
            href={timetableService.getExportUrl('csv')}
            download
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl shadow-xs transition-all"
          >
            <Download className="h-4 w-4" />
            Download CSV
          </a>
          <a
            href={timetableService.getExportUrl('ics')}
            download
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] dark:text-sky-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 rounded-xl transition-colors"
          >
            <Calendar className="h-4 w-4" />
            Download ICS
          </a>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="no-print flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl w-fit">
        {[
          { id: 'overview', label: 'Analytics Overview' },
          { id: 'weekly', label: 'Weekly Timetable' },
          { id: 'batch', label: 'Batch Report' },
          { id: 'faculty', label: 'Faculty Workload' },
          { id: 'rooms', label: 'Classroom & Lab Utilization' },
          { id: 'history', label: 'Conflicts & Rescheduling' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as ReportTab)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              activeTab === t.id
                ? 'bg-white dark:bg-slate-800 text-[#0A1628] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-10 text-center text-sm text-slate-500">
          Loading backend analytics...
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs">
              <div className="text-xs text-slate-500 dark:text-slate-400">Scheduled Sessions</div>
              <div className="mt-1 text-2xl font-bold text-[#0A1628] dark:text-white tabular-nums">
                {data?.timetable?.scheduledSessionsCount ?? 0}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs">
              <div className="text-xs text-slate-500 dark:text-slate-400">Unscheduled Requirements</div>
              <div className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                {data?.unscheduledSessions.length ?? 0}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs">
              <div className="text-xs text-slate-500 dark:text-slate-400">Avg Classroom Utilization</div>
              <div className="mt-1 text-2xl font-bold text-[#1D4ED8] dark:text-sky-400 tabular-nums">
                {data?.timetable?.resourceUtilization.classroomPct ?? 0}%
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs">
              <div className="text-xs text-slate-500 dark:text-slate-400">Rescheduling Operations</div>
              <div className="mt-1 text-2xl font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                {data?.rescheduleHistory.length ?? 0}
              </div>
            </div>
          </div>

          {(activeTab === 'overview' || activeTab === 'faculty') && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs">
                <h3 className="text-base font-semibold text-[#0A1628] dark:text-white">
                  Faculty Workload Distribution (Hours)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Lecture hours vs. laboratory hours per faculty member
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data?.facultyWorkload ?? []}
                      margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={theme === 'dark' ? '#1E293B' : '#E2E8F0'}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: theme === 'dark' ? '1px solid #1E293B' : '1px solid #E2E8F0',
                          backgroundColor: theme === 'dark' ? '#0B1526' : '#FFFFFF',
                          color: theme === 'dark' ? '#F8FAFC' : '#0A1628',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="lectureHours" name="Lecture Hrs" stackId="a" fill="#1D4ED8" />
                      <Bar
                        dataKey="labHours"
                        name="Lab Hrs"
                        stackId="a"
                        fill="#0EA5E9"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs">
                <h3 className="text-base font-semibold text-[#0A1628] dark:text-white">
                  Classroom & Laboratory Utilization (%)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Weekly slot occupancy across {settings.workingDays.length} working days
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data?.roomUtilization ?? []}
                      margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={theme === 'dark' ? '#1E293B' : '#E2E8F0'}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        domain={[0, 100]}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: theme === 'dark' ? '1px solid #1E293B' : '1px solid #E2E8F0',
                          backgroundColor: theme === 'dark' ? '#0B1526' : '#FFFFFF',
                          color: theme === 'dark' ? '#F8FAFC' : '#0A1628',
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="utilizationPct"
                        name="Utilization %"
                        fill="#2563EB"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'rooms' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm text-[#0A1628] dark:text-white">
                  Classroom Utilization Report
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Classroom</th>
                      <th className="px-4 py-2.5 text-right">Capacity</th>
                      <th className="px-4 py-2.5 text-right">Used Slots</th>
                      <th className="px-4 py-2.5 text-right">Utilization</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {classrooms.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-medium text-[#0A1628] dark:text-white">
                          {r.name}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {r.capacity}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {r.usedHours}/{r.totalAvailableSlots}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#1D4ED8] dark:text-sky-400 tabular-nums">
                          {r.utilizationPct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm text-[#0A1628] dark:text-white">
                  Laboratory Utilization Report
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Laboratory</th>
                      <th className="px-4 py-2.5 text-right">Capacity</th>
                      <th className="px-4 py-2.5 text-right">Used Slots</th>
                      <th className="px-4 py-2.5 text-right">Utilization</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {labs.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5 font-medium text-[#0A1628] dark:text-white">
                          {r.name}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {r.capacity}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {r.usedHours}/{r.totalAvailableSlots}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                          {r.utilizationPct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
          )}

          {(activeTab === 'weekly' || activeTab === 'batch') && (
            <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#1D4ED8] dark:text-sky-400" />
                  <h3 className="text-sm font-semibold text-[#0A1628] dark:text-white">
                    {activeTab === 'batch'
                      ? 'Batch Timetable Report'
                      : 'Master Weekly Timetable Report'}
                  </h3>
                </div>
                {activeTab === 'batch' && (
                  <select
                    value={selectedBatchId}
                    onChange={(e) => setSelectedBatchId(e.target.value)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} (Sem {b.semester})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Day</th>
                      <th className="px-4 py-2.5">Time Slot(s)</th>
                      <th className="px-4 py-2.5">Subject</th>
                      <th className="px-4 py-2.5">Batch</th>
                      <th className="px-4 py-2.5">Faculty</th>
                      <th className="px-4 py-2.5">Room</th>
                      <th className="px-4 py-2.5">Type</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(activeTab === 'batch' ? batchSessions : sessions).map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-medium text-[#0A1628] dark:text-white">
                          {s.day}
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {s.slots.join(' & ')}
                        </td>
                        <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">
                          <span className="font-mono text-[#1D4ED8] dark:text-sky-400 font-semibold">
                            {s.subjectCode}
                          </span>{' '}
                          {s.subjectName}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                          {s.batchName}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                          {s.facultyName}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                          {s.roomName}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                          {s.sessionType}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'history' && (
            <div className="space-y-6">
              <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm text-[#0A1628] dark:text-white">
                  Rescheduling History
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Summary</th>
                      <th className="px-4 py-2.5">Before</th>
                      <th className="px-4 py-2.5">After</th>
                      <th className="px-4 py-2.5 text-right">Disruption</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(data?.rescheduleHistory ?? []).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                          No rescheduling changes confirmed yet.
                        </td>
                      </tr>
                    ) : (
                      data?.rescheduleHistory.map((h) => (
                        <tr key={h.id}>
                          <td className="px-4 py-2.5 font-medium text-[#0A1628] dark:text-white">
                            {h.summary}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                            {h.beforeSummary}
                          </td>
                          <td className="px-4 py-2.5 text-emerald-700 dark:text-emerald-400">
                            {h.afterSummary}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {h.disruptionScore}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>

              <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-semibold text-sm text-[#0A1628] dark:text-white">
                  Unscheduled Sessions
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5">Subject</th>
                      <th className="px-4 py-2.5">Batch</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Scheduled / Required</th>
                      <th className="px-4 py-2.5">Diagnostic Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(data?.unscheduledSessions ?? []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-emerald-700 dark:text-emerald-400 font-medium"
                        >
                          Zero unscheduled sessions — 100% curriculum hours fulfilled.
                        </td>
                      </tr>
                    ) : (
                      data?.unscheduledSessions.map((u, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2.5 font-medium text-[#0A1628] dark:text-white">
                            {u.subjectCode} {u.subjectName}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                            {u.batchName}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                            {u.sessionType}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {u.scheduledHours}h / {u.requiredHours}h
                          </td>
                          <td className="px-4 py-2.5 text-amber-800 dark:text-amber-300">
                            {u.reason}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
