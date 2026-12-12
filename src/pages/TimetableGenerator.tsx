import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Cpu,
  Loader2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useTimeWise } from '../context/TimeWiseContext.tsx';
import { timetableService } from '../services/timetableService.ts';
import type { OptimizationPreferences } from '../types/index.ts';

export function TimetableGenerator() {
  const navigate = useNavigate();
  const {
    departments,
    batches,
    faculty,
    rooms,
    subjects,
    timetable,
    settings,
    setTimetable,
    refreshSnapshot,
    pushNotification,
    addToast,
  } = useTimeWise();

  const [selectedDeptId, setSelectedDeptId] = useState(departments[0]?.id ?? '');
  const [selectedSem, setSelectedSem] = useState<number>(batches[0]?.semester ?? 5);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>(() =>
    batches.map((b) => b.id)
  );
  const [optimization, setOptimization] = useState<OptimizationPreferences>(settings.optimization);
  const [generating, setGenerating] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const deptBatches = useMemo(
    () =>
      batches.filter(
        (b) => b.departmentId === selectedDeptId && b.semester === selectedSem
      ),
    [batches, selectedDeptId, selectedSem]
  );

  const activeBatchIds = useMemo(() => {
    const validIds = new Set(deptBatches.map((b) => b.id));
    const filtered = selectedBatchIds.filter((id) => validIds.has(id));
    return filtered.length > 0 ? filtered : deptBatches.map((b) => b.id);
  }, [deptBatches, selectedBatchIds]);

  const configSummary = useMemo(() => {
    const batchSet = new Set(activeBatchIds);
    const matchedSubjects = subjects.filter(
      (s) =>
        s.departmentId === selectedDeptId &&
        s.semester === selectedSem &&
        batchSet.has(s.batchId)
    );
    const lectureHours = matchedSubjects.reduce((a, s) => a + s.weeklyLectureHours, 0);
    const labHours = matchedSubjects.reduce((a, s) => a + s.weeklyLabHours, 0);
    const deptFaculty = faculty.filter((f) => f.departmentId === selectedDeptId);
    const availClassrooms = rooms.filter((r) => r.isAvailable && r.type === 'Classroom');
    const availLabs = rooms.filter((r) => r.isAvailable && r.type === 'Lab');

    return {
      batchesCount: activeBatchIds.length,
      subjectsCount: matchedSubjects.length,
      facultyCount: deptFaculty.length,
      classroomsCount: availClassrooms.length,
      labsCount: availLabs.length,
      lectureHours,
      labHours,
    };
  }, [activeBatchIds, subjects, selectedDeptId, selectedSem, faculty, rooms]);

  const handleGenerate = async () => {
    setErrorBanner(null);

    if (!selectedDeptId || activeBatchIds.length === 0) {
      setErrorBanner('Please ensure at least one department and student batch exist for this semester.');
      return;
    }
    if (configSummary.subjectsCount === 0) {
      setErrorBanner('No subjects are registered for the selected batches and semester.');
      return;
    }
    if (configSummary.classroomsCount === 0 && configSummary.lectureHours > 0) {
      setErrorBanner('No available classrooms found to schedule lecture sessions.');
      return;
    }
    if (configSummary.labsCount === 0 && configSummary.labHours > 0) {
      setErrorBanner('No available laboratories found to schedule continuous lab sessions.');
      return;
    }

    setGenerating(true);
    try {
      const result = await timetableService.generate({
        departmentId: selectedDeptId,
        semester: selectedSem,
        batchIds: activeBatchIds,
        optimization,
      });
      setTimetable(result);
      await refreshSnapshot();

      pushNotification({
        title: result.validation.isConflictFree
          ? 'Timetable Generated Successfully'
          : 'Timetable Generated with Warnings',
        message: `${result.scheduledSessionsCount}/${result.totalRequiredSessions} sessions scheduled in ${result.generationTimeMs}ms.`,
        type: result.validation.isConflictFree ? 'success' : 'warning',
        link: '/timetable-viewer',
      });

      addToast({
        type: result.validation.isConflictFree ? 'success' : 'warning',
        title: result.validation.isConflictFree
          ? 'Optimal Conflict-Free Timetable Generated'
          : 'Timetable Generated with Unscheduled/Conflicting Items',
        message: `Scheduled ${result.scheduledSessionsCount} of ${result.totalRequiredSessions} required sessions.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Backend solver failed to generate timetable.';
      setErrorBanner(msg);
      addToast({ type: 'error', title: 'Generation Error', message: msg });
    } finally {
      setGenerating(false);
    }
  };

  const validation = timetable?.validation;

  const hardConstraintChecks = validation
    ? [
        {
          label: 'Faculty Conflicts (No Simultaneous Teaching)',
          count: validation.facultyConflicts.length,
          issues: validation.facultyConflicts,
        },
        {
          label: 'Batch Conflicts (No Overlapping Classes)',
          count: validation.batchConflicts.length,
          issues: validation.batchConflicts,
        },
        {
          label: 'Classroom & Lab Double-Booking',
          count: validation.roomConflicts.length,
          issues: validation.roomConflicts,
        },
        {
          label: 'Room Capacity ≥ Batch Strength',
          count: validation.capacityViolations.length,
          issues: validation.capacityViolations,
        },
        {
          label: 'Faculty Availability Compliance',
          count: validation.availabilityViolations.length,
          issues: validation.availabilityViolations,
        },
        {
          label: 'Lab Room Type & Consecutive Slots',
          count: validation.labAllocationViolations.length,
          issues: validation.labAllocationViolations,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Scope & Primary Trigger */}
      <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0A1628] dark:text-white">
              Automated Constraint-Based Timetable Generator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Executes the backend Constraint Satisfaction Problem (CSP) backtracking solver with hard constraint verification.
            </p>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] disabled:opacity-60 rounded-xl shadow-md shadow-blue-900/15 transition-all whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Solving Constraints...
              </>
            ) : (
              <>
                <Cpu className="h-4 w-4" />
                Generate Optimal Timetable
              </>
            )}
          </button>
        </div>

        {/* Scope Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Department
            </label>
            <select
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} · {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Semester
            </label>
            <select
              value={selectedSem}
              onChange={(e) => setSelectedSem(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Target Student Batches
            </label>
            <div className="flex flex-wrap gap-2">
              {deptBatches.length === 0 ? (
                <span className="text-xs text-slate-400 py-2">
                  No batches for selected semester
                </span>
              ) : (
                deptBatches.map((b) => {
                  const checked = activeBatchIds.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() =>
                        setSelectedBatchIds((prev) =>
                          prev.includes(b.id)
                            ? prev.filter((id) => id !== b.id)
                            : [...prev, b.id]
                        )
                      }
                      className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                        checked
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-[#1D4ED8] dark:text-sky-300'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {b.name} ({b.strength})
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {errorBanner && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorBanner}</span>
          </div>
        )}
      </div>

      {/* Configuration Summary + Smart Optimization Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs">
          <h3 className="text-base font-semibold text-[#0A1628] dark:text-white">
            Pre-Generation Configuration Summary
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Institutional inputs verified for CSP solver execution
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 p-3">
              <dt className="text-slate-500 dark:text-slate-400">Selected Batches</dt>
              <dd className="mt-1 text-lg font-bold text-[#0A1628] dark:text-white tabular-nums">
                {configSummary.batchesCount}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 p-3">
              <dt className="text-slate-500 dark:text-slate-400">Registered Subjects</dt>
              <dd className="mt-1 text-lg font-bold text-[#0A1628] dark:text-white tabular-nums">
                {configSummary.subjectsCount}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 p-3">
              <dt className="text-slate-500 dark:text-slate-400">Department Faculty</dt>
              <dd className="mt-1 text-lg font-bold text-[#0A1628] dark:text-white tabular-nums">
                {configSummary.facultyCount}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 p-3">
              <dt className="text-slate-500 dark:text-slate-400">Available Classrooms / Labs</dt>
              <dd className="mt-1 text-lg font-bold text-[#0A1628] dark:text-white tabular-nums">
                {configSummary.classroomsCount} / {configSummary.labsCount}
              </dd>
            </div>
            <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 p-3">
              <dt className="text-[#1D4ED8] dark:text-sky-300">Weekly Lecture Demand</dt>
              <dd className="mt-1 text-lg font-bold text-[#0A1628] dark:text-white tabular-nums">
                {configSummary.lectureHours} hrs
              </dd>
            </div>
            <div className="rounded-xl bg-sky-50/70 dark:bg-sky-950/40 border border-sky-100 dark:border-sky-900/50 p-3">
              <dt className="text-sky-700 dark:text-sky-300">Weekly Laboratory Demand</dt>
              <dd className="mt-1 text-lg font-bold text-[#0A1628] dark:text-white tabular-nums">
                {configSummary.labHours} hrs
              </dd>
            </div>
          </dl>
        </section>

        {/* Smart Optimization Settings Panel */}
        <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#0A1628] dark:text-white flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#1D4ED8] dark:text-sky-400" />
                Smart Optimization Preferences
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hard constraints are strictly enforced before soft optimization preferences.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300">
            <strong className="text-[#0A1628] dark:text-white">HARD CONSTRAINTS:</strong> Zero
            faculty/batch/room clashes, room capacity fit, consecutive lab blocks, and faculty
            availability — never violated.
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              SOFT CONSTRAINTS (Quality Preferences)
            </div>
            {[
              { key: 'reduceIdleGaps', label: 'Reduce idle gaps between student classes' },
              { key: 'avoidConsecutiveHours', label: 'Avoid >2 consecutive teaching hours for faculty' },
              { key: 'improveRoomUtilization', label: 'Match batch size closely to room capacity' },
              { key: 'balanceFacultyWorkload', label: 'Balance weekly workload across eligible faculty' },
              { key: 'minimizeRescheduleDisruption', label: 'Minimize disruption score during rescheduling' },
            ].map((item) => {
              const k = item.key as keyof OptimizationPreferences;
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 py-1.5 px-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer text-xs text-slate-700 dark:text-slate-300"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={optimization[k]}
                    onChange={(e) =>
                      setOptimization((prev) => ({ ...prev, [k]: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                </label>
              );
            })}
          </div>
        </section>
      </div>

      {/* Generation Results & Hard Constraint Validation Panel */}
      {timetable && validation && (
        <div className="space-y-6">
          <div
            className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
              validation.isConflictFree
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60'
            }`}
          >
            <div className="flex items-start gap-3">
              {validation.isConflictFree ? (
                <ShieldCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-6 w-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <h3
                  className={`text-base font-bold ${
                    validation.isConflictFree
                      ? 'text-emerald-900 dark:text-emerald-300'
                      : 'text-amber-900 dark:text-amber-300'
                  }`}
                >
                  {validation.isConflictFree
                    ? 'Conflict-Free Timetable Verified by Backend'
                    : `Partial / Attention Required (${validation.totalViolations} violation(s), ${timetable.unscheduledCount} unscheduled)`}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                  {timetable.isDemo ? 'DEMO DATA RUN · ' : ''}
                  Generated in {timetable.generationTimeMs} ms · Scheduled{' '}
                  {timetable.scheduledSessionsCount} of {timetable.totalRequiredSessions} required
                  sessions · Classroom Utilization {timetable.resourceUtilization.classroomPct}% ·
                  Lab Utilization {timetable.resourceUtilization.labPct}%
                  {validation.softScore !== null &&
                    ` · Optimization Quality Score ${validation.softScore}/100`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/timetable-viewer')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#0A1628] to-[#1D4ED8] hover:from-[#1E3A8A] hover:to-[#0EA5E9] rounded-xl transition-all whitespace-nowrap shrink-0"
            >
              <CalendarDays className="h-4 w-4" />
              Inspect in Timetable Viewer
            </button>
          </div>

          <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-[#0A1628] dark:text-white">
                  Hard Constraint Validation Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Independent server-side audit of all mandatory scheduling rules
                </p>
              </div>
              {validation.softMetrics && (
                <div className="hidden md:flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  <span>Idle Gap Score: {validation.softMetrics.idleGapScore}%</span>
                  <span>·</span>
                  <span>Room Fit: {validation.softMetrics.roomUtilizationScore}%</span>
                  <span>·</span>
                  <span>Workload Balance: {validation.softMetrics.workloadBalanceScore}%</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {hardConstraintChecks.map((check) => {
                const passed = check.count === 0;
                return (
                  <div
                    key={check.label}
                    className={`rounded-xl border p-3.5 ${
                      passed
                        ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-red-200 dark:border-red-900/60 bg-red-50/50 dark:bg-red-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          passed
                            ? 'text-emerald-900 dark:text-emerald-300'
                            : 'text-red-900 dark:text-red-300'
                        }`}
                      >
                        {check.label}
                      </span>
                      {passed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Passed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400 shrink-0 tabular-nums">
                          <AlertCircle className="h-3.5 w-3.5" />
                          {check.count} Violation(s)
                        </span>
                      )}
                    </div>
                    {!passed && (
                      <ul className="mt-2 space-y-1 text-[11px] text-red-800 dark:text-red-300 list-disc pl-4">
                        {check.issues.slice(0, 3).map((iss) => (
                          <li key={iss.id}>{iss.message}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}

              <div
                className={`rounded-xl border p-3.5 md:col-span-2 lg:col-span-3 ${
                  validation.unscheduledSessions.length === 0
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-semibold ${
                      validation.unscheduledSessions.length === 0
                        ? 'text-emerald-900 dark:text-emerald-300'
                        : 'text-amber-900 dark:text-amber-300'
                    }`}
                  >
                    Weekly Lecture & Laboratory Hour Fulfillment
                  </span>
                  {validation.unscheduledSessions.length === 0 ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      All Required Hours Fulfilled
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-400 tabular-nums">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {validation.unscheduledSessions.length} Unscheduled Requirement(s)
                    </span>
                  )}
                </div>
                {validation.unscheduledSessions.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-amber-900 dark:text-amber-300 list-disc pl-4">
                    {validation.unscheduledSessions.map((u, idx) => (
                      <li key={idx}>
                        <strong>
                          {u.subjectCode} {u.subjectName} ({u.batchName})
                        </strong>{' '}
                        [{u.sessionType}]: scheduled {u.scheduledHours}h / {u.requiredHours}h —{' '}
                        {u.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
