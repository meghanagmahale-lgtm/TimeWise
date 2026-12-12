import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Edit2,
  FileSpreadsheet,
  FlaskConical,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useTimeWise } from '../context/TimeWiseContext.tsx';
import { CsvImporterModal } from '../components/common/CsvImporterModal.tsx';
import { ConfirmModal } from '../components/common/ConfirmModal.tsx';
import type { PriorityLevel, RoomType, SessionCategory, Subject } from '../types/index.ts';

export function SubjectManagement() {
  const {
    departments,
    batches,
    faculty,
    subjects,
    createSubject,
    updateSubject,
    deleteSubject,
    addToast,
  } = useTimeWise();

  const [search, setSearch] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterSem, setFilterSem] = useState('');
  const [csvOpen, setCsvOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);

  const [form, setForm] = useState({
    name: '',
    code: '',
    departmentId: departments[0]?.id ?? '',
    semester: 5,
    batchId: batches[0]?.id ?? '',
    eligibleFacultyIds: [] as string[],
    weeklyLectureHours: 3,
    weeklyLabHours: 2,
    sessionType: 'Lecture + Lab' as SessionCategory,
    requiredRoomType: 'Lab' as RoomType,
    labDuration: 2,
    priority: 'High' as PriorityLevel,
  });

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);
  const facMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);

  const filteredSubjects = useMemo(() => {
    const q = search.toLowerCase();
    return subjects.filter((s) => {
      if (filterDept && s.departmentId !== filterDept) return false;
      if (filterSem && String(s.semester) !== filterSem) return false;
      return s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q);
    });
  }, [subjects, search, filterDept, filterSem]);

  const summary = useMemo(() => {
    const totalLec = filteredSubjects.reduce((acc, s) => acc + s.weeklyLectureHours, 0);
    const totalLab = filteredSubjects.reduce((acc, s) => acc + s.weeklyLabHours, 0);
    const continuousLabs = filteredSubjects.filter((s) => s.weeklyLabHours > 0).length;
    return { count: filteredSubjects.length, totalLec, totalLab, continuousLabs };
  }, [filteredSubjects]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      code: '',
      departmentId: departments[0]?.id ?? '',
      semester: 5,
      batchId: batches[0]?.id ?? '',
      eligibleFacultyIds: faculty[0] ? [faculty[0].id] : [],
      weeklyLectureHours: 3,
      weeklyLabHours: 0,
      sessionType: 'Lecture',
      requiredRoomType: 'Classroom',
      labDuration: 0,
      priority: 'Medium',
    });
    setModalOpen(true);
  };

  const openEdit = (sub: Subject) => {
    setEditing(sub);
    setForm({
      name: sub.name,
      code: sub.code,
      departmentId: sub.departmentId,
      semester: sub.semester,
      batchId: sub.batchId,
      eligibleFacultyIds: sub.eligibleFacultyIds,
      weeklyLectureHours: sub.weeklyLectureHours,
      weeklyLabHours: sub.weeklyLabHours,
      sessionType: sub.sessionType,
      requiredRoomType: sub.requiredRoomType,
      labDuration: sub.labDuration,
      priority: sub.priority,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.eligibleFacultyIds.length === 0) {
      addToast({
        type: 'warning',
        title: 'Faculty Required',
        message: 'Select at least one eligible faculty member.',
      });
      return;
    }
    const payload = {
      ...form,
      labDuration: form.weeklyLabHours > 0 ? Math.max(2, form.labDuration || 2) : 0,
    };
    if (editing) {
      await updateSubject(editing.id, payload);
      addToast({ type: 'success', title: 'Subject Updated', message: `${form.code} ${form.name}` });
    } else {
      await createSubject(payload);
      addToast({ type: 'success', title: 'Subject Registered', message: `${form.code} ${form.name}` });
    }
    setModalOpen(false);
  };

  const handleCsvImport = async (rows: Record<string, string>[]) => {
    let imported = 0;
    let failed = 0;
    for (const row of rows) {
      try {
        const dept =
          departments.find((d) => d.code.toLowerCase() === row.departmentCode?.toLowerCase()) ??
          departments[0];
        const batch =
          batches.find((b) => b.name.toLowerCase() === row.batchName?.toLowerCase()) ?? batches[0];
        const lecH = Number(row.weeklyLectureHours) || 3;
        const labH = Number(row.weeklyLabHours) || 0;
        await createSubject({
          name: row.name,
          code: row.code,
          departmentId: dept?.id ?? '',
          semester: Number(row.semester) || 5,
          batchId: batch?.id ?? '',
          eligibleFacultyIds: faculty[0] ? [faculty[0].id] : [],
          weeklyLectureHours: lecH,
          weeklyLabHours: labH,
          sessionType: lecH > 0 && labH > 0 ? 'Lecture + Lab' : labH > 0 ? 'Lab' : 'Lecture',
          requiredRoomType: labH > 0 ? 'Lab' : 'Classroom',
          labDuration: labH > 0 ? Math.max(2, Number(row.labDuration) || 2) : 0,
          priority: (row.priority as PriorityLevel) || 'Medium',
        });
        imported++;
      } catch {
        failed++;
      }
    }
    return { imported, failed };
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0A1628] dark:text-white">
            Subject & Curriculum Requirements
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Configure weekly lecture hours separately from continuous consecutive laboratory blocks and eligible faculty.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCsvOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#1D4ED8] dark:text-sky-400" />
            CSV Import
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl shadow-xs transition-all whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Subject
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Registered Subjects</div>
            <div className="mt-1 text-2xl font-bold text-[#0A1628] dark:text-white tabular-nums">
              {summary.count}
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-sky-400 flex items-center justify-center">
            <BookOpen className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Weekly Lecture Hours</div>
            <div className="mt-1 text-2xl font-bold text-[#0A1628] dark:text-white tabular-nums">
              {summary.totalLec}h
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Clock className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Weekly Lab Hours</div>
            <div className="mt-1 text-2xl font-bold text-[#0A1628] dark:text-white tabular-nums">
              {summary.totalLab}h
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#1E3A8A] dark:text-blue-300 flex items-center justify-center">
            <FlaskConical className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Continuous Lab Subjects</div>
            <div className="mt-1 text-2xl font-bold text-[#0A1628] dark:text-white tabular-nums">
              {summary.continuousLabs}
            </div>
          </div>
          <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <FlaskConical className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by subject name or code..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-blue-500"
          />
        </div>
        <select
          value={filterDept}
          onChange={(e) => setFilterDept(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:border-blue-500"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code} · {d.name}
            </option>
          ))}
        </select>
        <select
          value={filterSem}
          onChange={(e) => setFilterSem(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:border-blue-500"
        >
          <option value="">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={String(s)}>
              Semester {s}
            </option>
          ))}
        </select>
      </div>

      {/* Subject Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Code</th>
                <th className="px-5 py-3 font-semibold">Subject Name</th>
                <th className="px-5 py-3 font-semibold">Batch & Sem</th>
                <th className="px-5 py-3 font-semibold">Eligible Faculty</th>
                <th className="px-5 py-3 font-semibold">Weekly Hours (Lec / Lab)</th>
                <th className="px-5 py-3 font-semibold">Priority</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSubjects.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    No subjects match the current filters.
                  </td>
                </tr>
              ) : (
                filteredSubjects.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1D4ED8] dark:text-sky-400">
                      {sub.code}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#0A1628] dark:text-white">{sub.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {deptMap.get(sub.departmentId)?.code ?? '—'} · {sub.sessionType}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-medium text-[#0A1628] dark:text-white">
                        {batchMap.get(sub.batchId)?.name ?? '—'}
                      </span>
                      <span className="text-slate-400"> · Sem {sub.semester}</span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                      {sub.eligibleFacultyIds
                        .map((id) => facMap.get(id)?.name)
                        .filter(Boolean)
                        .join(', ') || 'Unassigned'}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      <div>{sub.weeklyLectureHours}h Lecture (Classroom)</div>
                      {sub.weeklyLabHours > 0 && (
                        <div className="text-[#1D4ED8] dark:text-sky-400 font-medium">
                          {sub.weeklyLabHours}h Lab ({sub.labDuration}h consecutive block)
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium">
                      <span
                        className={
                          sub.priority === 'High'
                            ? 'text-red-700 dark:text-red-400'
                            : sub.priority === 'Medium'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }
                      >
                        {sub.priority}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(sub)}
                        className="p-1.5 text-slate-500 hover:text-[#1D4ED8] dark:hover:text-sky-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                        aria-label={`Edit ${sub.name}`}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(sub)}
                        className="p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors ml-1"
                        aria-label={`Delete ${sub.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Subject Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {editing ? 'Edit Subject Requirements' : 'Register New Subject'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Subject Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Python Programming"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Subject Code *
                </label>
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                  placeholder="e.g. CS501"
                  className={`${inputCls} font-mono uppercase`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Department *
                </label>
                <select
                  required
                  value={form.departmentId}
                  onChange={(e) => setForm((p) => ({ ...p, departmentId: e.target.value }))}
                  className={inputCls}
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} · {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Student Batch *
                </label>
                <select
                  required
                  value={form.batchId}
                  onChange={(e) => setForm((p) => ({ ...p, batchId: e.target.value }))}
                  className={inputCls}
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} (Sem {b.semester})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Semester *
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  required
                  value={form.semester}
                  onChange={(e) => setForm((p) => ({ ...p, semester: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Lecture & Continuous Laboratory Allocation
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Weekly Lecture Hrs
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={form.weeklyLectureHours}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, weeklyLectureHours: Number(e.target.value) }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Weekly Lab Hrs
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={8}
                    value={form.weeklyLabHours}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setForm((p) => ({
                        ...p,
                        weeklyLabHours: val,
                        labDuration: val > 0 ? Math.max(2, p.labDuration || 2) : 0,
                        sessionType:
                          p.weeklyLectureHours > 0 && val > 0
                            ? 'Lecture + Lab'
                            : val > 0
                            ? 'Lab'
                            : 'Lecture',
                        requiredRoomType: val > 0 ? 'Lab' : 'Classroom',
                      }));
                    }}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Consecutive Lab Block
                  </label>
                  <select
                    disabled={form.weeklyLabHours === 0}
                    value={form.labDuration}
                    onChange={(e) => setForm((p) => ({ ...p, labDuration: Number(e.target.value) }))}
                    className={`${inputCls} disabled:opacity-50`}
                  >
                    <option value={0}>None</option>
                    <option value={2}>2 Consecutive Hours</option>
                    <option value={3}>3 Consecutive Hours</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, priority: e.target.value as PriorityLevel }))
                    }
                    className={inputCls}
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Eligible Faculty *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-slate-200 dark:border-slate-700 p-3 max-h-36 overflow-y-auto">
                {faculty.map((f) => {
                  const checked = form.eligibleFacultyIds.includes(f.id);
                  return (
                    <label
                      key={f.id}
                      className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm((p) => ({
                            ...p,
                            eligibleFacultyIds: checked
                              ? p.eligibleFacultyIds.filter((id) => id !== f.id)
                              : [...p.eligibleFacultyIds, f.id],
                          }))
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>
                        {f.name} ({f.facultyCode})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl"
              >
                Save Subject
              </button>
            </div>
          </form>
        </div>
      )}

      <CsvImporterModal
        open={csvOpen}
        entityType="subjects"
        existingKeys={new Set(subjects.map((s) => `${s.code}-${s.batchId}`.toLowerCase()))}
        onClose={() => setCsvOpen(false)}
        onImport={handleCsvImport}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.code} ${deleteTarget?.name}?`}
        description="Removing this subject deletes its weekly lecture and laboratory allocation requirements."
        confirmLabel="Delete Subject"
        destructive
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteSubject(deleteTarget.id);
            addToast({ type: 'info', title: 'Subject Deleted' });
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
