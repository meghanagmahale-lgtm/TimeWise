import type {
  AppSettings,
  ConflictReport,
  ConstraintIssue,
  ConstraintReport,
  DayName,
  Faculty,
  FacultyAvailabilityMap,
  InstitutionalSnapshot,
  OptimizationPreferences,
  RescheduleSuggestion,
  Room,
  StudentBatch,
  Subject,
  TimetableGenerationRequest,
  TimetableGenerationResult,
  TimetableSession,
  UnscheduledRequirement,
} from '../types/index.ts';

interface ParsedSlot {
  label: string;
  startMinutes: number;
  endMinutes: number;
}

function parseSlotTime(label: string): ParsedSlot {
  const normalized = label.replace('-', '–');
  const parts = normalized.split('–').map((s) => s.trim());
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  };
  const start = parts[0] ? toMin(parts[0]) : 0;
  const end = parts[1] ? toMin(parts[1]) : start + 60;
  return { label, startMinutes: start, endMinutes: end };
}

export function getConsecutiveSlotBlocks(timeSlots: string[], duration: number): string[][] {
  if (duration <= 1) {
    return timeSlots.map((s) => [s]);
  }
  const parsed = timeSlots.map(parseSlotTime);
  const blocks: string[][] = [];
  for (let i = 0; i <= parsed.length - duration; i++) {
    let contiguous = true;
    for (let k = 0; k < duration - 1; k++) {
      if (parsed[i + k].endMinutes !== parsed[i + k + 1].startMinutes) {
        contiguous = false;
        break;
      }
    }
    if (contiguous) {
      blocks.push(parsed.slice(i, i + duration).map((p) => p.label));
    }
  }
  return blocks;
}

function areSlotsConsecutive(slots: string[], allSlots: string[]): boolean {
  if (slots.length <= 1) return true;
  const blocks = getConsecutiveSlotBlocks(allSlots, slots.length);
  return blocks.some((b) => b.length === slots.length && b.every((v, idx) => v === slots[idx]));
}

interface SchedulingTask {
  taskId: string;
  subject: Subject;
  batch: StudentBatch;
  sessionType: 'Lecture' | 'Lab';
  duration: number;
  eligibleFaculty: Faculty[];
  candidateRooms: Room[];
  priorityWeight: number;
}

function priorityScore(p: Subject['priority']): number {
  if (p === 'High') return 3;
  if (p === 'Medium') return 2;
  return 1;
}

