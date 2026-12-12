import { apiRequest } from './api.ts';
import type {
  ConflictReport,
  ConstraintReport,
  RescheduleHistoryEntry,
  RescheduleSuggestion,
  TimetableGenerationResult,
  TimetableSession,
} from '../types/index.ts';

export const conflictService = {
  list: () => apiRequest<ConflictReport[]>('/api/conflicts'),

  report: (payload: Omit<ConflictReport, 'id' | 'status' | 'createdAt'>) =>
    apiRequest<ConflictReport>('/api/conflicts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  suggest: (conflict: Partial<ConflictReport>) =>
    apiRequest<{
      affectedSessions: TimetableSession[];
      suggestions: RescheduleSuggestion[];
    }>('/api/conflicts/suggest', {
      method: 'POST',
      body: JSON.stringify(conflict),
    }),

  preview: (suggestion: RescheduleSuggestion) =>
    apiRequest<{
      valid: boolean;
      validation: ConstraintReport;
      changesPreview: RescheduleSuggestion['changesPreview'];
    }>('/api/reschedule/preview', {
      method: 'POST',
      body: JSON.stringify({ suggestion }),
    }),

  confirm: (suggestion: RescheduleSuggestion, conflictId?: string) =>
    apiRequest<{
      timetable: TimetableGenerationResult;
      rescheduleHistory: RescheduleHistoryEntry[];
      conflicts: ConflictReport[];
    }>('/api/reschedule/confirm', {
      method: 'POST',
      body: JSON.stringify({ suggestion, conflictId }),
    }),
};
