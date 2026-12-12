export type DayName = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string;
}

export interface StudentBatch {
  id: string;
  name: string;
  departmentId: string;
  semester: number;
  strength: number;
  academicYear: string;
}

export interface Faculty {
  id: string;
  name: string;
  facultyCode: string;
  departmentId: string;
  designation: string;
  email?: string;
  qualifiedSubjectIds: string[];
}

export type RoomType = 'Classroom' | 'Lab';

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  capacity: number;
  building: string;
  facilities: string[];
  isAvailable: boolean;
}

export type SessionCategory = 'Lecture' | 'Lab' | 'Lecture + Lab';
export type PriorityLevel = 'High' | 'Medium' | 'Low';

export interface Subject {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  semester: number;
  batchId: string;
  eligibleFacultyIds: string[];
  weeklyLectureHours: number;
  weeklyLabHours: number;
  sessionType: SessionCategory;
  requiredRoomType: RoomType;
  labDuration: number;
  priority: PriorityLevel;
}

export type FacultyAvailabilityMap = Record<string, Record<DayName, Record<string, boolean>>>;

export interface TimetableSession {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  facultyId: string;
  facultyName: string;
  batchId: string;
  batchName: string;
  roomId: string;
  roomName: string;
  roomType: RoomType;
  day: DayName;
  slots: string[]; // 1 slot for lecture, 2+ consecutive slots for lab
  duration: number;
  sessionType: 'Lecture' | 'Lab';
  departmentId: string;
  semester: number;
}

export interface ConstraintIssue {
  id: string;
  category:
    | 'faculty_conflict'
    | 'batch_conflict'
    | 'room_conflict'
    | 'capacity_violation'
    | 'availability_violation'
    | 'lab_allocation_violation';
  severity: 'error' | 'warning';
  message: string;
  day?: DayName;
  slot?: string;
  sessionIds: string[];
  resourceName: string;
}

export interface UnscheduledRequirement {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  batchId: string;
  batchName: string;
  sessionType: 'Lecture' | 'Lab';
  requiredHours: number;
  scheduledHours: number;
  reason: string;
}

export interface ConstraintReport {
  isConflictFree: boolean;
  totalViolations: number;
  facultyConflicts: ConstraintIssue[];
  batchConflicts: ConstraintIssue[];
  roomConflicts: ConstraintIssue[];
  capacityViolations: ConstraintIssue[];
  availabilityViolations: ConstraintIssue[];
  labAllocationViolations: ConstraintIssue[];
  unscheduledSessions: UnscheduledRequirement[];
  softScore: number | null;
  softMetrics: {
    idleGapScore: number;
    consecutiveTeachingScore: number;
    roomUtilizationScore: number;
    workloadBalanceScore: number;
  } | null;
}

export interface TimetableGenerationRequest {
  departmentId: string;
  semester: number;
  batchIds: string[];
  optimization: OptimizationPreferences;
}

export interface TimetableGenerationResult {
  id: string;
  createdAt: string;
  departmentId: string;
  semester: number;
  status: 'optimal' | 'partial' | 'failed';
  totalRequiredSessions: number;
  scheduledSessionsCount: number;
  unscheduledCount: number;
  conflictCount: number;
  generationTimeMs: number;
  sessions: TimetableSession[];
  validation: ConstraintReport;
  resourceUtilization: {
    classroomPct: number;
    labPct: number;
    avgFacultyHours: number;
  };
  isDemo?: boolean;
}

export type ConflictReportType =
  | 'faculty_unavailable'
  | 'room_unavailable'
  | 'scheduling_overlap';

export interface ConflictReport {
  id: string;
  type: ConflictReportType;
  affectedResourceId: string;
  affectedResourceName: string;
  affectedDate: string;
  affectedDay: DayName;
  affectedSlot: string;
  affectedBatchId?: string;
  affectedSessionId?: string;
  reason: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface RescheduleSuggestion {
  id: string;
  originalSessionId: string;
  alternativeDay: DayName;
  alternativeSlots: string[];
  alternativeFacultyId: string;
  alternativeFacultyName: string;
  alternativeRoomId: string;
  alternativeRoomName: string;
  validReason: string;
  affectedSessionsCount: number;
  disruptionScore: number;
  changesPreview: {
    before: TimetableSession;
    after: TimetableSession;
  }[];
}

export interface RescheduleHistoryEntry {
  id: string;
  conflictId?: string;
  summary: string;
  beforeSummary: string;
  afterSummary: string;
  disruptionScore: number;
  timestamp: string;
  performedBy: string;
}

export interface ActivityItem {
  id: string;
  activity: string;
  user: string;
  timestamp: string;
  resource: string;
  status: 'success' | 'warning' | 'error' | 'info';
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'success' | 'warning' | 'error' | 'info';
  read: boolean;
  link?: string;
}

export interface OptimizationPreferences {
  reduceIdleGaps: boolean;
  avoidConsecutiveHours: boolean;
  improveRoomUtilization: boolean;
  balanceFacultyWorkload: boolean;
  minimizeRescheduleDisruption: boolean;
}

export interface AppSettings {
  institutionName: string;
  academicYear: string;
  workingDays: DayName[];
  timeSlots: string[];
  defaultClassroomCapacity: number;
  defaultLabCapacity: number;
  optimization: OptimizationPreferences;
  notifications: {
    onGeneration: boolean;
    onConflict: boolean;
    onReschedule: boolean;
  };
  apiBaseUrl: string;
}

export interface ChatStructuredCard {
  type: 'sessions_table' | 'availability_list' | 'room_list' | 'conflict_summary' | 'reschedule_preview';
  title: string;
  rows: Record<string, string | number>[];
  link?: { label: string; path: string };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isDemoMode?: boolean;
  structuredCard?: ChatStructuredCard;
  suggestedFollowUps?: string[];
  links?: { label: string; path: string }[];
  pendingAction?: {
    type: 'reschedule_confirm';
    sessionId: string;
    suggestion: RescheduleSuggestion;
    confirmed?: boolean;
  };
}

export interface InstitutionalSnapshot {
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
}