export function validateTimetable(
  sessions: TimetableSession[],
  snapshot: {
    batches: StudentBatch[];
    faculty: Faculty[];
    rooms: Room[];
    subjects: Subject[];
    availability: FacultyAvailabilityMap;
    settings: AppSettings;
  },
  requiredSubjects?: Subject[]
): ConstraintReport {
  const facultyConflicts: ConstraintIssue[] = [];
  const batchConflicts: ConstraintIssue[] = [];
  const roomConflicts: ConstraintIssue[] = [];
  const capacityViolations: ConstraintIssue[] = [];
  const availabilityViolations: ConstraintIssue[] = [];
  const labAllocationViolations: ConstraintIssue[] = [];
  const unscheduledSessions: UnscheduledRequirement[] = [];

  const batchMap = new Map(snapshot.batches.map((b) => [b.id, b]));
  const facultyMap = new Map(snapshot.faculty.map((f) => [f.id, f]));
  const roomMap = new Map(snapshot.rooms.map((r) => [r.id, r]));

  // Occupancy maps: key = `${resourceId}__${day}__${slot}`
  const facultyOcc = new Map<string, TimetableSession[]>();
  const batchOcc = new Map<string, TimetableSession[]>();
  const roomOcc = new Map<string, TimetableSession[]>();

  for (const s of sessions) {
    const batch = batchMap.get(s.batchId);
    const fac = facultyMap.get(s.facultyId);
    const room = roomMap.get(s.roomId);

    // Hard Constraint 4: Capacity check
    if (room && batch && room.capacity < batch.strength) {
      capacityViolations.push({
        id: `cap-${s.id}`,
        category: 'capacity_violation',
        severity: 'error',
        message: `${room.name} (capacity ${room.capacity}) cannot accommodate ${batch.name} (${batch.strength} students).`,
        day: s.day,
        slot: s.slots.join(', '),
        sessionIds: [s.id],
        resourceName: room.name,
      });
    }

    // Hard Constraint 5 & 6: Lab room type & consecutive slots
    if (s.sessionType === 'Lab') {
      if (room && room.type !== 'Lab') {
        labAllocationViolations.push({
          id: `labtype-${s.id}`,
          category: 'lab_allocation_violation',
          severity: 'error',
          message: `Lab session ${s.subjectCode} (${s.batchName}) is assigned to non-lab ${room.name}.`,
          day: s.day,
          slot: s.slots.join(', '),
          sessionIds: [s.id],
          resourceName: room.name,
        });
      }
      if (!areSlotsConsecutive(s.slots, snapshot.settings.timeSlots)) {
        labAllocationViolations.push({
          id: `labconsec-${s.id}`,
          category: 'lab_allocation_violation',
          severity: 'error',
          message: `Multi-hour lab ${s.subjectCode} (${s.batchName}) is not in consecutive valid time slots.`,
          day: s.day,
          slot: s.slots.join(', '),
          sessionIds: [s.id],
          resourceName: s.subjectName,
        });
      }
    }

    // Room unavailability check
    if (room && !room.isAvailable) {
      labAllocationViolations.push({
        id: `roomavail-${s.id}`,
        category: 'lab_allocation_violation',
        severity: 'error',
        message: `${room.name} is marked unavailable for maintenance/restriction.`,
        day: s.day,
        slot: s.slots.join(', '),
        sessionIds: [s.id],
        resourceName: room.name,
      });
    }

    for (const slot of s.slots) {
      // Hard Constraint 7: Faculty availability
      const isAvail = snapshot.availability[s.facultyId]?.[s.day]?.[slot];
      if (isAvail === false) {
        availabilityViolations.push({
          id: `avail-${s.id}-${slot}`,
          category: 'availability_violation',
          severity: 'error',
          message: `${fac?.name ?? s.facultyName} is marked unavailable on ${s.day} at ${slot}.`,
          day: s.day,
          slot,
          sessionIds: [s.id],
          resourceName: fac?.name ?? s.facultyName,
        });
      }

      const fKey = `${s.facultyId}__${s.day}__${slot}`;
      facultyOcc.set(fKey, [...(facultyOcc.get(fKey) ?? []), s]);

      const bKey = `${s.batchId}__${s.day}__${slot}`;
      batchOcc.set(bKey, [...(batchOcc.get(bKey) ?? []), s]);

      const rKey = `${s.roomId}__${s.day}__${slot}`;
      roomOcc.set(rKey, [...(roomOcc.get(rKey) ?? []), s]);
    }
  }

  // Hard Constraint 1: Faculty clashes
  for (const [key, list] of facultyOcc.entries()) {
    if (list.length > 1) {
      const [, day, slot] = key.split('__');
      facultyConflicts.push({
        id: `fc-${key}`,
        category: 'faculty_conflict',
        severity: 'error',
        message: `${list[0].facultyName} is assigned to ${list.length} overlapping classes (${list.map((x) => `${x.subjectCode} ${x.batchName}`).join(' & ')}) on ${day} ${slot}.`,
        day: day as DayName,
        slot,
        sessionIds: list.map((x) => x.id),
        resourceName: list[0].facultyName,
      });
    }
  }

  // Hard Constraint 2: Batch clashes
  for (const [key, list] of batchOcc.entries()) {
    if (list.length > 1) {
      const [, day, slot] = key.split('__');
      batchConflicts.push({
        id: `bc-${key}`,
        category: 'batch_conflict',
        severity: 'error',
        message: `Batch ${list[0].batchName} has ${list.length} overlapping classes (${list.map((x) => x.subjectCode).join(' & ')}) on ${day} ${slot}.`,
        day: day as DayName,
        slot,
        sessionIds: list.map((x) => x.id),
        resourceName: list[0].batchName,
      });
    }
  }

  // Hard Constraint 3: Room clashes
  for (const [key, list] of roomOcc.entries()) {
    if (list.length > 1) {
      const [, day, slot] = key.split('__');
      roomConflicts.push({
        id: `rc-${key}`,
        category: 'room_conflict',
        severity: 'error',
        message: `${list[0].roomName} is double-booked (${list.map((x) => `${x.subjectCode} ${x.batchName}`).join(' & ')}) on ${day} ${slot}.`,
        day: day as DayName,
        slot,
        sessionIds: list.map((x) => x.id),
        resourceName: list[0].roomName,
      });
    }
  }

  // Hard Constraint 8: Weekly lecture & lab hours requirement check
  const subjectsToCheck = requiredSubjects ?? snapshot.subjects;
  for (const sub of subjectsToCheck) {
    const batch = batchMap.get(sub.batchId);
    if (!batch) continue;
    const subSessions = sessions.filter(
      (s) => s.subjectId === sub.id && s.batchId === sub.batchId
    );
    const lecHours = subSessions
      .filter((s) => s.sessionType === 'Lecture')
      .reduce((acc, s) => acc + s.duration, 0);
    const labHours = subSessions
      .filter((s) => s.sessionType === 'Lab')
      .reduce((acc, s) => acc + s.duration, 0);

    if (sub.weeklyLectureHours > 0 && lecHours < sub.weeklyLectureHours) {
      unscheduledSessions.push({
        subjectId: sub.id,
        subjectName: sub.name,
        subjectCode: sub.code,
        batchId: batch.id,
        batchName: batch.name,
        sessionType: 'Lecture',
        requiredHours: sub.weeklyLectureHours,
        scheduledHours: lecHours,
        reason: 'Insufficient conflict-free classroom slots or eligible faculty availability.',
      });
    }
    if (sub.weeklyLabHours > 0 && labHours < sub.weeklyLabHours) {
      unscheduledSessions.push({
        subjectId: sub.id,
        subjectName: sub.name,
        subjectCode: sub.code,
        batchId: batch.id,
        batchName: batch.name,
        sessionType: 'Lab',
        requiredHours: sub.weeklyLabHours,
        scheduledHours: labHours,
        reason: 'No consecutive lab block with sufficient lab capacity and faculty availability.',
      });
    }
  }

  const totalViolations =
    facultyConflicts.length +
    batchConflicts.length +
    roomConflicts.length +
    capacityViolations.length +
    availabilityViolations.length +
    labAllocationViolations.length;

  const isConflictFree = totalViolations === 0 && unscheduledSessions.length === 0 && sessions.length > 0;

  // Compute meaningful soft optimization metrics when sessions exist
  let softScore: number | null = null;
  let softMetrics: ConstraintReport['softMetrics'] = null;

  if (sessions.length > 0) {
    const slotOrder = new Map(snapshot.settings.timeSlots.map((s, idx) => [s, idx]));

    // 1. Idle gaps per batch per day
    let gapCount = 0;
    let dayBatches = 0;
    for (const batch of snapshot.batches) {
      for (const day of snapshot.settings.workingDays) {
        const indices = sessions
          .filter((s) => s.batchId === batch.id && s.day === day)
          .flatMap((s) => s.slots.map((sl) => slotOrder.get(sl) ?? -1))
          .filter((i) => i >= 0)
          .sort((a, b) => a - b);
        if (indices.length > 1) {
          dayBatches++;
          for (let i = 1; i < indices.length; i++) {
            const diff = indices[i] - indices[i - 1] - 1;
            if (diff > 0) gapCount += diff;
          }
        }
      }
    }
    const idleGapScore = Math.max(40, Math.round(100 - (dayBatches > 0 ? (gapCount / dayBatches) * 18 : 0)));

    // 2. Consecutive faculty teaching > 2 hours penalty
    let streakPenalties = 0;
    let facDays = 0;
    for (const fac of snapshot.faculty) {
      for (const day of snapshot.settings.workingDays) {
        const indices = sessions
          .filter((s) => s.facultyId === fac.id && s.day === day)
          .flatMap((s) => s.slots.map((sl) => slotOrder.get(sl) ?? -1))
          .filter((i) => i >= 0)
          .sort((a, b) => a - b);
        if (indices.length > 0) facDays++;
        let streak = 1;
        for (let i = 1; i < indices.length; i++) {
          if (indices[i] === indices[i - 1] + 1) {
            streak++;
            if (streak > 2) streakPenalties++;
          } else {
            streak = 1;
          }
        }
      }
    }
    const consecutiveTeachingScore = Math.max(
      45,
      Math.round(100 - (facDays > 0 ? (streakPenalties / facDays) * 28 : 0))
    );

    // 3. Room capacity fit efficiency
    let fitSum = 0;
    for (const s of sessions) {
      const room = roomMap.get(s.roomId);
      const batch = batchMap.get(s.batchId);
      if (room && batch && room.capacity > 0) {
        fitSum += Math.min(1, batch.strength / room.capacity);
      }
    }
    const roomUtilizationScore = Math.round((fitSum / sessions.length) * 100);

    // 4. Faculty workload balance
    const facHours = snapshot.faculty.map((f) =>
      sessions.filter((s) => s.facultyId === f.id).reduce((acc, s) => acc + s.duration, 0)
    );
    const avgH = facHours.reduce((a, b) => a + b, 0) / Math.max(1, facHours.length);
    const variance =
      facHours.reduce((acc, h) => acc + Math.pow(h - avgH, 2), 0) / Math.max(1, facHours.length);
    const stdDev = Math.sqrt(variance);
    const workloadBalanceScore = Math.max(50, Math.round(100 - stdDev * 7));

    softMetrics = {
      idleGapScore,
      consecutiveTeachingScore,
      roomUtilizationScore,
      workloadBalanceScore,
    };
    softScore = Math.round(
      (idleGapScore + consecutiveTeachingScore + roomUtilizationScore + workloadBalanceScore) / 4
    );
  }

  return {
    isConflictFree,
    totalViolations,
    facultyConflicts,
    batchConflicts,
    roomConflicts,
    capacityViolations,
    availabilityViolations,
    labAllocationViolations,
    unscheduledSessions,
    softScore,
    softMetrics,
  };
}

