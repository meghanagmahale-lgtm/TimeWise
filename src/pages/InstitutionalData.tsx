import React, { useMemo, useState } from 'react';
import {
  Building2,
  DoorOpen,
  Edit2,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useTimeWise } from '../context/TimeWiseContext.tsx';
import { CsvImporterModal, type CsvImportEntityType } from '../components/common/CsvImporterModal.tsx';
import { ConfirmModal } from '../components/common/ConfirmModal.tsx';
import type { Department, Faculty, Room, RoomType, StudentBatch } from '../types/index.ts';

type TabId = 'departments' | 'batches' | 'faculty' | 'rooms';

export function InstitutionalData() {
  const {
    departments,
    batches,
    faculty,
    rooms,
    subjects,
    settings,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    createBatch,
    updateBatch,
    deleteBatch,
    createFaculty,
    updateFaculty,
    deleteFaculty,
    createRoom,
    updateRoom,
    deleteRoom,
    addToast,
  } = useTimeWise();

  const [activeTab, setActiveTab] = useState<TabId>('departments');
  const [search, setSearch] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterSem, setFilterSem] = useState('');
  const [filterRoomType, setFilterRoomType] = useState('');
  const [filterMinCapacity, setFilterMinCapacity] = useState('');

  const [deptModal, setDeptModal] = useState<{ open: boolean; editing: Department | null }>({
    open: false,
    editing: null,
  });
  const [batchModal, setBatchModal] = useState<{ open: boolean; editing: StudentBatch | null }>({
    open: false,
    editing: null,
  });
  const [facultyModal, setFacultyModal] = useState<{ open: boolean; editing: Faculty | null }>({
    open: false,
    editing: null,
  });
  const [roomModal, setRoomModal] = useState<{ open: boolean; editing: Room | null }>({
    open: false,
    editing: null,
  });
  const [csvModal, setCsvModal] = useState<{ open: boolean; type: CsvImportEntityType }>({
    open: false,
    type: 'departments',
  });
  const [deleteTarget, setDeleteTarget] = useState<{
    type: TabId;
    id: string;
    name: string;
  } | null>(null);

  const [deptForm, setDeptForm] = useState({ name: '', code: '', description: '' });
  const [batchForm, setBatchForm] = useState({
    name: '',
    departmentId: '',
    semester: 5,
    strength: 60,
    academicYear: settings.academicYear,
  });
  const [facForm, setFacForm] = useState({
    name: '',
    facultyCode: '',
    departmentId: '',
    designation: 'Assistant Professor',
    email: '',
    qualifiedSubjectIds: [] as string[],
  });
  const [roomForm, setRoomForm] = useState({
    name: '',
    type: 'Classroom' as RoomType,
    capacity: 60,
    building: 'Academic Block A',
    facilitiesText: '',
    isAvailable: true,
  });

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filteredDepartments = useMemo(() => {
    const q = search.toLowerCase();
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
    );
  }, [departments, search]);

  const filteredBatches = useMemo(() => {
    const q = search.toLowerCase();
    return batches.filter((b) => {
      if (filterDept && b.departmentId !== filterDept) return false;
      if (filterSem && String(b.semester) !== filterSem) return false;
      return b.name.toLowerCase().includes(q);
    });
  }, [batches, search, filterDept, filterSem]);

  const filteredFaculty = useMemo(() => {
    const q = search.toLowerCase();
    return faculty.filter((f) => {
      if (filterDept && f.departmentId !== filterDept) return false;
      return (
        f.name.toLowerCase().includes(q) ||
        f.facultyCode.toLowerCase().includes(q) ||
        f.designation.toLowerCase().includes(q)
      );
    });
  }, [faculty, search, filterDept]);

  const filteredRooms = useMemo(() => {
    const q = search.toLowerCase();
    const minCap = Number(filterMinCapacity) || 0;
    return rooms.filter((r) => {
      if (filterRoomType && r.type !== filterRoomType) return false;
      if (minCap > 0 && r.capacity < minCap) return false;
      return r.name.toLowerCase().includes(q) || r.building.toLowerCase().includes(q);
    });
  }, [rooms, search, filterRoomType, filterMinCapacity]);

  const existingKeys = useMemo(() => {
    if (csvModal.type === 'departments') return new Set(departments.map((d) => d.code.toLowerCase()));
    if (csvModal.type === 'batches') return new Set(batches.map((b) => b.name.toLowerCase()));
    if (csvModal.type === 'faculty') return new Set(faculty.map((f) => f.facultyCode.toLowerCase()));
    return new Set(rooms.map((r) => r.name.toLowerCase()));
  }, [csvModal.type, departments, batches, faculty, rooms]);

  const handleOpenAdd = () => {
    if (activeTab === 'departments') {
      setDeptForm({ name: '', code: '', description: '' });
      setDeptModal({ open: true, editing: null });
    } else if (activeTab === 'batches') {
      setBatchForm({
        name: '',
        departmentId: departments[0]?.id ?? '',
        semester: 5,
        strength: 60,
        academicYear: settings.academicYear,
      });
      setBatchModal({ open: true, editing: null });
    } else if (activeTab === 'faculty') {
      setFacForm({
        name: '',
        facultyCode: '',
        departmentId: departments[0]?.id ?? '',
        designation: 'Assistant Professor',
        email: '',
        qualifiedSubjectIds: [],
      });
      setFacultyModal({ open: true, editing: null });
    } else {
      setRoomForm({
        name: '',
        type: 'Classroom',
        capacity: 60,
        building: 'Academic Block A',
        facilitiesText: '',
        isAvailable: true,
      });
      setRoomModal({ open: true, editing: null });
    }
  };

  const handleCsvImport = async (rows: Record<string, string>[]) => {
    let imported = 0;
    let failed = 0;
    for (const row of rows) {
      try {
        if (csvModal.type === 'departments') {
          await createDepartment({
            name: row.name,
            code: row.code,
            description: row.description || '',
          });
        } else if (csvModal.type === 'batches') {
          const dept =
            departments.find((d) => d.code.toLowerCase() === row.departmentCode?.toLowerCase()) ??
            departments[0];
          await createBatch({
            name: row.name,
            departmentId: dept?.id ?? '',
            semester: Number(row.semester) || 1,
            strength: Number(row.strength) || 40,
            academicYear: row.academicYear || settings.academicYear,
          });
        } else if (csvModal.type === 'faculty') {
          const dept =
            departments.find((d) => d.code.toLowerCase() === row.departmentCode?.toLowerCase()) ??
            departments[0];
          await createFaculty({
            name: row.name,
            facultyCode: row.facultyCode,
            departmentId: dept?.id ?? '',
            designation: row.designation || 'Assistant Professor',
            email: row.email || '',
            qualifiedSubjectIds: [],
          });
        } else if (csvModal.type === 'rooms') {
          await createRoom({
            name: row.name,
            type: row.type.toLowerCase() === 'lab' ? 'Lab' : 'Classroom',
            capacity: Number(row.capacity) || 40,
            building: row.building || 'Main Block',
            facilities: row.facilities ? row.facilities.split(';').map((s) => s.trim()).filter(Boolean) : [],
            isAvailable: true,
          });
        }
        imported++;
      } catch {
        failed++;
      }
    }
    return { imported, failed };
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'departments') await deleteDepartment(deleteTarget.id);
      if (deleteTarget.type === 'batches') await deleteBatch(deleteTarget.id);
      if (deleteTarget.type === 'faculty') await deleteFaculty(deleteTarget.id);
      if (deleteTarget.type === 'rooms') await deleteRoom(deleteTarget.id);
      addToast({ type: 'info', title: 'Record Deleted', message: `${deleteTarget.name} removed.` });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Delete Failed',
        message: err instanceof Error ? err.message : 'Unable to delete record.',
      });
    } finally {
      setDeleteTarget(null);
    }
  };

  const tabs: { id: TabId; label: string; count: number; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'departments', label: 'Departments', count: departments.length, icon: Building2 },
    { id: 'batches', label: 'Student Batches', count: batches.length, icon: Users },
    { id: 'faculty', label: 'Faculty', count: faculty.length, icon: Users },
    { id: 'rooms', label: 'Classrooms & Labs', count: rooms.length, icon: DoorOpen },
  ];

  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500';

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0A1628] dark:text-white">
              Institutional Resource Registry
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage departments, student batches, qualified faculty, and classrooms/laboratories. Sample DEMO DATA is fully editable.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCsvModal({ open: true, type: activeTab })}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#1D4ED8] dark:text-sky-400" />
              CSV Import
            </button>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl shadow-xs transition-all whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Add {activeTab === 'departments' ? 'Department' : activeTab === 'batches' ? 'Batch' : activeTab === 'faculty' ? 'Faculty' : 'Room'}
            </button>
          </div>
        </div>

        {/* Segmented tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl w-fit">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setSearch('');
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-[#0A1628] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active ? 'text-[#1D4ED8] dark:text-sky-400' : 'text-slate-400'
                  }`}
                />
                <span>{t.label}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">{t.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${activeTab}...`}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        {(activeTab === 'batches' || activeTab === 'faculty') && (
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
        )}

        {activeTab === 'batches' && (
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
        )}

        {activeTab === 'rooms' && (
          <>
            <select
              value={filterRoomType}
              onChange={(e) => setFilterRoomType(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:border-blue-500"
            >
              <option value="">All Room Types</option>
              <option value="Classroom">Classroom</option>
              <option value="Lab">Lab</option>
            </select>
            <input
              type="number"
              min={0}
              value={filterMinCapacity}
              onChange={(e) => setFilterMinCapacity(e.target.value)}
              placeholder="Min capacity"
              className="w-36 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
            />
          </>
        )}
      </div>

      {/* Data Tables */}
      <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
        {activeTab === 'departments' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Code</th>
                  <th className="px-5 py-3 font-semibold">Department Name</th>
                  <th className="px-5 py-3 font-semibold">Description</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredDepartments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-500">
                      No departments match your search.
                    </td>
                  </tr>
                ) : (
                  filteredDepartments.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-mono font-semibold text-[#1D4ED8] dark:text-sky-400">
                        {d.code}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#0A1628] dark:text-white">
                        {d.name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400 max-w-md">
                        {d.description || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setDeptForm({ name: d.name, code: d.code, description: d.description });
                            setDeptModal({ open: true, editing: d });
                          }}
                          className="p-1.5 text-slate-500 hover:text-[#1D4ED8] dark:hover:text-sky-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                          aria-label={`Edit ${d.name}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'departments', id: d.id, name: d.name })}
                          className="p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors ml-1"
                          aria-label={`Delete ${d.name}`}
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
        )}

        {activeTab === 'batches' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Batch Name</th>
                  <th className="px-5 py-3 font-semibold">Department</th>
                  <th className="px-5 py-3 font-semibold">Semester</th>
                  <th className="px-5 py-3 font-semibold text-right">Strength</th>
                  <th className="px-5 py-3 font-semibold">Academic Year</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                      No student batches found.
                    </td>
                  </tr>
                ) : (
                  filteredBatches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-semibold text-[#0A1628] dark:text-white">
                        {b.name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                        {deptMap.get(b.departmentId)?.name ?? '—'}
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        Sem {b.semester}
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-right text-[#0A1628] dark:text-white font-medium">
                        {b.strength}
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {b.academicYear}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setBatchForm({
                              name: b.name,
                              departmentId: b.departmentId,
                              semester: b.semester,
                              strength: b.strength,
                              academicYear: b.academicYear,
                            });
                            setBatchModal({ open: true, editing: b });
                          }}
                          className="p-1.5 text-slate-500 hover:text-[#1D4ED8] dark:hover:text-sky-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                          aria-label={`Edit ${b.name}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'batches', id: b.id, name: b.name })}
                          className="p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors ml-1"
                          aria-label={`Delete ${b.name}`}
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
        )}

        {activeTab === 'faculty' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Faculty ID</th>
                  <th className="px-5 py-3 font-semibold">Name & Email</th>
                  <th className="px-5 py-3 font-semibold">Department</th>
                  <th className="px-5 py-3 font-semibold">Designation</th>
                  <th className="px-5 py-3 font-semibold">Qualified Subjects</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFaculty.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                      No faculty records match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredFaculty.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1D4ED8] dark:text-sky-400">
                        {f.facultyCode}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#0A1628] dark:text-white">{f.name}</div>
                        {f.email && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">{f.email}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                        {deptMap.get(f.departmentId)?.code ?? '—'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                        {f.designation}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400 max-w-xs">
                        {f.qualifiedSubjectIds.length > 0
                          ? Array.from(
                              new Set(
                                f.qualifiedSubjectIds
                                  .map((id) => subjectMap.get(id)?.name)
                                  .filter(Boolean)
                              )
                            ).join(' · ')
                          : 'Assigned via Subject Eligibility'}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setFacForm({
                              name: f.name,
                              facultyCode: f.facultyCode,
                              departmentId: f.departmentId,
                              designation: f.designation,
                              email: f.email || '',
                              qualifiedSubjectIds: f.qualifiedSubjectIds,
                            });
                            setFacultyModal({ open: true, editing: f });
                          }}
                          className="p-1.5 text-slate-500 hover:text-[#1D4ED8] dark:hover:text-sky-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                          aria-label={`Edit ${f.name}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'faculty', id: f.id, name: f.name })}
                          className="p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors ml-1"
                          aria-label={`Delete ${f.name}`}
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
        )}

        {activeTab === 'rooms' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Room Name</th>
                  <th className="px-5 py-3 font-semibold">Type</th>
                  <th className="px-5 py-3 font-semibold text-right">Capacity</th>
                  <th className="px-5 py-3 font-semibold">Building</th>
                  <th className="px-5 py-3 font-semibold">Facilities</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRooms.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                      No classrooms or laboratories match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredRooms.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-semibold text-[#0A1628] dark:text-white">
                        {r.name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">{r.type}</td>
                      <td className="px-5 py-3.5 font-mono tabular-nums text-right font-medium text-[#0A1628] dark:text-white">
                        {r.capacity}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400">{r.building}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                        {r.facilities.length > 0 ? r.facilities.join(' · ') : 'Standard'}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium">
                        {r.isAvailable ? (
                          <span className="text-emerald-700 dark:text-emerald-400">Available</span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400">Unavailable</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setRoomForm({
                              name: r.name,
                              type: r.type,
                              capacity: r.capacity,
                              building: r.building,
                              facilitiesText: r.facilities.join(', '),
                              isAvailable: r.isAvailable,
                            });
                            setRoomModal({ open: true, editing: r });
                          }}
                          className="p-1.5 text-slate-500 hover:text-[#1D4ED8] dark:hover:text-sky-400 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                          aria-label={`Edit ${r.name}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'rooms', id: r.id, name: r.name })}
                          className="p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors ml-1"
                          aria-label={`Delete ${r.name}`}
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
        )}
      </div>

      {/* Department Modal */}
      {deptModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!deptForm.name.trim() || !deptForm.code.trim()) return;
              if (deptModal.editing) {
                await updateDepartment(deptModal.editing.id, deptForm);
                addToast({ type: 'success', title: 'Department Updated' });
              } else {
                await createDepartment(deptForm);
                addToast({ type: 'success', title: 'Department Added' });
              }
              setDeptModal({ open: false, editing: null });
            }}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {deptModal.editing ? 'Edit Department' : 'Add Department'}
              </h3>
              <button
                type="button"
                onClick={() => setDeptModal({ open: false, editing: null })}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Department Name *
              </label>
              <input
                required
                value={deptForm.name}
                onChange={(e) => setDeptForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Computer Science and Engineering"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Department Code *
              </label>
              <input
                required
                value={deptForm.code}
                onChange={(e) => setDeptForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="e.g. CSE"
                className={`${inputCls} font-mono uppercase`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={deptForm.description}
                onChange={(e) => setDeptForm((p) => ({ ...p, description: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeptModal({ open: false, editing: null })}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl"
              >
                Save Department
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Batch Modal */}
      {batchModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (batchModal.editing) {
                await updateBatch(batchModal.editing.id, batchForm);
                addToast({ type: 'success', title: 'Batch Updated' });
              } else {
                await createBatch(batchForm);
                addToast({ type: 'success', title: 'Student Batch Added' });
              }
              setBatchModal({ open: false, editing: null });
            }}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {batchModal.editing ? 'Edit Student Batch' : 'Add Student Batch'}
              </h3>
              <button
                type="button"
                onClick={() => setBatchModal({ open: false, editing: null })}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Batch Name *
              </label>
              <input
                required
                value={batchForm.name}
                onChange={(e) => setBatchForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. CSE-A"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Department *
              </label>
              <select
                required
                value={batchForm.departmentId}
                onChange={(e) => setBatchForm((p) => ({ ...p, departmentId: e.target.value }))}
                className={inputCls}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Semester *
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  required
                  value={batchForm.semester}
                  onChange={(e) => setBatchForm((p) => ({ ...p, semester: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Student Strength *
                </label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  required
                  value={batchForm.strength}
                  onChange={(e) => setBatchForm((p) => ({ ...p, strength: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Academic Year *
              </label>
              <input
                required
                value={batchForm.academicYear}
                onChange={(e) => setBatchForm((p) => ({ ...p, academicYear: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBatchModal({ open: false, editing: null })}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl"
              >
                Save Batch
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Faculty Modal */}
      {facultyModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (facultyModal.editing) {
                await updateFaculty(facultyModal.editing.id, facForm);
                addToast({ type: 'success', title: 'Faculty Updated' });
              } else {
                await createFaculty(facForm);
                addToast({ type: 'success', title: 'Faculty Added' });
              }
              setFacultyModal({ open: false, editing: null });
            }}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {facultyModal.editing ? 'Edit Faculty Member' : 'Add Faculty Member'}
              </h3>
              <button
                type="button"
                onClick={() => setFacultyModal({ open: false, editing: null })}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  required
                  value={facForm.name}
                  onChange={(e) => setFacForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Dr. Priya"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Faculty ID *
                </label>
                <input
                  required
                  value={facForm.facultyCode}
                  onChange={(e) => setFacForm((p) => ({ ...p, facultyCode: e.target.value }))}
                  placeholder="e.g. CSE-F05"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Department *
                </label>
                <select
                  required
                  value={facForm.departmentId}
                  onChange={(e) => setFacForm((p) => ({ ...p, departmentId: e.target.value }))}
                  className={inputCls}
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Designation *
                </label>
                <select
                  value={facForm.designation}
                  onChange={(e) => setFacForm((p) => ({ ...p, designation: e.target.value }))}
                  className={inputCls}
                >
                  <option value="Professor">Professor</option>
                  <option value="Associate Professor">Associate Professor</option>
                  <option value="Assistant Professor">Assistant Professor</option>
                  <option value="Lecturer">Lecturer</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email (optional)
              </label>
              <input
                type="email"
                value={facForm.email}
                onChange={(e) => setFacForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="faculty@university.edu"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Qualified Subjects
              </label>
              <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {subjects.map((sub) => {
                  const checked = facForm.qualifiedSubjectIds.includes(sub.id);
                  return (
                    <label
                      key={sub.id}
                      className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer py-1 px-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setFacForm((p) => ({
                            ...p,
                            qualifiedSubjectIds: checked
                              ? p.qualifiedSubjectIds.filter((id) => id !== sub.id)
                              : [...p.qualifiedSubjectIds, sub.id],
                          }))
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="truncate">
                        {sub.code} · {sub.name}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFacultyModal({ open: false, editing: null })}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl"
              >
                Save Faculty
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Room Modal */}
      {roomModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const payload = {
                name: roomForm.name,
                type: roomForm.type,
                capacity: Number(roomForm.capacity),
                building: roomForm.building,
                facilities: roomForm.facilitiesText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                isAvailable: roomForm.isAvailable,
              };
              if (roomModal.editing) {
                await updateRoom(roomModal.editing.id, payload);
                addToast({ type: 'success', title: 'Room Updated' });
              } else {
                await createRoom(payload);
                addToast({ type: 'success', title: 'Room Added' });
              }
              setRoomModal({ open: false, editing: null });
            }}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {roomModal.editing ? 'Edit Room / Laboratory' : 'Add Classroom / Laboratory'}
              </h3>
              <button
                type="button"
                onClick={() => setRoomModal({ open: false, editing: null })}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Room Name / No *
                </label>
                <input
                  required
                  value={roomForm.name}
                  onChange={(e) => setRoomForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Room 101"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Room Type *
                </label>
                <select
                  value={roomForm.type}
                  onChange={(e) => setRoomForm((p) => ({ ...p, type: e.target.value as RoomType }))}
                  className={inputCls}
                >
                  <option value="Classroom">Classroom</option>
                  <option value="Lab">Lab</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Capacity *
                </label>
                <input
                  type="number"
                  min={5}
                  max={500}
                  required
                  value={roomForm.capacity}
                  onChange={(e) => setRoomForm((p) => ({ ...p, capacity: Number(e.target.value) }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Building *
                </label>
                <input
                  required
                  value={roomForm.building}
                  onChange={(e) => setRoomForm((p) => ({ ...p, building: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Facilities (comma separated)
              </label>
              <input
                value={roomForm.facilitiesText}
                onChange={(e) => setRoomForm((p) => ({ ...p, facilitiesText: e.target.value }))}
                placeholder="Projector, Smart Board, 60 Workstations"
                className={inputCls}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={roomForm.isAvailable}
                onChange={(e) => setRoomForm((p) => ({ ...p, isAvailable: e.target.checked }))}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Available for scheduling</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoomModal({ open: false, editing: null })}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] rounded-xl"
              >
                Save Room
              </button>
            </div>
          </form>
        </div>
      )}

      <CsvImporterModal
        open={csvModal.open}
        entityType={csvModal.type}
        existingKeys={existingKeys}
        onClose={() => setCsvModal((p) => ({ ...p, open: false }))}
        onImport={handleCsvImport}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name}?`}
        description="This will remove the record from the institutional repository and may affect future timetable generation."
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
