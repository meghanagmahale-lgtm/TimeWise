import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Eraser, RotateCcw, Save, Search } from 'lucide-react';
import { useTimeWise } from '../context/TimeWiseContext.tsx';
import type { DayName } from '../types/index.ts';

export function FacultyAvailability() {
  const { faculty, availability, settings, saveFacultyAvailability, addToast } = useTimeWise();
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>(faculty[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Record<DayName, Record<string, boolean>>>(
    {} as Record<DayName, Record<string, boolean>>
  );
  const [copySourceDay, setCopySourceDay] = useState<DayName>('Monday');
  const [copyTargetDay, setCopyTargetDay] = useState<DayName>('Tuesday');
  const [clearTargetDay, setClearTargetDay] = useState<DayName>('Saturday');
  const [saving, setSaving] = useState(false);

  const activeFaculty = useMemo(
    () => faculty.find((f) => f.id === selectedFacultyId) ?? faculty[0],
    [faculty, selectedFacultyId]
  );

  useEffect(() => {
    if (!activeFaculty) return;
    const base = availability[activeFaculty.id] ?? {};
    const cloned = {} as Record<DayName, Record<string, boolean>>;
    for (const day of settings.workingDays) {
      cloned[day] = {};
      for (const slot of settings.timeSlots) {
        cloned[day][slot] = base[day]?.[slot] !== false;
      }
    }
    setDraft(cloned);
  }, [activeFaculty, availability, settings.workingDays, settings.timeSlots]);

  const filteredFaculty = useMemo(() => {
    const q = search.toLowerCase();
    return faculty.filter(
      (f) => f.name.toLowerCase().includes(q) || f.facultyCode.toLowerCase().includes(q)
    );
  }, [faculty, search]);

  const totalAvailableHours = useMemo(() => {
    let count = 0;
    for (const day of settings.workingDays) {
      for (const slot of settings.timeSlots) {
        if (draft[day]?.[slot] !== false) count++;
      }
    }
    return count;
  }, [draft, settings.workingDays, settings.timeSlots]);

  const totalPossibleHours = settings.workingDays.length * settings.timeSlots.length;

  const toggleSlot = (day: DayName, slot: string) => {
    setDraft((prev) => ({
      ...prev,
      [day]: {
        ...(prev[day] ?? {}),
        [slot]: !(prev[day]?.[slot] !== false),
      },
    }));
  };

  const handleCopyDay = () => {
    setDraft((prev) => ({
      ...prev,
      [copyTargetDay]: { ...(prev[copySourceDay] ?? {}) },
    }));
    addToast({
      type: 'info',
      title: 'Day Schedule Copied',
      message: `Copied ${copySourceDay} availability to ${copyTargetDay}. Click Save Availability to apply.`,
    });
  };

  const handleClearDay = () => {
    setDraft((prev) => {
      const nextDay: Record<string, boolean> = {};
      for (const sl of settings.timeSlots) nextDay[sl] = false;
      return { ...prev, [clearTargetDay]: nextDay };
    });
  };

  const handleReset = () => {
    if (!activeFaculty) return;
    const base = availability[activeFaculty.id] ?? {};
    const cloned = {} as Record<DayName, Record<string, boolean>>;
    for (const day of settings.workingDays) {
      cloned[day] = {};
      for (const slot of settings.timeSlots) {
        cloned[day][slot] = base[day]?.[slot] !== false;
      }
    }
    setDraft(cloned);
    addToast({ type: 'info', title: 'Draft Reset', message: 'Reverted unsaved availability edits.' });
  };

  const handleSave = async () => {
    if (!activeFaculty) return;
    setSaving(true);
    try {
      await saveFacultyAvailability(activeFaculty.id, draft);
      addToast({
        type: 'success',
        title: 'Availability Saved',
        message: `Updated weekly availability for ${activeFaculty.name} (${totalAvailableHours}h).`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Unable to save availability.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Faculty Directory */}
      <div className="lg:col-span-4 xl:col-span-3 rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs flex flex-col gap-3 h-fit">
        <div>
          <h2 className="text-base font-semibold text-[#0A1628] dark:text-white">Faculty Members</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select a faculty member to configure weekly slots
          </p>
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search faculty..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[480px] overflow-y-auto">
          {filteredFaculty.map((f) => {
            const isSelected = activeFaculty?.id === f.id;
            let hrs = 0;
            for (const day of settings.workingDays) {
              for (const slot of settings.timeSlots) {
                if (availability[f.id]?.[day]?.[slot] !== false) hrs++;
              }
            }
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFacultyId(f.id)}
                className={`w-full py-3 px-3 rounded-xl text-left transition-colors flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#1D4ED8]/10 to-[#0EA5E9]/10 text-[#1D4ED8] dark:text-sky-300'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{f.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {f.facultyCode} · {f.designation}
                  </div>
                </div>
                <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                  {hrs}h
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Availability Matrix */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Weekly Availability Grid · {activeFaculty?.facultyCode}
            </div>
            <h3 className="text-lg font-bold text-[#0A1628] dark:text-white">
              {activeFaculty?.name ?? 'Select Faculty'}
            </h3>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              Total Available Hours:{' '}
              <strong className="text-[#1D4ED8] dark:text-sky-400 font-mono">
                {totalAvailableHours} / {totalPossibleHours} hrs
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              disabled={saving || !activeFaculty}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] disabled:opacity-50 rounded-xl shadow-xs transition-all"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Availability'}
            </button>
          </div>
        </div>

        {/* Utility Toolbar: Copy Day / Clear Day */}
        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">Copy from</span>
            <select
              value={copySourceDay}
              onChange={(e) => setCopySourceDay(e.target.value as DayName)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
            >
              {settings.workingDays.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <span className="text-slate-500">to</span>
            <select
              value={copyTargetDay}
              onChange={(e) => setCopyTargetDay(e.target.value as DayName)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
            >
              {settings.workingDays.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleCopyDay}
              className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-[#1D4ED8] dark:text-sky-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-xl transition-colors"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Day
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <select
              value={clearTargetDay}
              onChange={(e) => setClearTargetDay(e.target.value as DayName)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
            >
              {settings.workingDays.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleClearDay}
              className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-xl transition-colors"
            >
              <Eraser className="h-3.5 w-3.5" />
              Clear Day
            </button>
          </div>
        </div>

        {/* Interactive Weekly Grid */}
        <div className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                <th className="px-4 py-3 font-semibold min-w-[120px]">Time Slot</th>
                {settings.workingDays.map((day) => (
                  <th key={day} className="px-3 py-3 font-semibold text-center min-w-[115px]">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {settings.timeSlots.map((slot) => (
                <tr key={slot}>
                  <td className="px-4 py-3 font-mono font-medium text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap bg-slate-50/40 dark:bg-slate-900/40">
                    {slot}
                  </td>
                  {settings.workingDays.map((day) => {
                    const isAvail = draft[day]?.[slot] !== false;
                    return (
                      <td key={day} className="p-1.5">
                        <button
                          type="button"
                          onClick={() => toggleSlot(day, slot)}
                          className={`w-full py-2.5 px-2 rounded-xl font-medium border transition-colors flex items-center justify-center gap-1.5 ${
                            isAvail
                              ? 'bg-blue-50/80 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-[#1D4ED8] dark:text-sky-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/50'
                              : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isAvail ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-sky-400" />
                              <span>Available</span>
                            </>
                          ) : (
                            <span>Unavailable</span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