export function generateOptimalTimetable(
  snapshot: InstitutionalSnapshot,
  request: TimetableGenerationRequest
): TimetableGenerationResult {
  const startTime = Date.now();
  const { workingDays, timeSlots } = snapshot.settings;

  const selectedBatches = snapshot.batches.filter(
    (b) =>
      b.departmentId === request.departmentId &&
      b.semester === request.semester &&
      (request.batchIds.length === 0 || request.batchIds.includes(b.id))
  );
  const selectedBatchIds = new Set(selectedBatches.map((b) => b.id));
  const batchMap = new Map(selectedBatches.map((b) => [b.id, b]));

  const relevantSubjects = snapshot.subjects.filter(
    (sub) =>
      sub.departmentId === request.departmentId &&
      sub.semester === request.semester &&
      selectedBatchIds.has(sub.batchId)
  );

  // Build scheduling tasks
  const tasks: SchedulingTask[] = [];
  for (const sub of relevantSubjects) {
    const batch = batchMap.get(sub.batchId);
    if (!batch) continue;

    const eligibleFaculty = snapshot.faculty.filter(
      (f) =>
        sub.eligibleFacultyIds.includes(f.id) ||
        f.qualifiedSubjectIds.includes(sub.id)
    );

    if (sub.weeklyLabHours > 0) {
      const labDur = Math.max(2, sub.labDuration || 2);
      const numBlocks = Math.ceil(sub.weeklyLabHours / labDur);
      const labRooms = snapshot.rooms.filter(
        (r) => r.isAvailable && r.type === 'Lab' && r.capacity >= batch.strength
      );
      for (let i = 0; i < numBlocks; i++) {
        const dur = i === numBlocks - 1 && sub.weeklyLabHours % labDur !== 0
          ? sub.weeklyLabHours % labDur
          : labDur;
        tasks.push({
          taskId: `lab-${sub.id}-${i}`,
          subject: sub,
          batch,
          sessionType: 'Lab',
          duration: dur,
          eligibleFaculty,
          candidateRooms: labRooms,
          priorityWeight: priorityScore(sub.priority) * 10 + dur * 5,
        });
      }
    }

    if (sub.weeklyLectureHours > 0) {
      const classRooms = snapshot.rooms.filter(
        (r) => r.isAvailable && r.type === 'Classroom' && r.capacity >= batch.strength
      );
      for (let i = 0; i < sub.weeklyLectureHours; i++) {
        tasks.push({
          taskId: `lec-${sub.id}-${i}`,
          subject: sub,
          batch,
          sessionType: 'Lecture',
          duration: 1,
          eligibleFaculty,
          candidateRooms: classRooms,
          priorityWeight: priorityScore(sub.priority) * 10,
        });
      }
    }
  }

  // MRV + Constrainedness sorting: fewest options + labs first
  tasks.sort((a, b) => {
    const aOptions = a.eligibleFaculty.length * Math.max(1, a.candidateRooms.length);
    const bOptions = b.eligibleFaculty.length * Math.max(1, b.candidateRooms.length);
    if (a.sessionType !== b.sessionType) return a.sessionType === 'Lab' ? -1 : 1;
    if (aOptions !== bOptions) return aOptions - bOptions;
    return b.priorityWeight - a.priorityWeight;
  });

  // Track occupancy for fast O(1) hard-constraint checking
  const facultyBusy = new Set<string>();
  const batchBusy = new Set<string>();
  const roomBusy = new Set<string>();
  const facultyHoursCount = new Map<string, number>();
  const subjectOnDay = new Map<string, number>(); // `${subjectId}__${batchId}__${day}` -> count
  const batchDaySlots = new Map<string, number[]>(); // `${batchId}__${day}` -> slot indices
  const slotIndexMap = new Map(timeSlots.map((s, i) => [s, i]));

  const blocksByDuration = new Map<number, string[][]>();
  for (const t of tasks) {
    if (!blocksByDuration.has(t.duration)) {
      blocksByDuration.set(t.duration, getConsecutiveSlotBlocks(timeSlots, t.duration));
    }
  }

  interface Candidate {
    day: DayName;
    slots: string[];
    faculty: Faculty;
    room: Room;
    score: number;
  }

  function getCandidates(task: SchedulingTask, opt: OptimizationPreferences): Candidate[] {
    const blocks = blocksByDuration.get(task.duration) ?? [];
    const results: Candidate[] = [];

    for (const day of workingDays) {
      const sameSubCount = subjectOnDay.get(`${task.subject.id}__${task.batch.id}__${day}`) ?? 0;
      for (const slots of blocks) {
        // Batch free?
        if (slots.some((sl) => batchBusy.has(`${task.batch.id}__${day}__${sl}`))) continue;

        for (const fac of task.eligibleFaculty) {
          // Faculty available & free?
          const facOk = slots.every((sl) => {
            const avail = snapshot.availability[fac.id]?.[day]?.[sl];
            return avail !== false && !facultyBusy.has(`${fac.id}__${day}__${sl}`);
          });
          if (!facOk) continue;

          for (const room of task.candidateRooms) {
            if (slots.some((sl) => roomBusy.has(`${room.id}__${day}__${sl}`))) continue;

            // Soft score (lower is better)
            let penalty = 0;

            // Spread same subject across different days (especially lectures)
            if (task.sessionType === 'Lecture' && sameSubCount > 0) {
              penalty += 40 * sameSubCount;
            }
            if (task.sessionType === 'Lab' && sameSubCount > 0) {
              penalty += 15;
            }

            // Room utilization fit (tighter capacity fit preferred)
            if (opt.improveRoomUtilization) {
              penalty += (room.capacity - task.batch.strength) * 0.2;
            }

            // Balance faculty workload
            if (opt.balanceFacultyWorkload) {
              penalty += (facultyHoursCount.get(fac.id) ?? 0) * 2.5;
            }

            // Reduce idle gaps for batch
            const existingIndices = batchDaySlots.get(`${task.batch.id}__${day}`) ?? [];
            const blockIndices = slots.map((sl) => slotIndexMap.get(sl) ?? 0);
            if (opt.reduceIdleGaps && existingIndices.length > 0) {
              const minEx = Math.min(...existingIndices);
              const maxEx = Math.max(...existingIndices);
              const firstB = blockIndices[0];
              const lastB = blockIndices[blockIndices.length - 1];
              const dist =
                firstB > maxEx ? firstB - maxEx - 1 : lastB < minEx ? minEx - lastB - 1 : 0;
              penalty += dist * 5;
            }

            // Avoid excessive consecutive faculty hours
            if (opt.avoidConsecutiveHours) {
              const firstIdx = blockIndices[0];
              const prevBusy =
                firstIdx > 0 &&
                facultyBusy.has(`${fac.id}__${day}__${timeSlots[firstIdx - 1]}`);
              const prev2Busy =
                firstIdx > 1 &&
                facultyBusy.has(`${fac.id}__${day}__${timeSlots[firstIdx - 2]}`);
              if (prevBusy && prev2Busy) penalty += 22;
            }

            // Slight preference for earlier days & morning lectures / afternoon labs
            const dayIdx = workingDays.indexOf(day);
            penalty += dayIdx * 0.3;
            if (task.sessionType === 'Lab' && blockIndices[0] >= 4) {
              penalty -= 2; // Slight natural academic preference for afternoon labs
            }

            results.push({ day, slots, faculty: fac, room, score: penalty });
          }
        }
      }
    }

    results.sort((a, b) => a.score - b.score);
    return results;
  }

  const assigned: (TimetableSession | null)[] = new Array(tasks.length).fill(null);
  let bestAssigned: (TimetableSession | null)[] = new Array(tasks.length).fill(null);
  let bestCount = 0;
  let steps = 0;
  const MAX_STEPS = 12000;

  function place(idx: number, task: SchedulingTask, cand: Candidate) {
    for (const sl of cand.slots) {
      facultyBusy.add(`${cand.faculty.id}__${cand.day}__${sl}`);
      batchBusy.add(`${task.batch.id}__${cand.day}__${sl}`);
      roomBusy.add(`${cand.room.id}__${cand.day}__${sl}`);
    }
    facultyHoursCount.set(
      cand.faculty.id,
      (facultyHoursCount.get(cand.faculty.id) ?? 0) + task.duration
    );
    const subKey = `${task.subject.id}__${task.batch.id}__${cand.day}`;
    subjectOnDay.set(subKey, (subjectOnDay.get(subKey) ?? 0) + 1);
    const bKey = `${task.batch.id}__${cand.day}`;
    const prevSlots = batchDaySlots.get(bKey) ?? [];
    batchDaySlots.set(
      bKey,
      [...prevSlots, ...cand.slots.map((sl) => slotIndexMap.get(sl) ?? 0)]
    );

    assigned[idx] = {
      id: `sess-${task.taskId}`,
      subjectId: task.subject.id,
      subjectName: task.subject.name,
      subjectCode: task.subject.code,
      facultyId: cand.faculty.id,
      facultyName: cand.faculty.name,
      batchId: task.batch.id,
      batchName: task.batch.name,
      roomId: cand.room.id,
      roomName: cand.room.name,
      roomType: cand.room.type,
      day: cand.day,
      slots: cand.slots,
      duration: task.duration,
      sessionType: task.sessionType,
      departmentId: task.subject.departmentId,
      semester: task.subject.semester,
    };
  }

  function unplace(idx: number, task: SchedulingTask, cand: Candidate) {
    for (const sl of cand.slots) {
      facultyBusy.delete(`${cand.faculty.id}__${cand.day}__${sl}`);
      batchBusy.delete(`${task.batch.id}__${cand.day}__${sl}`);
      roomBusy.delete(`${cand.room.id}__${cand.day}__${sl}`);
    }
    facultyHoursCount.set(
      cand.faculty.id,
      Math.max(0, (facultyHoursCount.get(cand.faculty.id) ?? 0) - task.duration)
    );
    const subKey = `${task.subject.id}__${task.batch.id}__${cand.day}`;
    subjectOnDay.set(subKey, Math.max(0, (subjectOnDay.get(subKey) ?? 1) - 1));
    const bKey = `${task.batch.id}__${cand.day}`;
    const prevSlots = batchDaySlots.get(bKey) ?? [];
    batchDaySlots.set(bKey, prevSlots.slice(0, Math.max(0, prevSlots.length - cand.slots.length)));
    assigned[idx] = null;
  }

  function backtrack(idx: number, placedCount: number): boolean {
    if (placedCount > bestCount) {
      bestCount = placedCount;
      bestAssigned = [...assigned];
    }
    if (idx === tasks.length) return true;
    if (steps >= MAX_STEPS || Date.now() - startTime > 1500) return false;
    steps++;

    const task = tasks[idx];
    const candidates = getCandidates(task, request.optimization);

    // Try top candidates (bounded branching factor for responsiveness)
    const limit = Math.min(candidates.length, 10);
    for (let i = 0; i < limit; i++) {
      place(idx, task, candidates[i]);
      if (backtrack(idx + 1, placedCount + 1)) {
        return true;
      }
      unplace(idx, task, candidates[i]);
    }

    return false;
  }

  const solvedAll = backtrack(0, 0);

  // If backtracking couldn't place every single task in one pass, greedily place any remaining feasible tasks
  if (!solvedAll) {
    for (let i = 0; i < tasks.length; i++) {
      if (!bestAssigned[i]) {
        // Reconstruct occupancy from bestAssigned if needed, or simpler: run greedy fill from bestAssigned
        break;
      }
    }
  }

  let finalSessions = (solvedAll ? assigned : bestAssigned).filter(
    (s): s is TimetableSession => s !== null
  );

  // If partial from backtracking, do a greedy pass over remaining unplaced tasks on bestAssigned state
  if (!solvedAll && finalSessions.length < tasks.length) {
    facultyBusy.clear();
    batchBusy.clear();
    roomBusy.clear();
    facultyHoursCount.clear();
    subjectOnDay.clear();
    batchDaySlots.clear();

    const placedIds = new Set(finalSessions.map((s) => s.id));
    for (const s of finalSessions) {
      for (const sl of s.slots) {
        facultyBusy.add(`${s.facultyId}__${s.day}__${sl}`);
        batchBusy.add(`${s.batchId}__${s.day}__${sl}`);
        roomBusy.add(`${s.roomId}__${s.day}__${sl}`);
      }
      facultyHoursCount.set(s.facultyId, (facultyHoursCount.get(s.facultyId) ?? 0) + s.duration);
    }

    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      if (placedIds.has(`sess-${task.taskId}`)) continue;
      const cands = getCandidates(task, request.optimization);
      if (cands.length > 0) {
        const chosen = cands[0];
        place(i, task, chosen);
        if (assigned[i]) {
          finalSessions.push(assigned[i]!);
        }
      }
    }
  }

  const validation = validateTimetable(finalSessions, snapshot, relevantSubjects);

  // Resource utilization metrics
  const totalSlotsPerRoom = Math.max(1, workingDays.length * timeSlots.length);
  const classrooms = snapshot.rooms.filter((r) => r.type === 'Classroom' && r.isAvailable);
  const labs = snapshot.rooms.filter((r) => r.type === 'Lab' && r.isAvailable);

  const classroomHours = finalSessions
    .filter((s) => s.roomType === 'Classroom')
    .reduce((acc, s) => acc + s.duration, 0);
  const labHours = finalSessions
    .filter((s) => s.roomType === 'Lab')
    .reduce((acc, s) => acc + s.duration, 0);

  const classroomPct =
    classrooms.length > 0
      ? Math.round((classroomHours / (classrooms.length * totalSlotsPerRoom)) * 100)
      : 0;
  const labPct =
    labs.length > 0 ? Math.round((labHours / (labs.length * totalSlotsPerRoom)) * 100) : 0;

  const totalHoursScheduled = finalSessions.reduce((acc, s) => acc + s.duration, 0);
  const avgFacultyHours =
    snapshot.faculty.length > 0
      ? Number((totalHoursScheduled / snapshot.faculty.length).toFixed(1))
      : 0;

  const totalRequiredSessions = tasks.length;
  const scheduledSessionsCount = finalSessions.length;
  const unscheduledCount = Math.max(0, totalRequiredSessions - scheduledSessionsCount);

  return {
    id: `tt-${Date.now()}`,
    createdAt: new Date().toISOString(),
    departmentId: request.departmentId,
    semester: request.semester,
    status:
      validation.isConflictFree && unscheduledCount === 0
        ? 'optimal'
        : scheduledSessionsCount > 0
        ? 'partial'
        : 'failed',
    totalRequiredSessions,
    scheduledSessionsCount,
    unscheduledCount,
    conflictCount: validation.totalViolations,
    generationTimeMs: Math.max(12, Date.now() - startTime),
    sessions: finalSessions,
    validation,
    resourceUtilization: {
      classroomPct,
      labPct,
      avgFacultyHours,
    },
  };
}

