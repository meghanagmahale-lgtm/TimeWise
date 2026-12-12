import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { createInitialDemoSnapshot, buildDefaultAvailability } from './src/data/demoData.ts';
import {
  generateOptimalTimetable,
  suggestRescheduleAlternatives,
  validateTimetable,
} from './src/server/cspScheduler.ts';
import type {
  ActivityItem,
  ChatMessage,
  ConflictReport,
  Department,
  Faculty,
  InstitutionalSnapshot,
  RescheduleSuggestion,
  Room,
  StudentBatch,
  Subject,
  TimetableSession,
} from './src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

// In-memory store initialized with editable demo institutional dataset + initial CSP solve
let state: InstitutionalSnapshot = createInitialDemoSnapshot();
let chatHistory: ChatMessage[] = [];

function initializeDemoTimetable() {
  if (state.departments.length > 0 && state.batches.length > 0) {
    const firstDept = state.departments[0];
    const deptBatches = state.batches.filter((b) => b.departmentId === firstDept.id);
    if (deptBatches.length > 0) {
      state.timetable = generateOptimalTimetable(state, {
        departmentId: firstDept.id,
        semester: deptBatches[0].semester,
        batchIds: deptBatches.map((b) => b.id),
        optimization: state.settings.optimization,
      });
      state.timetable.isDemo = true;
    }
  }
}

initializeDemoTimetable();

function logActivity(
  activity: string,
  resource: string,
  status: ActivityItem['status'] = 'info',
  user = 'Dr. Eleanor Vance'
) {
  state.activities.unshift({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    activity,
    user,
    timestamp: new Date().toISOString(),
    resource,
    status,
  });
  state.activities = state.activities.slice(0, 50);
}

