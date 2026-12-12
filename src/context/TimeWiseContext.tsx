import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, checkBackendHealth, setConfiguredApiBaseUrl } from '../services/api.ts';
import { createInitialDemoSnapshot } from '../data/demoData.ts';
import type {
  ActivityItem,
  AppSettings,
  ConflictReport,
  Department,
  Faculty,
  FacultyAvailabilityMap,
  InstitutionalSnapshot,
  NotificationItem,
  RescheduleHistoryEntry,
  Room,
  StudentBatch,
  Subject,
  TimetableGenerationResult,
} from '../types/index.ts';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

interface TimeWiseContextValue {
  departments: Department[];
  batches: StudentBatch[];
  faculty: Faculty[];
  rooms: Room[];
  subjects: Subject[];
  availability: FacultyAvailabilityMap;
  timetable: TimetableGenerationResult | null;
  conflicts: ConflictReport[];
  rescheduleHistory: RescheduleHistoryEntry[];
  activities: ActivityItem[];
  settings: AppSettings;
  notifications: NotificationItem[];
  toasts: ToastMessage[];
  loading: boolean;
  backendStatus: 'connected' | 'offline';
  geminiConfigured: boolean;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  isChatDrawerOpen: boolean;
  setIsChatDrawerOpen: (open: boolean) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  refreshSnapshot: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  pushNotification: (n: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => void;
  markAllNotificationsRead: () => void;
  // Institutional CRUD
  createDepartment: (d: Omit<Department, 'id'>) => Promise<Department>;
  updateDepartment: (id: string, d: Partial<Department>) => Promise<void>;
  deleteDepartment: (id: string) => Promise<void>;
  createBatch: (b: Omit<StudentBatch, 'id'>) => Promise<StudentBatch>;
  updateBatch: (id: string, b: Partial<StudentBatch>) => Promise<void>;
  deleteBatch: (id: string) => Promise<void>;
  createFaculty: (f: Omit<Faculty, 'id'>) => Promise<Faculty>;
  updateFaculty: (id: string, f: Partial<Faculty>) => Promise<void>;
  deleteFaculty: (id: string) => Promise<void>;
  createRoom: (r: Omit<Room, 'id'>) => Promise<Room>;
  updateRoom: (id: string, r: Partial<Room>) => Promise<void>;
  deleteRoom: (id: string) => Promise<void>;
  createSubject: (s: Omit<Subject, 'id'>) => Promise<Subject>;
  updateSubject: (id: string, s: Partial<Subject>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  saveFacultyAvailability: (
    facultyId: string,
    schedule: Record<string, Record<string, boolean>>
  ) => Promise<void>;
  setTimetable: (tt: TimetableGenerationResult | null) => void;
  setConflicts: React.Dispatch<React.SetStateAction<ConflictReport[]>>;
  setRescheduleHistory: React.Dispatch<React.SetStateAction<RescheduleHistoryEntry[]>>;
  updateSettings: (next: Partial<AppSettings>) => Promise<void>;
}

const TimeWiseContext = createContext<TimeWiseContextValue | null>(null);

export function TimeWiseProvider({ children }: { children: React.ReactNode }) {
  const initial = createInitialDemoSnapshot();
  const [departments, setDepartments] = useState<Department[]>(initial.departments);
  const [batches, setBatches] = useState<StudentBatch[]>(initial.batches);
  const [faculty, setFaculty] = useState<Faculty[]>(initial.faculty);
  const [rooms, setRooms] = useState<Room[]>(initial.rooms);
  const [subjects, setSubjects] = useState<Subject[]>(initial.subjects);
  const [availability, setAvailability] = useState<FacultyAvailabilityMap>(initial.availability);
  const [timetable, setTimetable] = useState<TimetableGenerationResult | null>(initial.timetable);
  const [conflicts, setConflicts] = useState<ConflictReport[]>(initial.conflicts);
  const [rescheduleHistory, setRescheduleHistory] = useState<RescheduleHistoryEntry[]>(
    initial.rescheduleHistory
  );
  const [activities, setActivities] = useState<ActivityItem[]>(initial.activities);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);

  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'notif-1',
      title: 'Demo Workspace Ready',
      message: 'CSE Department demo dataset and initial optimal timetable loaded.',
      timestamp: new Date().toISOString(),
      type: 'info',
      read: false,
      link: '/timetable-viewer',
    },
  ]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [backendStatus, setBackendStatus] = useState<'connected' | 'offline'>('connected');
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [isChatDrawerOpen, setIsChatDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('timewise_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('timewise_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushNotification = useCallback(
    (n: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>) => {
      const item: NotificationItem = {
        ...n,
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => [item, ...prev].slice(0, 25));
    },
    []
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const refreshSnapshot = useCallback(async () => {
    setLoading(true);
    try {
      const [health, snapshot] = await Promise.all([
        checkBackendHealth(),
        apiRequest<InstitutionalSnapshot>('/api/snapshot'),
      ]);
      setBackendStatus('connected');
      setGeminiConfigured(Boolean(health.geminiConfigured));
      setDepartments(snapshot.departments);
      setBatches(snapshot.batches);
      setFaculty(snapshot.faculty);
      setRooms(snapshot.rooms);
      setSubjects(snapshot.subjects);
      setAvailability(snapshot.availability);
      setTimetable(snapshot.timetable);
      setConflicts(snapshot.conflicts);
      setRescheduleHistory(snapshot.rescheduleHistory);
      setActivities(snapshot.activities);
      setSettings(snapshot.settings);
    } catch {
      setBackendStatus('offline');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSnapshot();
  }, [refreshSnapshot]);

  const resetDemoData = useCallback(async () => {
    try {
      const snapshot = await apiRequest<InstitutionalSnapshot>('/api/reset-demo', {
        method: 'POST',
      });
      setDepartments(snapshot.departments);
      setBatches(snapshot.batches);
      setFaculty(snapshot.faculty);
      setRooms(snapshot.rooms);
      setSubjects(snapshot.subjects);
      setAvailability(snapshot.availability);
      setTimetable(snapshot.timetable);
      setConflicts(snapshot.conflicts);
      setRescheduleHistory(snapshot.rescheduleHistory);
      setActivities(snapshot.activities);
      setSettings(snapshot.settings);
      addToast({ type: 'info', title: 'Demo Dataset Restored', message: 'All sample institutional data and schedule reset.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Reset Failed', message: err instanceof Error ? err.message : 'Unable to reach backend.' });
    }
  }, [addToast]);

  // CRUD handlers
  const createDepartment = async (d: Omit<Department, 'id'>) => {
    const created = await apiRequest<Department>('/api/departments', {
      method: 'POST',
      body: JSON.stringify(d),
    });
    await refreshSnapshot();
    return created;
  };
  const updateDepartment = async (id: string, d: Partial<Department>) => {
    await apiRequest(`/api/departments/${id}`, { method: 'PUT', body: JSON.stringify(d) });
    await refreshSnapshot();
  };
  const deleteDepartment = async (id: string) => {
    await apiRequest(`/api/departments/${id}`, { method: 'DELETE' });
    await refreshSnapshot();
  };

  const createBatch = async (b: Omit<StudentBatch, 'id'>) => {
    const created = await apiRequest<StudentBatch>('/api/batches', {
      method: 'POST',
      body: JSON.stringify(b),
    });
    await refreshSnapshot();
    return created;
  };
  const updateBatch = async (id: string, b: Partial<StudentBatch>) => {
    await apiRequest(`/api/batches/${id}`, { method: 'PUT', body: JSON.stringify(b) });
    await refreshSnapshot();
  };
  const deleteBatch = async (id: string) => {
    await apiRequest(`/api/batches/${id}`, { method: 'DELETE' });
    await refreshSnapshot();
  };

  const createFaculty = async (f: Omit<Faculty, 'id'>) => {
    const created = await apiRequest<Faculty>('/api/faculty', {
      method: 'POST',
      body: JSON.stringify(f),
    });
    await refreshSnapshot();
    return created;
  };
  const updateFaculty = async (id: string, f: Partial<Faculty>) => {
    await apiRequest(`/api/faculty/${id}`, { method: 'PUT', body: JSON.stringify(f) });
    await refreshSnapshot();
  };
  const deleteFaculty = async (id: string) => {
    await apiRequest(`/api/faculty/${id}`, { method: 'DELETE' });
    await refreshSnapshot();
  };

  const createRoom = async (r: Omit<Room, 'id'>) => {
    const created = await apiRequest<Room>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(r),
    });
    await refreshSnapshot();
    return created;
  };
  const updateRoom = async (id: string, r: Partial<Room>) => {
    await apiRequest(`/api/rooms/${id}`, { method: 'PUT', body: JSON.stringify(r) });
    await refreshSnapshot();
  };
  const deleteRoom = async (id: string) => {
    await apiRequest(`/api/rooms/${id}`, { method: 'DELETE' });
    await refreshSnapshot();
  };

  const createSubject = async (s: Omit<Subject, 'id'>) => {
    const created = await apiRequest<Subject>('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(s),
    });
    await refreshSnapshot();
    return created;
  };
  const updateSubject = async (id: string, s: Partial<Subject>) => {
    await apiRequest(`/api/subjects/${id}`, { method: 'PUT', body: JSON.stringify(s) });
    await refreshSnapshot();
  };
  const deleteSubject = async (id: string) => {
    await apiRequest(`/api/subjects/${id}`, { method: 'DELETE' });
    await refreshSnapshot();
  };

  const saveFacultyAvailability = async (
    facultyId: string,
    schedule: Record<string, Record<string, boolean>>
  ) => {
    const updated = await apiRequest<FacultyAvailabilityMap>('/api/faculty-availability', {
      method: 'POST',
      body: JSON.stringify({ facultyId, schedule }),
    });
    setAvailability(updated);
    pushNotification({
      title: 'Faculty Availability Updated',
      message: `Saved weekly availability grid.`,
      type: 'info',
      link: '/faculty-availability',
    });
    await refreshSnapshot();
  };

  const updateSettings = async (next: Partial<AppSettings>) => {
    if (next.apiBaseUrl !== undefined) {
      setConfiguredApiBaseUrl(next.apiBaseUrl);
    }
    const updated = await apiRequest<AppSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
    setSettings(updated);
    await refreshSnapshot();
  };

  return (
    <TimeWiseContext.Provider
      value={{
        departments,
        batches,
        faculty,
        rooms,
        subjects,
        availability,
        timetable,
        conflicts,
        rescheduleHistory,
        activities,
        settings,
        notifications,
        toasts,
        loading,
        backendStatus,
        geminiConfigured,
        globalSearch,
        setGlobalSearch,
        isChatDrawerOpen,
        setIsChatDrawerOpen,
        theme,
        toggleTheme,
        refreshSnapshot,
        resetDemoData,
        addToast,
        dismissToast,
        pushNotification,
        markAllNotificationsRead,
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
        createSubject,
        updateSubject,
        deleteSubject,
        saveFacultyAvailability,
        setTimetable,
        setConflicts,
        setRescheduleHistory,
        updateSettings,
      }}
    >
      {children}
    </TimeWiseContext.Provider>
  );
}

export function useTimeWise() {
  const ctx = useContext(TimeWiseContext);
  if (!ctx) throw new Error('useTimeWise must be used inside TimeWiseProvider');
  return ctx;
}
