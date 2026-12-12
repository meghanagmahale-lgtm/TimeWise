import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  GitCompare,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import { useTimeWise } from '../context/TimeWiseContext.tsx';
import { conflictService } from '../services/conflictService.ts';
import type {
  ConflictReport,
  ConflictReportType,
  DayName,
  RescheduleSuggestion,
  TimetableSession,
} from '../types/index.ts';

export function ConflictResolution() {
  const {
    faculty,
    rooms,
    batches,
    timetable,
    conflicts,
    settings,
    setTimetable,
    setConflicts,
    setRescheduleHistory,
    refreshSnapshot,
    pushNotification,
    addToast,
  } = useTimeWise();

  const [conflictType, setConflictType] = useState<ConflictReportType>('faculty_unavailable');
  const [affectedResourceId, setAffectedResourceId] = useState(faculty[0]?.id ?? '');
  const [affectedDate, setAffectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [affectedDay, setAffectedDay] = useState<DayName>('Monday');
  const [affectedSlot, setAffectedSlot] = useState<string>('');
  const [affectedBatchId, setAffectedBatchId] = useState<string>('');
  const [affectedSessionId, setAffectedSessionId] = useState<string>('');
  const [reason, setReason] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [activeConflict, setActiveConflict] = useState<ConflictReport | null>(null);
  const [affectedSessions, setAffectedSessions] = useState<TimetableSession[]>([]);
  const [suggestions, setSuggestions] = useState<RescheduleSuggestion[]>([]);
  const [rejectedIds, setRejectedIds] = useState<Set<string>>(new Set());
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [previewSuggestion, setPreviewSuggestion] = useState<RescheduleSuggestion | null>(null);
  const [previewValid, setPreviewValid] = useState<boolean | null>(null);
  const [applying, setApplying] = useState(false);

  const sessions = timetable?.sessions ?? [];

  const resourceOptions = useMemo(() => {
    if (conflictType === 'faculty_unavailable') {
      return faculty.map((f) => ({ id: f.id, label: `${f.name} (${f.facultyCode})` }));
    }
    if (conflictType === 'room_unavailable') {
      return rooms.map((r) => ({ id: r.id, label: `${r.name} (${r.type}, cap ${r.capacity})` }));
    }
    return sessions.map((s) => ({
      id: s.id,
      label: `${s.subjectCode} · ${s.batchName} (${s.day} ${s.slots.join(', ')})`,
    }));
  }, [conflictType, faculty, rooms, sessions]);

  const handleTypeChange = (nextType: ConflictReportType) => {
    setConflictType(nextType);
    if (nextType === 'faculty_unavailable') setAffectedResourceId(faculty[0]?.id ?? '');
    else if (nextType === 'room_unavailable') setAffectedResourceId(rooms[0]?.id ?? '');
    else setAffectedResourceId(sessions[0]?.id ?? '');
  };

  const handleFindAlternatives = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timetable || sessions.length === 0) {
      addToast({
        type: 'warning',
        title: 'No Timetable Found',
        message: 'Generate a timetable first before resolving schedule conflicts.',
      });
      return;
    }

    setSubmitting(true);
    setRejectedIds(new Set());
    setCompareIds([]);
    setPreviewSuggestion(null);
    setPreviewValid(null);

    try {
      const resourceName =
        resourceOptions.find((r) => r.id === affectedResourceId)?.label ?? 'Selected Resource';

      const reported = await conflictService.report({
        type: conflictType,
        affectedResourceId,
        affectedResourceName: resourceName,
        affectedDate,
        affectedDay,
        affectedSlot,
        affectedBatchId: affectedBatchId || undefined,
        affectedSessionId:
          conflictType === 'scheduling_overlap'
            ? affectedResourceId
            : affectedSessionId || undefined,
        reason: reason.trim() || 'Operational disruption reported',
      });

      setActiveConflict(reported);
      setConflicts((prev) => [reported, ...prev]);

      const sugRes = await conflictService.suggest(reported);
      setAffectedSessions(sugRes.affectedSessions);
      setSuggestions(sugRes.suggestions);

      if (sugRes.suggestions.length > 0) {
        pushNotification({
          title: 'Rescheduling Suggestion Available',
          message: `Found ${sugRes.suggestions.length} conflict-free arrangement(s) for ${resourceName}.`,
          type: 'info',
          link: '/conflicts',
        });
        addToast({
          type: 'success',
          title: 'Alternatives Ranked',
          message: `Found ${sugRes.suggestions.length} valid alternative(s) ranked by minimum disruption.`,
        });
      } else {
        addToast({
          type: 'warning',
          title: 'No Affected Sessions or No Valid Slot',
          message:
            sugRes.affectedSessions.length === 0
              ? 'No scheduled sessions matched the selected day/time/resource filter.'
              : 'No valid conflict-free alternative slots satisfied all hard constraints.',
        });
      }
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Analysis Failed',
        message: err instanceof Error ? err.message : 'Could not analyze conflict.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreview = async (sug: RescheduleSuggestion) => {
    try {
      const res = await conflictService.preview(sug);
      setPreviewSuggestion(sug);
      setPreviewValid(res.valid);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Preview Failed',
        message: err instanceof Error ? err.message : 'Unable to preview rescheduling.',
      });
    }
  };

  const handleConfirmReschedule = async (sug: RescheduleSuggestion) => {
    setApplying(true);
    try {
      const res = await conflictService.confirm(sug, activeConflict?.id);
      setTimetable(res.timetable);
      setRescheduleHistory(res.rescheduleHistory);
      setConflicts(res.conflicts);
      await refreshSnapshot();
      setPreviewSuggestion(null);
      setSuggestions([]);
      setAffectedSessions([]);
      setActiveConflict(null);

      pushNotification({
        title: 'Timetable Rescheduled',
        message: `Moved session to ${sug.alternativeDay} ${sug.alternativeSlots.join(' & ')} (${sug.alternativeRoomName}).`,
        type: 'success',
        link: '/timetable-viewer',
      });
      addToast({
        type: 'success',
        title: 'Rescheduling Confirmed',
        message: 'Timetable updated and re-validated against all hard constraints.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Reschedule Rejected',
        message: err instanceof Error ? err.message : 'Validation failed.',
      });
    } finally {
      setApplying(false);
    }
  };

  const visibleSuggestions = suggestions.filter((s) => !rejectedIds.has(s.id));
  const comparedSuggestions = visibleSuggestions.filter((s) => compareIds.includes(s.id));

  const fieldCls =
    'w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Conflict Report Form */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-4 h-fit">
          <div>
            <h2 className="text-base font-bold text-[#0A1628] dark:text-white">
              Report Scheduling Disruption
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Handle sudden faculty leave, room maintenance, or schedule overlaps with automated disruption-ranked recovery.
            </p>
          </div>

          <form onSubmit={handleFindAlternatives} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Conflict Type
              </label>
              <select
                value={conflictType}
                onChange={(e) => handleTypeChange(e.target.value as ConflictReportType)}
                className={fieldCls}
              >
                <option value="faculty_unavailable">Scenario A · Faculty Unavailable</option>
                <option value="room_unavailable">Scenario B · Classroom / Lab Unavailable</option>
                <option value="scheduling_overlap">
                  Scenario C · Scheduling Overlap / Relocation
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {conflictType === 'faculty_unavailable'
                  ? 'Affected Faculty Member'
                  : conflictType === 'room_unavailable'
                  ? 'Affected Classroom / Lab'
                  : 'Affected Session'}
              </label>
              <select
                value={affectedResourceId}
                onChange={(e) => setAffectedResourceId(e.target.value)}
                className={fieldCls}
              >
                {resourceOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Affected Date
                </label>
                <input
                  type="date"
                  value={affectedDate}
                  onChange={(e) => setAffectedDate(e.target.value)}
                  className={fieldCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Affected Day
                </label>
                <select
                  value={affectedDay}
                  onChange={(e) => setAffectedDay(e.target.value as DayName)}
                  className={fieldCls}
                >
                  {settings.workingDays.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Affected Time Slot (Optional)
                </label>
                <select
                  value={affectedSlot}
                  onChange={(e) => setAffectedSlot(e.target.value)}
                  className={fieldCls}
                >
                  <option value="">Any slot on {affectedDay}</option>
                  {settings.timeSlots.map((sl) => (
                    <option key={sl} value={sl}>
                      {sl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Affected Batch (Optional)
                </label>
                <select
                  value={affectedBatchId}
                  onChange={(e) => setAffectedBatchId(e.target.value)}
                  className={fieldCls}
                >
                  <option value="">All batches</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Specific Session Override (Optional)
              </label>
              <select
                value={affectedSessionId}
                onChange={(e) => setAffectedSessionId(e.target.value)}
                className={fieldCls}
              >
                <option value="">Auto-detect from day & resource</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.day} {s.slots[0]} · {s.subjectCode} ({s.batchName}) · {s.facultyName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Reason for Issue
              </label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Medical leave, projector maintenance, or academic symposium"
                className={fieldCls}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] disabled:opacity-50 rounded-xl shadow-xs transition-all"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Searching Valid Alternatives...' : 'Analyze & Find Alternatives'}
            </button>
          </form>
        </section>

        {/* Right: Ranked Suggestions + Before/After Preview */}
        <section className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#0A1628] dark:text-white">
                  Disruption-Ranked Alternative Arrangements
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every suggestion is verified against all 8 hard constraints and ranked by minimum disruption.
                </p>
              </div>
              {affectedSessions.length > 0 && (
                <span className="text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/60 px-2.5 py-1 rounded-lg">
                  Impacted: {affectedSessions[0].subjectCode} ({affectedSessions[0].batchName}) ·{' '}
                  {affectedSessions[0].day} {affectedSessions[0].slots.join(' & ')}
                </span>
              )}
            </div>

            {visibleSuggestions.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Search className="h-8 w-8 text-slate-300 dark:text-slate-700 mx-auto" />
                <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">
                  Submit a disruption report on the left to compute ranked alternatives
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500 max-w-md mx-auto">
                  TimeWise evaluates all working days, consecutive blocks, qualified substitute faculty, and capacity-compliant rooms.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleSuggestions.map((sug, idx) => {
                  const isCompared = compareIds.includes(sug.id);
                  return (
                    <div
                      key={sug.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 hover:border-blue-400 dark:hover:border-sky-600 transition-colors space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-[#1D4ED8] dark:text-sky-400">
                              Option #{idx + 1}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Disruption Score: {sug.disruptionScore}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {sug.affectedSessionsCount} session affected
                            </span>
                          </div>
                          <div className="mt-1 text-sm font-bold text-[#0A1628] dark:text-white">
                            {sug.alternativeDay} · {sug.alternativeSlots.join(' & ')} ·{' '}
                            {sug.alternativeFacultyName} · {sug.alternativeRoomName}
                          </div>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                            {sug.validReason}
                          </p>
                        </div>

                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={isCompared}
                            onChange={() =>
                              setCompareIds((prev) =>
                                isCompared
                                  ? prev.filter((id) => id !== sug.id)
                                  : [...prev, sug.id].slice(-2)
                              )
                            }
                            className="rounded border-slate-300 text-blue-600"
                          />
                          Compare
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handlePreview(sug)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview Changes
                        </button>
                        <button
                          type="button"
                          disabled={applying}
                          onClick={() => handlePreview(sug)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl transition-all"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Accept & Review Confirmation
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectedIds((prev) => new Set([...prev, sug.id]))}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {comparedSuggestions.length === 2 && (
            <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0A1628] dark:text-white">
                <GitCompare className="h-4 w-4 text-[#1D4ED8] dark:text-sky-400" />
                Side-by-Side Alternative Comparison
              </div>
              <div className="grid grid-cols-2 gap-4 text-xs">
                {comparedSuggestions.map((cs, i) => (
                  <div
                    key={cs.id}
                    className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5 text-slate-700 dark:text-slate-300"
                  >
                    <div className="font-semibold text-[#1D4ED8] dark:text-sky-400">
                      Candidate {i + 1}
                    </div>
                    <div>
                      <strong>Day/Time:</strong> {cs.alternativeDay} ·{' '}
                      {cs.alternativeSlots.join(' & ')}
                    </div>
                    <div>
                      <strong>Faculty:</strong> {cs.alternativeFacultyName}
                    </div>
                    <div>
                      <strong>Room:</strong> {cs.alternativeRoomName}
                    </div>
                    <div className="font-mono tabular-nums">
                      <strong>Disruption Score:</strong> {cs.disruptionScore}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {previewSuggestion && (
            <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-blue-300 dark:border-sky-700 shadow-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-[#0A1628] dark:text-white">
                    Before & After Timetable Comparison Preview
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {previewValid
                      ? 'Backend verified: Applying this change keeps all 8 hard constraints satisfied.'
                      : 'Warning: Validation detected constraint violations.'}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 tabular-nums">
                  Disruption: {previewSuggestion.disruptionScore}
                </span>
              </div>

              <div className="space-y-2.5">
                {previewSuggestion.changesPreview.map((ch, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-11 items-center gap-2 text-xs"
                  >
                    <div className="sm:col-span-5 rounded-xl bg-red-50/60 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 p-3">
                      <div className="text-[11px] font-semibold text-red-700 dark:text-red-400 mb-1">
                        BEFORE
                      </div>
                      <div className="font-semibold text-[#0A1628] dark:text-white">
                        {ch.before.subjectCode} {ch.before.subjectName} ({ch.before.batchName})
                      </div>
                      <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                        {ch.before.day} · {ch.before.slots.join(' & ')}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        {ch.before.facultyName} · {ch.before.roomName}
                      </div>
                    </div>

                    <div className="sm:col-span-1 flex justify-center text-slate-400">
                      <ArrowRight className="h-4 w-4" />
                    </div>

                    <div className="sm:col-span-5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-3">
                      <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                        AFTER
                      </div>
                      <div className="font-semibold text-[#0A1628] dark:text-white">
                        {ch.after.subjectCode} {ch.after.subjectName} ({ch.after.batchName})
                      </div>
                      <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                        {ch.after.day} · {ch.after.slots.join(' & ')}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        {ch.after.facultyName} · {ch.after.roomName}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPreviewSuggestion(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!previewValid || applying}
                  onClick={() => handleConfirmReschedule(previewSuggestion)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] disabled:opacity-50 rounded-xl transition-all"
                >
                  {applying ? 'Applying...' : 'Confirm Rescheduling'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Conflict Log Table */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#0A1628] dark:text-white">
              Conflict & Disruption History
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tracked institutional scheduling incidents
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {conflicts.length} record(s)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Scenario</th>
                <th className="px-5 py-3 font-semibold">Affected Resource</th>
                <th className="px-5 py-3 font-semibold">Day & Date</th>
                <th className="px-5 py-3 font-semibold">Reason</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {conflicts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    No disruption incidents logged in this session.
                  </td>
                </tr>
              ) : (
                conflicts.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-[#0A1628] dark:text-white capitalize">
                      {c.type.replace('_', ' ')}
                    </td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300">
                      {c.affectedResourceName}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {c.affectedDay} · {c.affectedDate}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-400">{c.reason}</td>
                    <td className="px-5 py-3 font-semibold">
                      {c.status === 'resolved' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Resolved
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Open
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
