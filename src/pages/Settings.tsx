import React, { useState } from 'react';
import { CheckCircle2, Moon, RefreshCw, RotateCcw, Save, Server, Sun } from 'lucide-react';
import { useTimeWise } from '../context/TimeWiseContext.tsx';
import { ALL_DAYS } from '../data/demoData.ts';
import { checkBackendHealth } from '../services/api.ts';
import { ConfirmModal } from '../components/common/ConfirmModal.tsx';
import type { DayName } from '../types/index.ts';

export function Settings() {
  const {
    settings,
    backendStatus,
    geminiConfigured,
    theme,
    toggleTheme,
    updateSettings,
    resetDemoData,
    addToast,
  } = useTimeWise();

  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const toggleDay = (day: DayName) => {
    setForm((prev) => {
      const exists = prev.workingDays.includes(day);
      const next = exists
        ? prev.workingDays.filter((d) => d !== day)
        : ALL_DAYS.filter((d) => d === day || prev.workingDays.includes(d));
      return { ...prev, workingDays: next };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(form);
      addToast({
        type: 'success',
        title: 'Settings Saved',
        message: 'Institutional and scheduling preferences updated.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    try {
      await updateSettings({ apiBaseUrl: form.apiBaseUrl });
      const health = await checkBackendHealth();
      addToast({
        type: 'success',
        title: 'Backend Connected',
        message: `${health.engine || 'API Server'} responded (${health.status}).`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Backend Unreachable',
        message:
          err instanceof Error
            ? err.message
            : 'Could not reach the configured backend URL. Leave blank to use built-in TimeWise backend.',
      });
    } finally {
      setTestingConn(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500';

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* Appearance */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#0A1628] dark:text-white">
            Interface Appearance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Switch between clean Light Mode and Deep Navy Dark Mode
          </p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {theme === 'light' ? (
            <>
              <Moon className="h-4 w-4 text-[#1D4ED8]" />
              Enable Dark Mode
            </>
          ) : (
            <>
              <Sun className="h-4 w-4 text-sky-400" />
              Switch to Light Mode
            </>
          )}
        </button>
      </section>

      {/* Institution & Academic Calendar */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0A1628] dark:text-white">
              Institution & Academic Calendar
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure institutional metadata, working days, and default room capacities
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Dataset
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Institution Name
            </label>
            <input
              required
              value={form.institutionName}
              onChange={(e) => setForm((p) => ({ ...p, institutionName: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Academic Year
            </label>
            <input
              required
              value={form.academicYear}
              onChange={(e) => setForm((p) => ({ ...p, academicYear: e.target.value }))}
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Working Days
          </label>
          <div className="flex flex-wrap gap-2">
            {ALL_DAYS.map((day) => {
              const active = form.workingDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-[#1D4ED8] dark:text-sky-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Default Classroom Capacity
            </label>
            <input
              type="number"
              min={10}
              max={300}
              value={form.defaultClassroomCapacity}
              onChange={(e) =>
                setForm((p) => ({ ...p, defaultClassroomCapacity: Number(e.target.value) }))
              }
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Default Laboratory Capacity
            </label>
            <input
              type="number"
              min={10}
              max={200}
              value={form.defaultLabCapacity}
              onChange={(e) =>
                setForm((p) => ({ ...p, defaultLabCapacity: Number(e.target.value) }))
              }
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>
      </section>

      {/* Scheduling & Notification Preferences */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-6 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-[#0A1628] dark:text-white">
          Scheduling & Notification Preferences
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Default Soft Optimization
            </div>
            {[
              { key: 'reduceIdleGaps', label: 'Reduce idle gaps between classes' },
              { key: 'avoidConsecutiveHours', label: 'Avoid excessive consecutive faculty hours' },
              { key: 'improveRoomUtilization', label: 'Optimize room capacity matching' },
              { key: 'balanceFacultyWorkload', label: 'Balance faculty teaching workload' },
              { key: 'minimizeRescheduleDisruption', label: 'Minimize rescheduling disruption' },
            ].map((item) => {
              const k = item.key as keyof typeof form.optimization;
              return (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer py-1"
                >
                  <input
                    type="checkbox"
                    checked={form.optimization[k]}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        optimization: { ...p.optimization, [k]: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Notification Alerts
            </div>
            {[
              { key: 'onGeneration', label: 'Notify on timetable generation completion' },
              { key: 'onConflict', label: 'Notify when new scheduling conflicts are detected' },
              { key: 'onReschedule', label: 'Notify when rescheduling confirmations occur' },
            ].map((item) => {
              const k = item.key as keyof typeof form.notifications;
              return (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer py-1"
                >
                  <input
                    type="checkbox"
                    checked={form.notifications[k]}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        notifications: { ...p.notifications, [k]: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      </section>

      {/* Backend API & FastAPI Integration */}
      <section className="rounded-2xl bg-white dark:bg-[#0B1526] border border-slate-200/80 dark:border-slate-800/80 p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-[#1D4ED8] dark:text-sky-400" />
            <div>
              <h2 className="text-base font-bold text-[#0A1628] dark:text-white">
                Backend API & FastAPI Connection
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Leave empty to use the built-in TimeWise CSP server, or point to a Python FastAPI URL (e.g. http://localhost:8000).
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              backendStatus === 'connected'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {backendStatus === 'connected' ? 'API Connected' : 'API Offline'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={form.apiBaseUrl}
            onChange={(e) => setForm((p) => ({ ...p, apiBaseUrl: e.target.value }))}
            placeholder="Default: Built-in /api (or enter https://your-fastapi-server)"
            className={`${inputCls} flex-1 font-mono`}
          />
          <button
            type="button"
            disabled={testingConn}
            onClick={handleTestConnection}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${testingConn ? 'animate-spin' : ''}`} />
            Test Connection
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          AI Assistant Status:{' '}
          <strong className="text-slate-700 dark:text-slate-200">
            {geminiConfigured
              ? 'Live AI Model Active'
              : 'DEMO MODE (grounded local query engine; configure GEMINI_API_KEY in Secrets to enable live AI)'}
          </strong>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] hover:from-[#1E40AF] hover:to-[#0EA5E9] disabled:opacity-50 rounded-xl shadow-xs transition-all"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      <ConfirmModal
        open={resetModalOpen}
        title="Restore Demo Dataset?"
        description="This will reset all departments, batches, faculty, rooms, subjects, availability, and timetable state back to the initial CSE Demo Dataset."
        confirmLabel="Restore Demo Data"
        onConfirm={async () => {
          setResetModalOpen(false);
          await resetDemoData();
        }}
        onCancel={() => setResetModalOpen(false)}
      />
    </form>
  );
}
