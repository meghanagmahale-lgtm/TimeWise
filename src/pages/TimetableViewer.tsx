import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CalendarDays,
  Cpu,
  Download,
  Edit3,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { useTimeWise } from '../context/TimeWiseContext.tsx';
import { timetableService } from '../services/timetableService.ts';
import { ApiError } from '../services/api.ts';
import type { DayName, RescheduleSuggestion, TimetableSession } from '../types/index.ts';

type ViewMode = 'batch' | 'faculty' | 'room';

export function TimetableViewer() {
  const navigate = useNavigate();
  const {
    departments,
    batches,
    faculty,
    rooms,
    timetable,
    settings,
    setTimetable,
    refreshSnapshot,
    pushNotification,
    addToast,
  } = useTimeWise();

  const [viewMode, setViewMode] = useState<ViewMode>('batch');
  const [selectedDeptId, setSelectedDeptId] = useState(departments[0]?.id ?? '');
  const [selectedSem, setSelectedSem] = useState<number>(batches[0]?.semester ?? 5);
  const [selectedBatchId, setSelectedBatchId] = useState(batches[0]?.id ?? '');
  const [selectedFacultyId, setSelectedFacultyId] = useState(faculty[0]?.id ?? '');
  const [selectedRoomId, setSelectedRoomId] = useState(rooms[0]?.id ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [sessionTypeFilter, setSessionTypeFilter] = useState<'All' | 'Lecture' | 'Lab'>('All');

  const [activeSession, setActiveSession] = useState<TimetableSession | null>(null);
  const [editDay, setEditDay] = useState<DayName>('Monday');
  const [editStartSlot, setEditStartSlot] = useState<string>(settings.timeSlots[0]);
  const [editFacultyId, setEditFacultyId] = useState<string>('');
  const [editRoomId, setEditRoomId] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editConflictError, setEditConflictError] = useState<{
    message: string;
    suggestions: RescheduleSuggestion[];
  } | null>(null);

  const filteredBatches = useMemo(
    () =>
      batches.filter(
        (b) =>
          (!selectedDeptId || b.departmentId === selectedDeptId) &&
          (!selectedSem || b.semester === selectedSem)
      ),
    [batches, selectedDeptId, selectedSem]
  );

  const effectiveBatchId = filteredBatches.some((b) => b.id === selectedBatchId)
    ? selectedBatchId
    : filteredBatches[0]?.id ?? '';

  const visibleSessions = useMemo(() => {
    const all = timetable?.sessions ?? [];
    const q = searchQuery.toLowerCase();
    return all.filter((s) => {
      if (viewMode === 'batch' && s.batchId !== effectiveBatchId) return false;
      if (viewMode === 'faculty' && s.facultyId !== selectedFacultyId) return false;
      if (viewMode === 'room' && s.roomId !== selectedRoomId) return false;
      if (sessionTypeFilter !== 'All' && s.sessionType !== sessionTypeFilter) return false;
      if (
        q &&
        !s.subjectName.toLowerCase().includes(q) &&
        !s.subjectCode.toLowerCase().includes(q) &&
        !s.facultyName.toLowerCase().includes(q) &&
        !s.roomName.toLowerCase().includes(q) &&
        !s.batchName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    timetable,
    viewMode,
    effectiveBatchId,
    selectedFacultyId,
    selectedRoomId,
    sessionTypeFilter,
    searchQuery,
  ]);

  const openSessionModal = (session: TimetableSession) => {
    setActiveSession(session);
    setEditDay(session.day);
    setEditStartSlot(session.slots[0] ?? settings.timeSlots[0]);
    setEditFacultyId(session.facultyId);
    setEditRoomId(session.roomId);
    setEditConflictError(null);
  };

  const computeTargetSlots = (startSlot: string, duration: number): string[] => {
    const startIdx = settings.timeSlots.indexOf(startSlot);
    if (startIdx === -1) return [startSlot];
    const slice = settings.timeSlots.slice(startIdx, startIdx + duration);
    return slice.length === duration ? slice : [startSlot];
  };

  const handleSaveEdit = async (
    override?: Partial<{
      day: DayName;
      slots: string[];
      facultyId: string;
      roomId: string;
    }>
  ) => {
    if (!activeSession) return;
    setSavingEdit(true);
    setEditConflictError(null);

    const targetSlots =
      override?.slots ?? computeTargetSlots(editStartSlot, activeSession.duration);

    if (targetSlots.length < activeSession.duration) {
      setEditConflictError({
        message: `This ${activeSession.duration}-hour session cannot start at ${editStartSlot} because there are not enough consecutive slots remaining.`,
        suggestions: [],
      });
      setSavingEdit(false);
      return;
    }

    try {
      const res = await timetableService.updateSession(activeSession.id, {
        day: override?.day ?? editDay,
        slots: targetSlots,
        facultyId: override?.facultyId ?? editFacultyId,
        roomId: override?.roomId ?? editRoomId,
      });
      setTimetable(res.timetable);
      await refreshSnapshot();
      setActiveSession(null);
      pushNotification({
        title: 'Timetable Updated',
        message: `Moved ${res.session.subjectCode} (${res.session.batchName}) to ${res.session.day} ${res.session.slots.join(', ')}.`,
        type: 'success',
        link: '/timetable-viewer',
      });
      addToast({
        type: 'success',
        title: 'Session Updated',
        message: 'Backend hard-constraint validation passed.',
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const data = err.data as { error?: string; suggestions?: RescheduleSuggestion[] };
        setEditConflictError({
          message: data?.error ?? err.message,
          suggestions: data?.suggestions ?? [],
        });
      } else {
        setEditConflictError({
          message: err instanceof Error ? err.message : 'Unable to save session change.',
          suggestions: [],
        });
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const exportFilterParams = useMemo(() => {
    if (viewMode === 'batch') return { batchId: effectiveBatchId };
    if (viewMode === 'faculty') return { facultyId: selectedFacultyId };
    return { roomId: selectedRoomId };
  }, [viewMode, effectiveBatchId, selectedFacultyId, selectedRoomId]);

  if (!timetable || timetable.sessions.length === 0) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200 dark:border-slate-800 p-12 text-center max-w-xl mx-auto space-y-4 shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-400">
          <CalendarDays className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-[#0A1628] dark:text-white">
          No Generated Timetable Available
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Run the automated CSP Timetable Generator to produce a validated weekly timetable for your batches, faculty, and classrooms.
        </p>
        <button
          type="button"
          onClick={() => navigate('/generator')}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl transition-all"
        >
          <Cpu className="h-4 w-4" />
          Go to Timetable Generator
        </button>
      </div>
    );
  }

  const selectCls =
    'rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500';

  return (
    <div className="space-y-6">
      {/* Mode Switcher & Exports */}
      <div className="no-print rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl w-fit">
            {[
              { id: 'batch', label: 'Batch-wise Timetable' },
              { id: 'faculty', label: 'Faculty-wise Timetable' },
              { id: 'room', label: 'Classroom-wise Timetable' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id as ViewMode)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  viewMode === m.id
                    ? 'bg-white dark:bg-slate-800 text-[#0A1628] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
            <a
              href={timetableService.getExportUrl('csv', exportFilterParams)}
              download
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-sky-400" />
              Export CSV
            </a>
            <a
              href={timetableService.getExportUrl('ics', exportFilterParams)}
              download
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              <Calendar className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Export ICS
            </a>
          </div>
        </div>

        {/* Selectors & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {viewMode === 'batch' && (
            <>
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className={selectCls}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} · {d.name}
                  </option>
                ))}
              </select>
              <select
                value={selectedSem}
                onChange={(e) => setSelectedSem(Number(e.target.value))}
                className={selectCls}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
              <select
                value={effectiveBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className={selectCls}
              >
                {filteredBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.strength} students)
                  </option>
                ))}
              </select>
            </>
          )}

          {viewMode === 'faculty' && (
            <select
              value={selectedFacultyId}
              onChange={(e) => setSelectedFacultyId(e.target.value)}
              className={`sm:col-span-2 ${selectCls}`}
            >
              {faculty.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.facultyCode} · {f.designation})
                </option>
              ))}
            </select>
          )}

          {viewMode === 'room' && (
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className={`sm:col-span-2 ${selectCls}`}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {r.type} (Capacity {r.capacity})
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter grid..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>
            <select
              value={sessionTypeFilter}
              onChange={(e) =>
                setSessionTypeFilter(e.target.value as 'All' | 'Lecture' | 'Lab')
              }
              className={selectCls}
            >
              <option value="All">All</option>
              <option value="Lecture">Lecture</option>
              <option value="Lab">Lab</option>
            </select>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 px-1">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-blue-50 dark:bg-blue-950 border border-blue-300 dark:border-blue-700 inline-block" />
            Lecture Session
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-sky-50 dark:bg-sky-950 border border-sky-300 dark:border-sky-700 inline-block" />
            Continuous Laboratory Block
          </span>
        </div>
        <span>Click any session card to inspect details or perform validated manual editing</span>
      </div>

      {/* Weekly Timetable Grid */}
      <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-x-auto">
        <table className="w-full border-collapse min-w-[920px]">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              <th className="px-4 py-3 text-left font-semibold w-32 border-r border-slate-200 dark:border-slate-800">
                Time Slot
              </th>
              {settings.workingDays.map((day) => (
                <th
                  key={day}
                  className="px-3 py-3 text-left font-semibold border-r border-slate-200 dark:border-slate-800 last:border-r-0"
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {settings.timeSlots.map((slot) => (
              <tr key={slot}>
                <td className="px-4 py-3 text-xs font-mono font-medium text-slate-700 dark:text-slate-300 bg-slate-50/60 dark:bg-slate-900/40 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap tabular-nums align-top">
                  {slot}
                </td>
                {settings.workingDays.map((day) => {
                  const matching = visibleSessions.filter(
                    (s) => s.day === day && s.slots.includes(slot)
                  );
                  return (
                    <td
                      key={day}
                      className="p-2 border-r border-slate-200 dark:border-slate-800 last:border-r-0 align-top min-w-[140px] h-24"
                    >
                      <div className="space-y-1.5">
                        {matching.map((sess) => {
                          const isLab = sess.sessionType === 'Lab';
                          const isContinuation = sess.slots[0] !== slot;
                          return (
                            <button
                              key={sess.id}
                              type="button"
                              onClick={() => openSessionModal(sess)}
                              className={`w-full text-left rounded-xl border p-2.5 transition-all hover:shadow-sm ${
                                isLab
                                  ? 'bg-sky-50/80 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 hover:border-sky-400 dark:hover:border-sky-500'
                                  : 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 hover:border-blue-400 dark:hover:border-blue-500'
                              } ${isContinuation ? 'opacity-80' : ''}`}
                            >
                              <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-semibold">
                                <span
                                  className={
                                    isLab
                                      ? 'text-sky-700 dark:text-sky-300'
                                      : 'text-[#1D4ED8] dark:text-blue-300'
                                  }
                                >
                                  {sess.subjectCode}
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  {isLab ? `${sess.duration}h Lab` : 'Lecture'}
                                </span>
                              </div>
                              <div className="mt-0.5 text-xs font-semibold text-[#0A1628] dark:text-white leading-snug line-clamp-1">
                                {sess.subjectName}
                              </div>
                              <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 truncate">
                                {sess.facultyName} · {sess.roomName}
                              </div>
                              {viewMode !== 'batch' && (
                                <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                                  Batch: {sess.batchName}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Session Inspection & Validated Manual Editing Modal */}
      {activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs font-mono font-semibold text-[#1D4ED8] dark:text-sky-400">
                  {activeSession.subjectCode} · {activeSession.sessionType} ({activeSession.duration}h)
                </div>
                <h3 className="text-base font-bold text-[#0A1628] dark:text-white">
                  {activeSession.subjectName} — {activeSession.batchName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSession(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Current Schedule:</span>
                  <div className="font-semibold text-[#0A1628] dark:text-white mt-0.5">
                    {activeSession.day} · {activeSession.slots.join(' & ')}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Assigned Resource:</span>
                  <div className="font-semibold text-[#0A1628] dark:text-white mt-0.5">
                    {activeSession.facultyName} · {activeSession.roomName}
                  </div>
                </div>
              </div>

              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Edit3 className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-sky-400" />
                Manual Edit (Validated Against All 8 Hard Constraints)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Day
                  </label>
                  <select
                    value={editDay}
                    onChange={(e) => setEditDay(e.target.value as DayName)}
                    className={`w-full ${selectCls}`}
                  >
                    {settings.workingDays.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Start Time Slot
                  </label>
                  <select
                    value={editStartSlot}
                    onChange={(e) => setEditStartSlot(e.target.value)}
                    className={`w-full ${selectCls}`}
                  >
                    {settings.timeSlots.map((sl) => (
                      <option key={sl} value={sl}>
                        {sl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Faculty
                  </label>
                  <select
                    value={editFacultyId}
                    onChange={(e) => setEditFacultyId(e.target.value)}
                    className={`w-full ${selectCls}`}
                  >
                    {faculty.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Classroom / Lab
                  </label>
                  <select
                    value={editRoomId}
                    onChange={(e) => setEditRoomId(e.target.value)}
                    className={`w-full ${selectCls}`}
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.type}, cap {r.capacity})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editConflictError && (
                <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-red-800 dark:text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                    <div>
                      <strong className="block font-semibold">
                        Edit Rejected — Hard Constraint Conflict
                      </strong>
                      <span>{editConflictError.message}</span>
                    </div>
                  </div>

                  {editConflictError.suggestions.length > 0 && (
                    <div className="pt-2 border-t border-red-200/70 dark:border-red-900/50 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                        Valid Conflict-Free Alternatives:
                      </div>
                      {editConflictError.suggestions.map((sug) => (
                        <button
                          key={sug.id}
                          type="button"
                          onClick={() =>
                            handleSaveEdit({
                              day: sug.alternativeDay,
                              slots: sug.alternativeSlots,
                              facultyId: sug.alternativeFacultyId,
                              roomId: sug.alternativeRoomId,
                            })
                          }
                          className="w-full text-left px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-400 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {sug.alternativeDay} · {sug.alternativeSlots.join(' & ')} ·{' '}
                            {sug.alternativeFacultyName} · {sug.alternativeRoomName}
                          </span>
                          <span className="text-[#1D4ED8] dark:text-sky-400 font-semibold shrink-0">
                            Apply
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
              <button
                type="button"
                onClick={() => setActiveSession(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => handleSaveEdit()}
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] disabled:opacity-50 rounded-xl"
              >
                {savingEdit ? 'Validating...' : 'Validate & Save Change'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
