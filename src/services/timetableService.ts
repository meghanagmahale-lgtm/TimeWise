import { apiRequest, getConfiguredApiBaseUrl } from './api.ts';
import type {
  ConstraintReport,
  TimetableGenerationRequest,
  TimetableGenerationResult,
  TimetableSession,
} from '../types/index.ts';

export const timetableService = {
  generate: (payload: TimetableGenerationRequest) =>
    apiRequest<TimetableGenerationResult>('/api/timetable/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCurrent: () => apiRequest<TimetableGenerationResult | null>('/api/timetable'),

  getById: (id: string) => apiRequest<TimetableGenerationResult>(`/api/timetable/${id}`),

  validate: (sessions?: TimetableSession[]) =>
    apiRequest<ConstraintReport>('/api/validate-timetable', {
      method: 'POST',
      body: JSON.stringify({ timetable:sessions || [] }),
    }),

  updateSession: (id: string, updates: Partial<TimetableSession>) =>
    apiRequest<{ session: TimetableSession; timetable: TimetableGenerationResult }>(
      `/api/timetable/session/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(updates),
      }
    ),

  getExportUrl: (
    format: 'csv' | 'ics' | 'pdf',
    filters?: { batchId?: string; facultyId?: string; roomId?: string }
  ) => {
    const base = getConfiguredApiBaseUrl();
    const params = new URLSearchParams();
    if (filters?.batchId) params.set('batchId', filters.batchId);
    if (filters?.facultyId) params.set('facultyId', filters.facultyId);
    if (filters?.roomId) params.set('roomId', filters.roomId);
    const qs = params.toString();
    return `${base}/api/export/${format}${qs ? `?${qs}` : ''}`;
  },
};