// Server-side Gemini client helper (strictly following @google/genai SDK guidelines)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Grounded deterministic responder used ONLY when GEMINI_API_KEY is absent (clearly labelled DEMO MODE)
function buildDemoModeChatReply(userText: string): Omit<ChatMessage, 'id' | 'role' | 'timestamp'> {
  const q = userText.toLowerCase();
  const sessions = state.timetable?.sessions ?? [];

  // 1. Check batch timetable query
  const matchedBatch = state.batches.find((b) => q.includes(b.name.toLowerCase()));
  if (matchedBatch && (q.includes('timetable') || q.includes('schedule') || q.includes('classes'))) {
    const batchSessions = sessions.filter((s) => s.batchId === matchedBatch.id);
    return {
      isDemoMode: true,
      content: `DEMO MODE (Predefined Query Engine): Found ${batchSessions.length} scheduled sessions for batch ${matchedBatch.name} (Semester ${matchedBatch.semester}, ${matchedBatch.strength} students).`,
      structuredCard: {
        type: 'sessions_table',
        title: `${matchedBatch.name} Weekly Sessions`,
        rows: batchSessions.slice(0, 8).map((s) => ({
          Day: s.day,
          Time: s.slots.join(' & '),
          Subject: `${s.subjectCode} ${s.subjectName}`,
          Faculty: s.facultyName,
          Room: s.roomName,
          Type: s.sessionType,
        })),
        link: { label: 'Open Timetable Viewer', path: '/timetable-viewer' },
      },
      links: [{ label: 'View Full Timetable', path: '/timetable-viewer' }],
      suggestedFollowUps: [
        'Are there any scheduling conflicts?',
        'Which classrooms are free on Monday at 10 AM?',
        'Summarize faculty workload.',
      ],
    };
  }

  // 2. Check faculty query
  const matchedFac = state.faculty.find(
    (f) => q.includes(f.name.toLowerCase()) || q.includes(f.name.toLowerCase().replace(/^(dr\.|prof\.)\s*/i, ''))
  );
  if (matchedFac) {
    const facSessions = sessions.filter((s) => s.facultyId === matchedFac.id);
    const totalHours = facSessions.reduce((acc, s) => acc + s.duration, 0);
    const monSlots = state.settings.timeSlots.filter(
      (sl) => state.availability[matchedFac.id]?.Monday?.[sl] !== false
    );
    return {
      isDemoMode: true,
      content: `DEMO MODE: ${matchedFac.name} (${matchedFac.designation}) currently has ${totalHours} scheduled teaching hours across ${facSessions.length} sessions, and is marked available for ${monSlots.length} of ${state.settings.timeSlots.length} slots on Monday.`,
      structuredCard: {
        type: 'sessions_table',
        title: `${matchedFac.name} Schedule`,
        rows: facSessions.map((s) => ({
          Day: s.day,
          Time: s.slots.join(' & '),
          Batch: s.batchName,
          Subject: s.subjectName,
          Room: s.roomName,
        })),
        link: { label: 'Edit Availability', path: '/faculty-availability' },
      },
      links: [
        { label: 'Faculty Availability', path: '/faculty-availability' },
        { label: 'Timetable Viewer', path: '/timetable-viewer' },
      ],
      suggestedFollowUps: [
        `Find free classrooms on Monday at 10 AM`,
        `Are there any scheduling conflicts?`,
      ],
    };
  }

  // 3. Free rooms query
  if (q.includes('room') || q.includes('lab') || q.includes('free') || q.includes('occupied')) {
    const targetDay =
      state.settings.workingDays.find((d) => q.includes(d.toLowerCase())) ?? 'Monday';
    const targetSlot =
      state.settings.timeSlots.find((sl) => q.includes(sl.slice(0, 2))) ?? '10:00–11:00';
    const freeRooms = state.rooms.filter(
      (r) =>
        r.isAvailable &&
        !sessions.some((s) => s.roomId === r.id && s.day === targetDay && s.slots.includes(targetSlot))
    );
    return {
      isDemoMode: true,
      content: `DEMO MODE: On ${targetDay} at ${targetSlot}, ${freeRooms.length} of ${state.rooms.length} rooms are free based on the current timetable.`,
      structuredCard: {
        type: 'room_list',
        title: `Available Rooms · ${targetDay} ${targetSlot}`,
        rows: freeRooms.map((r) => ({
          Room: r.name,
          Type: r.type,
          Capacity: r.capacity,
          Building: r.building,
        })),
        link: { label: 'Manage Rooms', path: '/institutional-data' },
      },
      links: [{ label: 'Institutional Data', path: '/institutional-data' }],
      suggestedFollowUps: ['Show me the CSE-A timetable', 'Summarize classroom utilization'],
    };
  }

  // 4. Conflicts query
  if (q.includes('conflict') || q.includes('overlap') || q.includes('double-booked')) {
    const val = state.timetable?.validation;
    if (!val) {
      return {
        isDemoMode: true,
        content: 'DEMO MODE: No timetable has been generated yet. Run the Timetable Generator first to validate hard constraints.',
        links: [{ label: 'Go to Timetable Generator', path: '/generator' }],
        suggestedFollowUps: ['Explain the timetable generation process'],
      };
    }
    return {
      isDemoMode: true,
      content: val.isConflictFree
        ? `DEMO MODE: Backend hard-constraint audit confirms 0 conflicts across ${sessions.length} scheduled sessions (${val.unscheduledSessions.length} unscheduled).`
        : `DEMO MODE: Detected ${val.totalViolations} hard constraint violations and ${val.unscheduledSessions.length} unscheduled sessions.`,
      structuredCard: {
        type: 'conflict_summary',
        title: 'Hard Constraint Validation Audit',
        rows: [
          { Check: 'Faculty Double-Booking', Violations: val.facultyConflicts.length },
          { Check: 'Batch Overlaps', Violations: val.batchConflicts.length },
          { Check: 'Room Double-Booking', Violations: val.roomConflicts.length },
          { Check: 'Room Capacity Fit', Violations: val.capacityViolations.length },
          { Check: 'Faculty Availability', Violations: val.availabilityViolations.length },
          { Check: 'Lab Consecutive/Room Rules', Violations: val.labAllocationViolations.length },
        ],
        link: { label: 'Open Conflict Resolution', path: '/conflicts' },
      },
      links: [{ label: 'Conflict Resolution', path: '/conflicts' }],
      suggestedFollowUps: ['Summarize faculty workload', 'Show available laboratories'],
    };
  }

  // 5. Workload / summary
  if (q.includes('workload') || q.includes('summarize') || q.includes('utilization')) {
    const rows = state.faculty.map((f) => {
      const hrs = sessions
        .filter((s) => s.facultyId === f.id)
        .reduce((acc, s) => acc + s.duration, 0);
      return { Faculty: f.name, Designation: f.designation, 'Weekly Hours': hrs };
    });
    return {
      isDemoMode: true,
      content: `DEMO MODE: Weekly faculty workload distribution across ${sessions.length} scheduled sessions (Classroom utilization: ${state.timetable?.resourceUtilization.classroomPct ?? 0}%, Lab utilization: ${state.timetable?.resourceUtilization.labPct ?? 0}%).`,
      structuredCard: {
        type: 'availability_list',
        title: 'Faculty Teaching Hours Summary',
        rows,
        link: { label: 'View Reports & Export', path: '/reports' },
      },
      links: [{ label: 'Reports & Export', path: '/reports' }],
      suggestedFollowUps: ['Show me the CSE-A timetable', 'Are there any scheduling conflicts?'],
    };
  }

  return {
    isDemoMode: true,
    content: `DEMO MODE: AI service key is not configured, so TimeWise Assistant is running in grounded Demo Mode over your live backend data (${state.departments.length} dept, ${state.batches.length} batches, ${state.faculty.length} faculty, ${state.rooms.length} rooms, ${sessions.length} scheduled sessions). Try asking about a batch timetable, faculty availability, free rooms, or conflict audits.`,
    links: [
      { label: 'Timetable Generator', path: '/generator' },
      { label: 'Timetable Viewer', path: '/timetable-viewer' },
      { label: 'Conflict Resolution', path: '/conflicts' },
    ],
    suggestedFollowUps: [
      'Show me the CSE-A timetable',
      'Is Dr. Priya available on Monday?',
      'Which classrooms are free on Monday at 10 AM?',
      'Are there any scheduling conflicts?',
    ],
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // CORS for external integrations if needed
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  // Health & Snapshot
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      engine: 'TimeWise CSP Backtracking Engine',
      geminiConfigured: Boolean(getGeminiClient()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/snapshot', (_req, res) => {
    res.json(state);
  });

  app.post('/api/reset-demo', (_req, res) => {
    state = createInitialDemoSnapshot();
    chatHistory = [];
    initializeDemoTimetable();
    logActivity('Reset workspace to initial Demo Dataset', 'Institutional Store', 'info');
    res.json(state);
  });

  // Departments CRUD
  app.get('/api/departments', (_req, res) => res.json(state.departments));
  app.post('/api/departments', (req, res) => {
    const payload = req.body as Omit<Department, 'id'>;
    if (!payload.name?.trim() || !payload.code?.trim()) {
      res.status(400).json({ error: 'Department name and code are required.' });
      return;
    }
    const created: Department = {
      id: `dept-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: payload.name.trim(),
      code: payload.code.trim().toUpperCase(),
      description: payload.description?.trim() ?? '',
    };
    state.departments.push(created);
    logActivity(`Added department ${created.name} (${created.code})`, created.code, 'success');
    res.status(201).json(created);
  });
  app.put('/api/departments/:id', (req, res) => {
    const idx = state.departments.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Department not found.' });
      return;
    }
    state.departments[idx] = { ...state.departments[idx], ...req.body, id: req.params.id };
    logActivity(`Updated department ${state.departments[idx].name}`, state.departments[idx].code, 'info');
    res.json(state.departments[idx]);
  });
  app.delete('/api/departments/:id', (req, res) => {
    const existing = state.departments.find((d) => d.id === req.params.id);
    state.departments = state.departments.filter((d) => d.id !== req.params.id);
    if (existing) logActivity(`Deleted department ${existing.name}`, existing.code, 'warning');
    res.json({ ok: true });
  });

  // Batches CRUD
  app.get('/api/batches', (_req, res) => res.json(state.batches));
  app.post('/api/batches', (req, res) => {
    const payload = req.body as Omit<StudentBatch, 'id'>;
    if (!payload.name?.trim() || !payload.departmentId) {
      res.status(400).json({ error: 'Batch name and department are required.' });
      return;
    }
    const created: StudentBatch = {
      id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: payload.name.trim(),
      departmentId: payload.departmentId,
      semester: Number(payload.semester) || 1,
      strength: Number(payload.strength) || 30,
      academicYear: payload.academicYear || state.settings.academicYear,
    };
    state.batches.push(created);
    logActivity(`Registered batch ${created.name} (${created.strength} students)`, created.name, 'success');
    res.status(201).json(created);
  });
  app.put('/api/batches/:id', (req, res) => {
    const idx = state.batches.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Batch not found.' });
      return;
    }
    state.batches[idx] = { ...state.batches[idx], ...req.body, id: req.params.id };
    logActivity(`Updated batch ${state.batches[idx].name}`, state.batches[idx].name, 'info');
    res.json(state.batches[idx]);
  });
  app.delete('/api/batches/:id', (req, res) => {
    const existing = state.batches.find((b) => b.id === req.params.id);
    state.batches = state.batches.filter((b) => b.id !== req.params.id);
    if (existing) logActivity(`Removed batch ${existing.name}`, existing.name, 'warning');
    res.json({ ok: true });
  });

  // Faculty CRUD
  app.get('/api/faculty', (_req, res) => res.json(state.faculty));
  app.post('/api/faculty', (req, res) => {
    const payload = req.body as Omit<Faculty, 'id'>;
    if (!payload.name?.trim() || !payload.facultyCode?.trim()) {
      res.status(400).json({ error: 'Faculty name and ID are required.' });
      return;
    }
    const created: Faculty = {
      id: `fac-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: payload.name.trim(),
      facultyCode: payload.facultyCode.trim(),
      departmentId: payload.departmentId || state.departments[0]?.id || 'dept-cse',
      designation: payload.designation || 'Assistant Professor',
      email: payload.email?.trim() || '',
      qualifiedSubjectIds: payload.qualifiedSubjectIds ?? [],
    };
    state.faculty.push(created);
    const defaultAvail = buildDefaultAvailability([created]);
    state.availability[created.id] = defaultAvail[created.id];
    logActivity(`Added faculty member ${created.name}`, created.facultyCode, 'success');
    res.status(201).json(created);
  });
  app.put('/api/faculty/:id', (req, res) => {
    const idx = state.faculty.findIndex((f) => f.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Faculty member not found.' });
      return;
    }
    state.faculty[idx] = { ...state.faculty[idx], ...req.body, id: req.params.id };
    logActivity(`Updated faculty profile for ${state.faculty[idx].name}`, state.faculty[idx].facultyCode, 'info');
    res.json(state.faculty[idx]);
  });
  app.delete('/api/faculty/:id', (req, res) => {
    const existing = state.faculty.find((f) => f.id === req.params.id);
    state.faculty = state.faculty.filter((f) => f.id !== req.params.id);
    delete state.availability[req.params.id];
    if (existing) logActivity(`Removed faculty ${existing.name}`, existing.facultyCode, 'warning');
    res.json({ ok: true });
  });

  // Rooms CRUD
  app.get('/api/rooms', (_req, res) => res.json(state.rooms));
  app.post('/api/rooms', (req, res) => {
    const payload = req.body as Omit<Room, 'id'>;
    if (!payload.name?.trim()) {
      res.status(400).json({ error: 'Room name is required.' });
      return;
    }
    const created: Room = {
      id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: payload.name.trim(),
      type: payload.type === 'Lab' ? 'Lab' : 'Classroom',
      capacity: Number(payload.capacity) || 40,
      building: payload.building?.trim() || 'Main Block',
      facilities: Array.isArray(payload.facilities) ? payload.facilities : [],
      isAvailable: payload.isAvailable !== false,
    };
    state.rooms.push(created);
    logActivity(`Added ${created.type} ${created.name} (capacity ${created.capacity})`, created.name, 'success');
    res.status(201).json(created);
  });
  app.put('/api/rooms/:id', (req, res) => {
    const idx = state.rooms.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    state.rooms[idx] = { ...state.rooms[idx], ...req.body, id: req.params.id };
    logActivity(`Updated ${state.rooms[idx].name}`, state.rooms[idx].name, 'info');
    res.json(state.rooms[idx]);
  });
  app.delete('/api/rooms/:id', (req, res) => {
    const existing = state.rooms.find((r) => r.id === req.params.id);
    state.rooms = state.rooms.filter((r) => r.id !== req.params.id);
    if (existing) logActivity(`Deleted room ${existing.name}`, existing.name, 'warning');
    res.json({ ok: true });
  });

  // Subjects CRUD
  app.get('/api/subjects', (_req, res) => res.json(state.subjects));
  app.post('/api/subjects', (req, res) => {
    const payload = req.body as Omit<Subject, 'id'>;
    if (!payload.name?.trim() || !payload.code?.trim()) {
      res.status(400).json({ error: 'Subject name and code are required.' });
      return;
    }
    const created: Subject = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: payload.name.trim(),
      code: payload.code.trim().toUpperCase(),
      departmentId: payload.departmentId || state.departments[0]?.id || '',
      semester: Number(payload.semester) || 1,
      batchId: payload.batchId || state.batches[0]?.id || '',
      eligibleFacultyIds: payload.eligibleFacultyIds ?? [],
      weeklyLectureHours: Number(payload.weeklyLectureHours) || 0,
      weeklyLabHours: Number(payload.weeklyLabHours) || 0,
      sessionType: payload.sessionType || 'Lecture',
      requiredRoomType: payload.requiredRoomType || (Number(payload.weeklyLabHours) > 0 ? 'Lab' : 'Classroom'),
      labDuration: Number(payload.labDuration) || (Number(payload.weeklyLabHours) > 0 ? 2 : 0),
      priority: payload.priority || 'Medium',
    };
    state.subjects.push(created);
    logActivity(`New subject registered: ${created.code} ${created.name}`, created.code, 'success');
    res.status(201).json(created);
  });
  app.put('/api/subjects/:id', (req, res) => {
    const idx = state.subjects.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }
    state.subjects[idx] = { ...state.subjects[idx], ...req.body, id: req.params.id };
    logActivity(`Updated subject ${state.subjects[idx].code} ${state.subjects[idx].name}`, state.subjects[idx].code, 'info');
    res.json(state.subjects[idx]);
  });
  app.delete('/api/subjects/:id', (req, res) => {
    const existing = state.subjects.find((s) => s.id === req.params.id);
    state.subjects = state.subjects.filter((s) => s.id !== req.params.id);
    if (existing) logActivity(`Deleted subject ${existing.code} ${existing.name}`, existing.code, 'warning');
    res.json({ ok: true });
  });

  // Faculty Availability
  app.get('/api/faculty-availability', (_req, res) => {
    res.json(state.availability);
  });
  app.post('/api/faculty-availability', (req, res) => {
    const { facultyId, schedule } = req.body as {
      facultyId?: string;
      schedule?: Record<string, Record<string, boolean>>;
      availability?: InstitutionalSnapshot['availability'];
    };
    if (facultyId && schedule) {
      state.availability[facultyId] = schedule;
      const fac = state.faculty.find((f) => f.id === facultyId);
      logActivity(
        `Faculty availability updated for ${fac?.name ?? facultyId}`,
        fac?.name ?? facultyId,
        'info'
      );
    } else if (req.body.availability) {
      state.availability = req.body.availability;
      logActivity('Updated faculty availability matrix', 'Faculty Availability', 'info');
    } else {
      res.status(400).json({ error: 'Invalid availability payload.' });
      return;
    }
    res.json(state.availability);
  });

  // Timetable Generation & Validation
  app.post('/api/timetable/generate', (req, res) => {
    const { departmentId, semester, batchIds, optimization } = req.body;
    if (!departmentId) {
      res.status(400).json({ error: 'Department is required to generate a timetable.' });
      return;
    }
    const result = generateOptimalTimetable(state, {
      departmentId,
      semester: Number(semester) || 5,
      batchIds: Array.isArray(batchIds) ? batchIds : [],
      optimization: optimization || state.settings.optimization,
    });
    result.isDemo = false;
    state.timetable = result;
    logActivity(
      `Timetable generated (${result.scheduledSessionsCount}/${result.totalRequiredSessions} sessions, ${result.conflictCount} conflicts)`,
      `Sem ${result.semester}`,
      result.validation.isConflictFree ? 'success' : 'warning'
    );
    res.json(result);
  });

  app.get('/api/timetable', (_req, res) => {
    res.json(state.timetable);
  });

  app.get('/api/timetable/:id', (req, res) => {
    if (!state.timetable || state.timetable.id !== req.params.id) {
      res.status(404).json({ error: 'Timetable not found.' });
      return;
    }
    res.json(state.timetable);
  });

  app.post('/api/timetable/validate', (req, res) => {
    const sessions = (req.body?.sessions as TimetableSession[]) ?? state.timetable?.sessions ?? [];
    const report = validateTimetable(sessions, state);
    res.json(report);
  });

  app.put('/api/timetable/session/:id', (req, res) => {
    if (!state.timetable) {
      res.status(404).json({ error: 'No active timetable to edit.' });
      return;
    }
    const idx = state.timetable.sessions.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    const existing = state.timetable.sessions[idx];
    const updates = req.body as Partial<TimetableSession>;

    const fac = state.faculty.find((f) => f.id === (updates.facultyId ?? existing.facultyId));
    const room = state.rooms.find((r) => r.id === (updates.roomId ?? existing.roomId));

    const candidateSession: TimetableSession = {
      ...existing,
      day: updates.day ?? existing.day,
      slots: updates.slots ?? existing.slots,
      facultyId: fac?.id ?? existing.facultyId,
      facultyName: fac?.name ?? existing.facultyName,
      roomId: room?.id ?? existing.roomId,
      roomName: room?.name ?? existing.roomName,
      roomType: room?.type ?? existing.roomType,
    };

    const candidateSessions = state.timetable.sessions.map((s) =>
      s.id === req.params.id ? candidateSession : s
    );

    const validation = validateTimetable(candidateSessions, state);
    if (validation.totalViolations > 0) { 
      const allIssues = [
        ...validation.facultyConflicts,
        ...validation.batchConflicts,
        ...validation.roomConflicts,
        ...validation.capacityViolations,
        ...validation.availabilityViolations,
        ...validation.labAllocationViolations,
      ];
      // Suggest valid alternatives for this session
      const { suggestions } = suggestRescheduleAlternatives(
        { affectedSessionId: existing.id, type: 'scheduling_overlap' },
        state
      );

      res.status(409).json({
        error: allIssues[0]?.message ?? 'Manual edit violates hard scheduling constraints.',
        issues: allIssues,
        suggestions: suggestions.slice(0, 3),
      });
      return;
    }

    state.timetable.sessions = candidateSessions;
    state.timetable.validation = validation;
    state.timetable.conflictCount = validation.totalViolations;
    logActivity(
      `Edited session ${candidateSession.subjectCode} (${candidateSession.batchName}) -> ${candidateSession.day} ${candidateSession.slots.join(', ')}`,
      candidateSession.subjectCode,
      'success'
    );
    res.json({ session: candidateSession, timetable: state.timetable });
  });

  // Conflict Resolution Engine
  app.get('/api/conflicts', (_req, res) => {
    res.json(state.conflicts);
  });

  app.post('/api/conflicts', (req, res) => {
    const payload = req.body as Omit<ConflictReport, 'id' | 'status' | 'createdAt'>;
    const report: ConflictReport = {
      id: `conf-${Date.now()}`,
      type: payload.type,
      affectedResourceId: payload.affectedResourceId,
      affectedResourceName: payload.affectedResourceName,
      affectedDate: payload.affectedDate || new Date().toISOString().slice(0, 10),
      affectedDay: payload.affectedDay,
      affectedSlot: payload.affectedSlot,
      affectedBatchId: payload.affectedBatchId,
      affectedSessionId: payload.affectedSessionId,
      reason: payload.reason || 'Reported schedule disruption',
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    state.conflicts.unshift(report);
    logActivity(
      `Scheduling conflict reported: ${report.affectedResourceName} on ${report.affectedDay}`,
      report.affectedResourceName,
      'warning'
    );
    res.status(201).json(report);
  });

  app.post('/api/conflicts/suggest', (req, res) => {
    const conflict = req.body as Partial<ConflictReport>;
    const { affectedSessions, suggestions } = suggestRescheduleAlternatives(conflict, state);
    res.json({ affectedSessions, suggestions });
  });

  app.post('/api/reschedule/preview', (req, res) => {
    const { suggestion } = req.body as { suggestion: RescheduleSuggestion };
    if (!state.timetable || !suggestion) {
      res.status(400).json({ error: 'Missing active timetable or suggestion.' });
      return;
    }
    const updatedSessions = state.timetable.sessions.map((s) => {
      const change = suggestion.changesPreview.find((c) => c.before.id === s.id);
      return change ? change.after : s;
    });
    const validation = validateTimetable(updatedSessions, state);
    res.json({
      valid: validation.totalViolations === 0,
      validation,
      changesPreview: suggestion.changesPreview,
    });
  });

  app.post('/api/reschedule/confirm', (req, res) => {
    const { suggestion, conflictId } = req.body as {
      suggestion: RescheduleSuggestion;
      conflictId?: string;
    };
    if (!state.timetable || !suggestion) {
      res.status(400).json({ error: 'Missing timetable or suggestion.' });
      return;
    }

    const updatedSessions = state.timetable.sessions.map((s) => {
      const change = suggestion.changesPreview.find((c) => c.before.id === s.id);
      return change ? change.after : s;
    });

    const validation = validateTimetable(updatedSessions, state);
    if (validation.totalViolations > 0) {
      res.status(409).json({
        error: 'Cannot apply rescheduling: hard constraints would be violated.',
        validation,
      });
      return;
    }

    state.timetable.sessions = updatedSessions;
    state.timetable.validation = validation;
    state.timetable.conflictCount = validation.totalViolations;

    if (conflictId) {
      const conf = state.conflicts.find((c) => c.id === conflictId);
      if (conf) conf.status = 'resolved';
    }

    const firstChange = suggestion.changesPreview[0];
    if (firstChange) {
      state.rescheduleHistory.unshift({
        id: `resh-${Date.now()}`,
        conflictId,
        summary: `Rescheduled ${firstChange.before.subjectCode} (${firstChange.before.batchName})`,
        beforeSummary: `${firstChange.before.day} ${firstChange.before.slots.join(', ')} · ${firstChange.before.facultyName} · ${firstChange.before.roomName}`,
        afterSummary: `${firstChange.after.day} ${firstChange.after.slots.join(', ')} · ${firstChange.after.facultyName} · ${firstChange.after.roomName}`,
        disruptionScore: suggestion.disruptionScore,
        timestamp: new Date().toISOString(),
        performedBy: 'Dr. Eleanor Vance',
      });
    }

    logActivity(
      `Rescheduling completed (${firstChange?.after.subjectCode ?? 'Session'})`,
      firstChange?.after.batchName ?? 'Timetable',
      'success'
    );

    res.json({ timetable: state.timetable, rescheduleHistory: state.rescheduleHistory, conflicts: state.conflicts });
  });

  // TimeWise AI Assistant (Gemini 4 Hydrogen with strict grounded institutional context)
  app.get('/api/chat/history', (_req, res) => {
    res.json(chatHistory);
  });

  app.delete('/api/chat/history', (_req, res) => {
    chatHistory = [];
    res.json({ ok: true });
  });

  app.post('/api/chat', async (req, res) => {
    const { message } = req.body as { message?: string };
    if (!message?.trim()) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: message.trim(),
      timestamp: new Date().toISOString(),
    };
    chatHistory.push(userMsg);

    const ai = getGeminiClient();
    if (!ai) {
      const demoReply = buildDemoModeChatReply(message.trim());
      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        timestamp: new Date().toISOString(),
        ...demoReply,
      };
      chatHistory.push(assistantMsg);
      res.json(assistantMsg);
      return;
    }

    try {
      const groundedContext = {
        institution: state.settings.institutionName,
        academicYear: state.settings.academicYear,
        workingDays: state.settings.workingDays,
        timeSlots: state.settings.timeSlots,
        departments: state.departments,
        batches: state.batches,
        faculty: state.faculty,
        rooms: state.rooms,
        subjects: state.subjects,
        availability: state.availability,
        timetableSummary: state.timetable
          ? {
              status: state.timetable.status,
              totalRequired: state.timetable.totalRequiredSessions,
              scheduled: state.timetable.scheduledSessionsCount,
              unscheduled: state.timetable.unscheduledCount,
              conflicts: state.timetable.conflictCount,
              isConflictFree: state.timetable.validation.isConflictFree,
              softScore: state.timetable.validation.softScore,
              resourceUtilization: state.timetable.resourceUtilization,
            }
          : null,
        scheduledSessions: state.timetable?.sessions ?? [],
        validationIssues: state.timetable?.validation ?? null,
        openConflicts: state.conflicts.filter((c) => c.status === 'open'),
      };

      const systemInstruction = `You are TimeWise AI Assistant, an intelligent academic scheduling assistant for university administrators.
STRICT ACCURACY & SAFETY RULES:
1. Only state facts directly present in the GROUNDED_STATE JSON below. NEVER invent faculty availability, room availability, or timetable sessions.
2. NEVER claim a timetable is conflict-free unless timetableSummary.isConflictFree is strictly true.
3. Never apply changes automatically; if the user asks to reschedule or change a session, explain the options based on free rooms/faculty and direct them to confirm or use Conflict Resolution.
4. Keep answers clear, concise, and helpful. Include structured rows in structuredCard when listing sessions, rooms, faculty availability, or conflicts.
5. Valid app paths for links: "/", "/institutional-data", "/subjects", "/faculty-availability", "/generator", "/timetable-viewer", "/conflicts", "/reports", "/settings".`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `GROUNDED_STATE:\n${JSON.stringify(groundedContext)}\n\nUSER_QUESTION:\n${message.trim()}`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description: 'Clear natural-language answer grounded strictly in GROUNDED_STATE.',
              },
              cardTitle: {
                type: Type.STRING,
                description: 'Optional title for a structured summary table.',
              },
              cardType: {
                type: Type.STRING,
                description:
                  'One of: none, sessions_table, availability_list, room_list, conflict_summary',
              },
              rowsJson: {
                type: Type.STRING,
                description:
                  'Optional JSON string representing an array of flat key-value row objects for the table (max 8 rows), or empty string.',
              },
              suggestedFollowUps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              links: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    path: { type: Type.STRING },
                  },
                },
              },
            },
            required: ['answer', 'suggestedFollowUps'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        answer?: string;
        cardTitle?: string;
        cardType?: string;
        rowsJson?: string;
        suggestedFollowUps?: string[];
        links?: { label: string; path: string }[];
      };

      let structuredCard: ChatMessage['structuredCard'] = undefined;
      if (parsed.cardType && parsed.cardType !== 'none' && parsed.rowsJson) {
        try {
          const rows = JSON.parse(parsed.rowsJson);
          if (Array.isArray(rows) && rows.length > 0) {
            structuredCard = {
              type: parsed.cardType as NonNullable<ChatMessage['structuredCard']>['type'],
              title: parsed.cardTitle || 'Schedule Details',
              rows,
            };
          }
        } catch {
          // Ignore malformed optional table
        }
      }

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        content: parsed.answer || 'I analyzed the current scheduling workspace.',
        timestamp: new Date().toISOString(),
        isDemoMode: false,
        structuredCard,
        suggestedFollowUps: parsed.suggestedFollowUps?.slice(0, 3) ?? [],
        links: parsed.links?.slice(0, 3) ?? [],
      };
      chatHistory.push(assistantMsg);
      res.json(assistantMsg);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Gemini API request failed.';
      console.error('Gemini API Error:', err);
      res.status(502).json({
        error: `AI Assistant error: ${errorMessage}. Check your GEMINI_API_KEY configuration in Settings > Secrets.`,
      });
    }
  });

  // Reports & Exports
  app.get('/api/reports', (_req, res) => {
    const sessions = state.timetable?.sessions ?? [];
    const facultyWorkload = state.faculty.map((f) => {
      const facSessions = sessions.filter((s) => s.facultyId === f.id);
      const lectureHours = facSessions
        .filter((s) => s.sessionType === 'Lecture')
        .reduce((a, s) => a + s.duration, 0);
      const labHours = facSessions
        .filter((s) => s.sessionType === 'Lab')
        .reduce((a, s) => a + s.duration, 0);
      return {
        id: f.id,
        name: f.name,
        designation: f.designation,
        lectureHours,
        labHours,
        totalHours: lectureHours + labHours,
      };
    });

    const totalRoomSlots = Math.max(1, state.settings.workingDays.length * state.settings.timeSlots.length);
    const roomUtilization = state.rooms.map((r) => {
      const usedHours = sessions
        .filter((s) => s.roomId === r.id)
        .reduce((a, s) => a + s.duration, 0);
      return {
        id: r.id,
        name: r.name,
        type: r.type,
        capacity: r.capacity,
        usedHours,
        totalAvailableSlots: totalRoomSlots,
        utilizationPct: Math.round((usedHours / totalRoomSlots) * 100),
      };
    });

    res.json({
      timetable: state.timetable,
      facultyWorkload,
      roomUtilization,
      conflicts: state.conflicts,
      rescheduleHistory: state.rescheduleHistory,
      unscheduledSessions: state.timetable?.validation.unscheduledSessions ?? [],
    });
  });

  app.get('/api/export/csv', (req, res) => {
    const batchId = req.query.batchId as string | undefined;
    const facultyId = req.query.facultyId as string | undefined;
    const roomId = req.query.roomId as string | undefined;
    let sessions = state.timetable?.sessions ?? [];
    if (batchId) sessions = sessions.filter((s) => s.batchId === batchId);
    if (facultyId) sessions = sessions.filter((s) => s.facultyId === facultyId);
    if (roomId) sessions = sessions.filter((s) => s.roomId === roomId);

    const header = ['Day', 'Time Slots', 'Subject Code', 'Subject Name', 'Type', 'Batch', 'Faculty', 'Room'];
    const lines = [
      header.join(','),
      ...sessions.map((s) =>
        [
          s.day,
          `"${s.slots.join(' & ')}"`,
          s.subjectCode,
          `"${s.subjectName}"`,
          s.sessionType,
          s.batchName,
          `"${s.facultyName}"`,
          `"${s.roomName}"`,
        ].join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="timewise-timetable.csv"');
    res.send(lines.join('\n'));
  });

  app.get('/api/export/ics', (req, res) => {
    const batchId = req.query.batchId as string | undefined;
    const facultyId = req.query.facultyId as string | undefined;
    const roomId = req.query.roomId as string | undefined;
    let sessions = state.timetable?.sessions ?? [];
    if (batchId) sessions = sessions.filter((s) => s.batchId === batchId);
    if (facultyId) sessions = sessions.filter((s) => s.facultyId === facultyId);
    if (roomId) sessions = sessions.filter((s) => s.roomId === roomId);

    const dayOffset: Record<string, number> = {
      Monday: 0,
      Tuesday: 1,
      Wednesday: 2,
      Thursday: 3,
      Friday: 4,
      Saturday: 5,
    };
    const baseMonday = new Date('2026-09-07T00:00:00Z');

    const pad = (n: number) => String(n).padStart(2, '0');
    const formatIcsDate = (d: Date, hh: number, mm: number) =>
      `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(hh)}${pad(mm)}00`;

    const events = sessions.map((s) => {
      const d = new Date(baseMonday);
      d.setUTCDate(baseMonday.getUTCDate() + (dayOffset[s.day] ?? 0));
      const firstSlot = s.slots[0]?.split('–')[0] || '09:00';
      const lastSlot = s.slots[s.slots.length - 1]?.split('–')[1] || '10:00';
      const [sh, sm] = firstSlot.split(':').map(Number);
      const [eh, em] = lastSlot.split(':').map(Number);

      return [
        'BEGIN:VEVENT',
        `UID:${s.id}@timewise.edu`,
        `SUMMARY:${s.subjectCode} ${s.subjectName} (${s.sessionType}) - ${s.batchName}`,
        `LOCATION:${s.roomName}`,
        `DESCRIPTION:Faculty: ${s.facultyName} | Batch: ${s.batchName}`,
        `DTSTART:${formatIcsDate(d, sh || 9, sm || 0)}`,
        `DTEND:${formatIcsDate(d, eh || 10, em || 0)}`,
        'RRULE:FREQ=WEEKLY;COUNT=16',
        'END:VEVENT',
      ].join('\r\n');
    });

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//TimeWise//Academic Timetable Engine//EN',
      ...events,
      'END:VCALENDAR',
    ].join('\r\n');

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="timewise-schedule.ics"');
    res.send(ics);
  });

  app.get('/api/export/pdf', (_req, res) => {
    res.json({
      institutionName: state.settings.institutionName,
      academicYear: state.settings.academicYear,
      generatedAt: new Date().toISOString(),
      timetable: state.timetable,
    });
  });

  // Settings & Activities
  app.get('/api/settings', (_req, res) => res.json(state.settings));
  app.put('/api/settings', (req, res) => {
    state.settings = { ...state.settings, ...req.body };
    logActivity('Updated institutional scheduling settings', 'Settings', 'info');
    res.json(state.settings);
  });
  app.get('/api/activities', (_req, res) => res.json(state.activities));

  // Vite middleware in dev, static dist in production
  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TimeWise server listening on http://localhost:${PORT}`);
  });
}

startServer();
