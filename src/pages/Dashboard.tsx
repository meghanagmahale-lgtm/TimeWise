import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Building2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Cpu,
  DoorOpen,
  FlaskConical,
  Plus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTimeWise } from '../context/TimeWiseContext.tsx';

export function Dashboard() {
  const navigate = useNavigate();
  const {
    departments,
    batches,
    faculty,
    rooms,
    subjects,
    timetable,
    conflicts,
    activities,
    settings,
    theme,
    setIsChatDrawerOpen,
  } = useTimeWise();

  const classrooms = rooms.filter((r) => r.type === 'Classroom');
  const labs = rooms.filter((r) => r.type === 'Lab');
  const openConflictsCount =
    (timetable?.conflictCount ?? 0) + conflicts.filter((c) => c.status === 'open').length;

  const weeklyChartData = useMemo(() => {
    const sessions = timetable?.sessions ?? [];
    return settings.workingDays.map((day) => {
      const daySessions = sessions.filter((s) => s.day === day);
      const lectureHours = daySessions
        .filter((s) => s.sessionType === 'Lecture')
        .reduce((acc, s) => acc + s.duration, 0);
      const labHours = daySessions
        .filter((s) => s.sessionType === 'Lab')
        .reduce((acc, s) => acc + s.duration, 0);
      return {
        day: day.slice(0, 3),
        Lectures: lectureHours,
        Labs: labHours,
      };
    });
  }, [timetable, settings.workingDays]);

  const facultyWorkload = useMemo(() => {
    const sessions = timetable?.sessions ?? [];
    return faculty.map((f) => {
      const hours = sessions
        .filter((s) => s.facultyId === f.id)
        .reduce((acc, s) => acc + s.duration, 0);
      return { name: f.name, hours };
    });
  }, [faculty, timetable]);

  const metrics = [
    {
      label: 'Total Departments',
      value: departments.length,
      icon: Building2,
      accent: 'text-[#1D4ED8] dark:text-sky-400 bg-blue-50 dark:bg-blue-950/60',
    },
    {
      label: 'Total Student Batches',
      value: batches.length,
      icon: Users,
      accent: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60',
    },
    {
      label: 'Total Faculty',
      value: faculty.length,
      icon: Users,
      accent: 'text-[#1E3A8A] dark:text-blue-300 bg-indigo-50 dark:bg-indigo-950/60',
    },
    {
      label: 'Total Classrooms',
      value: classrooms.length,
      icon: DoorOpen,
      accent: 'text-[#1D4ED8] dark:text-sky-400 bg-blue-50 dark:bg-blue-950/60',
    },
    {
      label: 'Total Laboratories',
      value: labs.length,
      icon: FlaskConical,
      accent: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60',
    },
    {
      label: 'Total Subjects',
      value: subjects.length,
      icon: BookOpen,
      accent: 'text-[#1E3A8A] dark:text-blue-300 bg-indigo-50 dark:bg-indigo-950/60',
    },
    {
      label: 'Scheduled Sessions',
      value: timetable?.scheduledSessionsCount ?? 0,
      icon: CalendarDays,
      accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60',
    },
    {
      label: 'Scheduling Conflicts',
      value: openConflictsCount,
      icon: AlertTriangle,
      accent:
        openConflictsCount > 0
          ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/60'
          : 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60',
    },
  ];

  const availableRoomsCount = rooms.filter((r) => r.isAvailable).length;

  return (
    <div className="space-y-6">
      {/* Executive Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0A1628] via-[#122952] to-[#1D4ED8] p-6 sm:p-7 text-white shadow-lg shadow-blue-950/15 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" />
        <div className="relative">
          <div className="text-xs font-medium text-sky-200 mb-1.5">
            {settings.institutionName} · Academic Year {settings.academicYear}
            {timetable?.isDemo ? ' · DEMO DATA ACTIVE' : ''}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Welcome to TimeWise
          </h2>
          <p className="mt-1.5 text-sm text-blue-100/90 max-w-2xl">
            Your intelligent academic scheduling workspace. Plan Smarter. Schedule Better. Resolve Conflicts Faster.
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/generator')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0A1628] bg-white hover:bg-sky-50 rounded-xl shadow-sm transition-colors whitespace-nowrap"
          >
            <Cpu className="h-4 w-4 text-[#1D4ED8]" />
            Generate Timetable
          </button>
          <button
            type="button"
            onClick={() => navigate('/timetable-viewer')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl backdrop-blur-xs transition-colors whitespace-nowrap"
          >
            <CalendarDays className="h-4 w-4 text-sky-300" />
            View Timetable
          </button>
        </div>
      </section>

      {/* 8 Metric Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.label}
              className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs hover:shadow-md hover:border-blue-200 dark:hover:border-blue-900/60 transition-all flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{m.label}</div>
                <div className="mt-1 text-2xl font-bold text-[#0A1628] dark:text-white tabular-nums">
                  {m.value}
                </div>
              </div>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${m.accent}`}
              >
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Quick Actions */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3.5">
          <h3 className="text-sm font-semibold text-[#0A1628] dark:text-white">Quick Actions</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Direct workflow shortcuts
          </span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/institutional-data')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors"
          >
            <Plus className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-sky-400" />
            Add Institutional Data
          </button>
          <button
            type="button"
            onClick={() => navigate('/subjects')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Add Subject
          </button>
          <button
            type="button"
            onClick={() => navigate('/faculty-availability')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors"
          >
            <CalendarClock className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-sky-400" />
            Set Faculty Availability
          </button>
          <button
            type="button"
            onClick={() => navigate('/generator')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl shadow-xs transition-all"
          >
            <Cpu className="h-3.5 w-3.5" />
            Generate Timetable
          </button>
          <button
            type="button"
            onClick={() => navigate('/timetable-viewer')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors"
          >
            <CalendarDays className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-sky-400" />
            View Timetable
          </button>
          <button
            type="button"
            onClick={() => navigate('/conflicts')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            Resolve Conflicts
          </button>
          <button
            type="button"
            onClick={() => setIsChatDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] dark:text-sky-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 rounded-xl transition-colors"
          >
            <Bot className="h-3.5 w-3.5" />
            Ask TimeWise AI
          </button>
        </div>
      </section>

      {/* Main Analytics Grid: Section A + B */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* B. Weekly Schedule Overview Chart */}
        <section className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#0A1628] dark:text-white">
                Weekly Schedule Overview
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scheduled lecture vs. consecutive laboratory hours across working days
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#1D4ED8] inline-block" />
                Lectures
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0EA5E9] inline-block" />
                Labs
              </span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={theme === 'dark' ? '#1E293B' : '#E2E8F0'}
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 12, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: theme === 'dark' ? '#94A3B8' : '#64748B' }}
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
                <Bar dataKey="Lectures" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Labs" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* A. Scheduling Overview */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-[#0A1628] dark:text-white">
              Scheduling Overview
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Latest CSP backtracking solver run metrics
            </p>

            <dl className="mt-5 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Total Required Sessions</dt>
                <dd className="font-mono font-semibold text-[#0A1628] dark:text-white tabular-nums">
                  {timetable?.totalRequiredSessions ?? 0}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Successfully Scheduled</dt>
                <dd className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {timetable?.scheduledSessionsCount ?? 0}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Unscheduled Sessions</dt>
                <dd className="font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                  {timetable?.unscheduledCount ?? 0}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Hard Constraint Conflicts</dt>
                <dd
                  className={`font-mono font-semibold tabular-nums ${
                    (timetable?.conflictCount ?? 0) > 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {timetable?.conflictCount ?? 0}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Last Generation Status</dt>
                <dd className="font-medium">
                  {timetable?.validation.isConflictFree ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      Conflict-Free
                    </span>
                  ) : timetable ? (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="h-4 w-4" />
                      {timetable.status === 'partial' ? 'Partial' : 'Attention Needed'}
                    </span>
                  ) : (
                    <span className="text-slate-500">Not Run Yet</span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <button
            type="button"
            onClick={() => navigate('/generator')}
            className="mt-4 w-full py-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-sky-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-xl transition-colors"
          >
            Open Timetable Generator
          </button>
        </section>
      </div>

      {/* Section C: Resource Utilization + Section D: Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#0A1628] dark:text-white">
                Resource Utilization
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Room capacity occupancy & faculty weekly teaching distribution
              </p>
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              Available rooms:{' '}
              <strong className="text-[#0A1628] dark:text-white">
                {availableRoomsCount}/{rooms.length}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-2">
                <span>Classroom Utilization</span>
                <span className="font-mono font-semibold text-[#0A1628] dark:text-white tabular-nums">
                  {timetable?.resourceUtilization.classroomPct ?? 0}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#1D4ED8] to-[#3B82F6] rounded-full transition-all"
                  style={{ width: `${Math.min(100, timetable?.resourceUtilization.classroomPct ?? 0)}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-2">
                <span>Laboratory Utilization</span>
                <span className="font-mono font-semibold text-[#0A1628] dark:text-white tabular-nums">
                  {timetable?.resourceUtilization.labPct ?? 0}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#0284C7] to-[#38BDF8] rounded-full transition-all"
                  style={{ width: `${Math.min(100, timetable?.resourceUtilization.labPct ?? 0)}%` }}
                />
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
              Faculty Workload Distribution (Hours / Week)
            </h4>
            <div className="space-y-2.5">
              {facultyWorkload.map((fw) => (
                <div key={fw.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      {fw.name}
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {fw.hours} hrs
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#0A1628] via-[#1D4ED8] to-[#0EA5E9] rounded-full transition-all"
                      style={{ width: `${Math.min(100, (fw.hours / 24) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* D. Recent Activities */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#0A1628] dark:text-white">
                Recent Activities
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live institutional audit & scheduling log
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="text-xs font-medium text-[#1D4ED8] dark:text-sky-400 hover:underline"
            >
              View Reports
            </button>
          </div>

          <div className="flex-1 overflow-y-auto max-h-72 divide-y divide-slate-100 dark:divide-slate-800">
            {activities.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No recent activities recorded yet.
              </div>
            ) : (
              activities.slice(0, 8).map((act) => (
                <div key={act.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm text-slate-800 dark:text-slate-200 leading-snug">
                      {act.activity}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{act.user}</span>
                      <span aria-hidden="true">·</span>
                      <span>{act.resource}</span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                    {new Date(act.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
