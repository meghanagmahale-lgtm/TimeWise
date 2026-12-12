import { apiRequest } from './api.ts';
import type {
  ConflictReport,
  RescheduleHistoryEntry,
  TimetableGenerationResult,
  UnscheduledRequirement,
} from '../types/index.ts';

export interface ReportsPayload {
  timetable: TimetableGenerationResult | null;
  facultyWorkload: {
    id: string;
    name: string;
    designation: string;
    lectureHours: number;
    labHours: number;
    totalHours: number;
  }[];
  roomUtilization: {
    id: string;
    name: string;
    type: 'Classroom' | 'Lab';
    capacity: number;
    usedHours: number;
    totalAvailableSlots: number;
    utilizationPct: number;
  }[];
  conflicts: ConflictReport[];
  rescheduleHistory: RescheduleHistoryEntry[];
  unscheduledSessions: UnscheduledRequirement[];
}

export const reportService = {
  getReports: () => apiRequest<ReportsPayload>('/api/reports'),
};