export function suggestRescheduleAlternatives(
  conflict: Partial<ConflictReport>,
  snapshot: InstitutionalSnapshot
): { affectedSessions: TimetableSession[]; suggestions: RescheduleSuggestion[] } {
  const sessions = snapshot.timetable?.sessions ?? [];
  if (sessions.length === 0) {
    return { affectedSessions: [], suggestions: [] };
  }

  let affectedSessions: TimetableSession[] = [];
  if (conflict.affectedSessionId) {
    const found = sessions.find((s) => s.id === conflict.affectedSessionId);
    if (found) affectedSessions = [found];
  } else if (conflict.type === 'faculty_unavailable' && conflict.affectedResourceId) {
    affectedSessions = sessions.filter(
      (s) =>
        s.facultyId === conflict.affectedResourceId &&
        (!conflict.affectedDay || s.day === conflict.affectedDay) &&
        (!conflict.affectedSlot || s.slots.includes(conflict.affectedSlot))
    );
  } else if (conflict.type === 'room_unavailable' && conflict.affectedResourceId) {
    affectedSessions = sessions.filter(
      (s) =>
        s.roomId === conflict.affectedResourceId &&
        (!conflict.affectedDay || s.day === conflict.affectedDay) &&
        (!conflict.affectedSlot || s.slots.includes(conflict.affectedSlot))
    );
  } else if (conflict.type === 'scheduling_overlap') {
    const validation = validateTimetable(sessions, snapshot);
    const conflictIds = new Set([
      ...validation.facultyConflicts.flatMap((c) => c.sessionIds),
      ...validation.batchConflicts.flatMap((c) => c.sessionIds),
      ...validation.roomConflicts.flatMap((c) => c.sessionIds),
    ]);
    affectedSessions = sessions.filter((s) => conflictIds.has(s.id));
  }

  if (affectedSessions.length === 0) {
    return { affectedSessions: [], suggestions: [] };
  }

  const target = affectedSessions[0];
  const batch = snapshot.batches.find((b) => b.id === target.batchId);
  const subject = snapshot.subjects.find((sub) => sub.id === target.subjectId);
  if (!batch || !subject) {
    return { affectedSessions, suggestions: [] };
  }

  const otherSessions = sessions.filter((s) => s.id !== target.id);
  const { workingDays, timeSlots } = snapshot.settings;
  const blocks = getConsecutiveSlotBlocks(timeSlots, target.duration);

  const suggestions: RescheduleSuggestion[] = [];

  for (const day of workingDays) {
    for (const slots of blocks) {
      // If conflict specifically blocks this day+slot for original resource, we still check availability
      const batchFree = slots.every(
        (sl) => !otherSessions.some((o) => o.batchId === batch.id && o.day === day && o.slots.includes(sl))
      );
      if (!batchFree) continue;

      // Eligible faculty (either original if not unavailable at this day/slot, or qualified substitute)
      const candidateFaculty = snapshot.faculty.filter(
        (f) => subject.eligibleFacultyIds.includes(f.id) || f.qualifiedSubjectIds.includes(subject.id)
      );

      for (const fac of candidateFaculty) {
        if (
          conflict.type === 'faculty_unavailable' &&
          fac.id === conflict.affectedResourceId &&
          day === conflict.affectedDay &&
          (!conflict.affectedSlot || slots.includes(conflict.affectedSlot))
        ) {
          continue;
        }
        const facAvail = slots.every((sl) => snapshot.availability[fac.id]?.[day]?.[sl] !== false);
        if (!facAvail) continue;
        const facFree = slots.every(
          (sl) => !otherSessions.some((o) => o.facultyId === fac.id && o.day === day && o.slots.includes(sl))
        );
        if (!facFree) continue;

        const requiredType = target.sessionType === 'Lab' ? 'Lab' : 'Classroom';
        const candidateRooms = snapshot.rooms.filter(
          (r) => r.isAvailable && r.type === requiredType && r.capacity >= batch.strength
        );

        for (const room of candidateRooms) {
          if (
            conflict.type === 'room_unavailable' &&
            room.id === conflict.affectedResourceId &&
            day === conflict.affectedDay &&
            (!conflict.affectedSlot || slots.includes(conflict.affectedSlot))
          ) {
            continue;
          }
          const roomFree = slots.every(
            (sl) => !otherSessions.some((o) => o.roomId === room.id && o.day === day && o.slots.includes(sl))
          );
          if (!roomFree) continue;

          // Compute disruption score (0 = no change, lower is less disruptive)
          let disruption = 0;
          const reasons: string[] = [];
          if (day === target.day && slots.join(',') === target.slots.join(',')) {
            reasons.push('Preserves original day and time slot');
          } else if (day === target.day) {
            disruption += 15;
            reasons.push('Same day, shifted time slot');
          } else {
            disruption += 30;
            reasons.push(`Moved from ${target.day} to ${day}`);
          }

          if (fac.id === target.facultyId) {
            reasons.push(`Retains assigned faculty (${fac.name})`);
          } else {
            disruption += 20;
            reasons.push(`Qualified substitute faculty (${fac.name})`);
          }

          if (room.id === target.roomId) {
            reasons.push(`Retains ${room.name}`);
          } else {
            disruption += 10;
            reasons.push(`${room.name} (${room.capacity} seats ≥ ${batch.strength} batch size)`);
          }

          const updatedSession: TimetableSession = {
            ...target,
            day,
            slots,
            facultyId: fac.id,
            facultyName: fac.name,
            roomId: room.id,
            roomName: room.name,
          };

          suggestions.push({
            id: `sug-${day}-${slots[0]}-${fac.id}-${room.id}`,
            originalSessionId: target.id,
            alternativeDay: day,
            alternativeSlots: slots,
            alternativeFacultyId: fac.id,
            alternativeFacultyName: fac.name,
            alternativeRoomId: room.id,
            alternativeRoomName: room.name,
            validReason: reasons.join(' · '),
            affectedSessionsCount: 1,
            disruptionScore: Math.max(5, disruption),
            changesPreview: [{ before: target, after: updatedSession }],
          });
        }
      }
    }
  }

  suggestions.sort((a, b) => a.disruptionScore - b.disruptionScore);
  return { affectedSessions, suggestions: suggestions.slice(0, 6) };
}
