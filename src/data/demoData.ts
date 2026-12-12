import type {
  AppSettings,
  DayName,
  Department,
  Faculty,
  FacultyAvailabilityMap,
  InstitutionalSnapshot,
  Room,
  StudentBatch,
  Subject,
} from '../types/index.ts';

export const ALL_DAYS: DayName[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const DEFAULT_TIME_SLOTS: string[] = [
  '09:00–10:00',
  '10:00–11:00',
  '11:00–12:00',
  '12:00–13:00',
  '14:00–15:00',
  '15:00–16:00',
  '16:00–17:00',
];

export const DEFAULT_DEPARTMENTS: Department[] = [
  {
    id: 'dept-cse',
    name: 'Computer Science and Engineering',
    code: 'CSE',
    description: 'Core computing, algorithms, systems architecture, and machine learning programs.',
  },
];

export const DEFAULT_BATCHES: StudentBatch[] = [
  {
    id: 'batch-cse-a',
    name: 'CSE-A',
    departmentId: 'dept-cse',
    semester: 5,
    strength: 60,
    academicYear: '2026–2027',
  },
  {
    id: 'batch-cse-b',
    name: 'CSE-B',
    departmentId: 'dept-cse',
    semester: 5,
    strength: 55,
    academicYear: '2026–2027',
  },
];

export const DEFAULT_FACULTY: Faculty[] = [
  {
    id: 'fac-priya',
    name: 'Dr. Priya',
    facultyCode: 'CSE-F01',
    departmentId: 'dept-cse',
    designation: 'Professor',
    email: 'priya@university.edu',
    qualifiedSubjectIds: ['sub-python-a', 'sub-python-b', 'sub-ml-a', 'sub-ml-b'],
  },
  {
    id: 'fac-rahul',
    name: 'Prof. Rahul',
    facultyCode: 'CSE-F02',
    departmentId: 'dept-cse',
    designation: 'Associate Professor',
    email: 'rahul@university.edu',
    qualifiedSubjectIds: ['sub-ds-a', 'sub-ds-b', 'sub-os-a', 'sub-os-b'],
  },
  {
    id: 'fac-ananya',
    name: 'Dr. Ananya',
    facultyCode: 'CSE-F03',
    departmentId: 'dept-cse',
    designation: 'Professor',
    email: 'ananya@university.edu',
    qualifiedSubjectIds: ['sub-dbms-a', 'sub-dbms-b', 'sub-ml-a', 'sub-ml-b'],
  },
  {
    id: 'fac-kiran',
    name: 'Prof. Kiran',
    facultyCode: 'CSE-F04',
    departmentId: 'dept-cse',
    designation: 'Assistant Professor',
    email: 'kiran@university.edu',
    qualifiedSubjectIds: ['sub-cn-a', 'sub-cn-b', 'sub-os-a', 'sub-os-b', 'sub-ds-a', 'sub-ds-b'],
  },
];

export const DEFAULT_ROOMS: Room[] = [
  {
    id: 'room-101',
    name: 'Room 101',
    type: 'Classroom',
    capacity: 70,
    building: 'Academic Block A',
    facilities: ['4K Projector', 'Acoustic Mic', 'Smart Board'],
    isAvailable: true,
  },
  {
    id: 'room-102',
    name: 'Room 102',
    type: 'Classroom',
    capacity: 60,
    building: 'Academic Block A',
    facilities: ['Projector', 'Whiteboard', 'Lecture Capture'],
    isAvailable: true,
  },
  {
    id: 'room-lab-201',
    name: 'Lab 201',
    type: 'Lab',
    capacity: 40,
    building: 'Computing Wing B',
    facilities: ['40 Workstations', 'Ubuntu Linux', 'GPU Node'],
    isAvailable: true,
  },
  {
    id: 'room-lab-202',
    name: 'Lab 202',
    type: 'Lab',
    capacity: 50,
    building: 'Computing Wing B',
    facilities: ['50 Workstations', 'Network Simulator', 'Dual-Boot'],
    isAvailable: true,
  },
  {
    id: 'room-lab-203',
    name: 'Lab 203',
    type: 'Lab',
    capacity: 65,
    building: 'Computing Wing B',
    facilities: ['65 Workstations', 'Python & ML Stack', 'Smart Projector'],
    isAvailable: true,
  },
];

export const DEFAULT_SUBJECTS: Subject[] = [
  {
    id: 'sub-python-a',
    name: 'Python Programming',
    code: 'CS501',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-a',
    eligibleFacultyIds: ['fac-priya'],
    weeklyLectureHours: 3,
    weeklyLabHours: 2,
    sessionType: 'Lecture + Lab',
    requiredRoomType: 'Lab',
    labDuration: 2,
    priority: 'High',
  },
  {
    id: 'sub-ds-a',
    name: 'Data Structures',
    code: 'CS502',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-a',
    eligibleFacultyIds: ['fac-rahul', 'fac-kiran'],
    weeklyLectureHours: 3,
    weeklyLabHours: 2,
    sessionType: 'Lecture + Lab',
    requiredRoomType: 'Lab',
    labDuration: 2,
    priority: 'High',
  },
  {
    id: 'sub-dbms-a',
    name: 'Database Management Systems',
    code: 'CS503',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-a',
    eligibleFacultyIds: ['fac-ananya'],
    weeklyLectureHours: 3,
    weeklyLabHours: 2,
    sessionType: 'Lecture + Lab',
    requiredRoomType: 'Lab',
    labDuration: 2,
    priority: 'High',
  },
  {
    id: 'sub-os-a',
    name: 'Operating Systems',
    code: 'CS504',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-a',
    eligibleFacultyIds: ['fac-rahul', 'fac-kiran'],
    weeklyLectureHours: 3,
    weeklyLabHours: 0,
    sessionType: 'Lecture',
    requiredRoomType: 'Classroom',
    labDuration: 0,
    priority: 'Medium',
  },
  {
    id: 'sub-cn-a',
    name: 'Computer Networks',
    code: 'CS505',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-a',
    eligibleFacultyIds: ['fac-kiran'],
    weeklyLectureHours: 3,
    weeklyLabHours: 0,
    sessionType: 'Lecture',
    requiredRoomType: 'Classroom',
    labDuration: 0,
    priority: 'Medium',
  },
  {
    id: 'sub-ml-a',
    name: 'Machine Learning',
    code: 'CS506',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-a',
    eligibleFacultyIds: ['fac-priya', 'fac-ananya'],
    weeklyLectureHours: 3,
    weeklyLabHours: 2,
    sessionType: 'Lecture + Lab',
    requiredRoomType: 'Lab',
    labDuration: 2,
    priority: 'High',
  },
  // CSE-B subjects
  {
    id: 'sub-python-b',
    name: 'Python Programming',
    code: 'CS501',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-b',
    eligibleFacultyIds: ['fac-priya'],
    weeklyLectureHours: 3,
    weeklyLabHours: 2,
    sessionType: 'Lecture + Lab',
    requiredRoomType: 'Lab',
    labDuration: 2,
    priority: 'High',
  },
  {
    id: 'sub-ds-b',
    name: 'Data Structures',
    code: 'CS502',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-b',
    eligibleFacultyIds: ['fac-rahul', 'fac-kiran'],
    weeklyLectureHours: 3,
    weeklyLabHours: 2,
    sessionType: 'Lecture + Lab',
    requiredRoomType: 'Lab',
    labDuration: 2,
    priority: 'High',
  },
  {
    id: 'sub-dbms-b',
    name: 'Database Management Systems',
    code: 'CS503',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-b',
    eligibleFacultyIds: ['fac-ananya'],
    weeklyLectureHours: 3,
    weeklyLabHours: 0,
    sessionType: 'Lecture',
    requiredRoomType: 'Classroom',
    labDuration: 0,
    priority: 'Medium',
  },
  {
    id: 'sub-os-b',
    name: 'Operating Systems',
    code: 'CS504',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-b',
    eligibleFacultyIds: ['fac-rahul', 'fac-kiran'],
    weeklyLectureHours: 3,
    weeklyLabHours: 0,
    sessionType: 'Lecture',
    requiredRoomType: 'Classroom',
    labDuration: 0,
    priority: 'Medium',
  },
  {
    id: 'sub-cn-b',
    name: 'Computer Networks',
    code: 'CS505',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-b',
    eligibleFacultyIds: ['fac-kiran'],
    weeklyLectureHours: 3,
    weeklyLabHours: 2,
    sessionType: 'Lecture + Lab',
    requiredRoomType: 'Lab',
    labDuration: 2,
    priority: 'Medium',
  },
  {
    id: 'sub-ml-b',
    name: 'Machine Learning',
    code: 'CS506',
    departmentId: 'dept-cse',
    semester: 5,
    batchId: 'batch-cse-b',
    eligibleFacultyIds: ['fac-priya', 'fac-ananya'],
    weeklyLectureHours: 2,
    weeklyLabHours: 0,
    sessionType: 'Lecture',
    requiredRoomType: 'Classroom',
    labDuration: 0,
    priority: 'Low',
  },
];

export function buildDefaultAvailability(facultyList: Faculty[]): FacultyAvailabilityMap {
  const map: FacultyAvailabilityMap = {};
  for (const fac of facultyList) {
    const daysMap: Record<DayName, Record<string, boolean>> = {} as Record<
      DayName,
      Record<string, boolean>
    >;
    for (const day of ALL_DAYS) {
      const slotMap: Record<string, boolean> = {};
      for (const slot of DEFAULT_TIME_SLOTS) {
        // Realistic slight variations so availability grid looks authentic
        if (day === 'Saturday' && (slot === '15:00–16:00' || slot === '16:00–17:00')) {
          slotMap[slot] = false;
        } else if (fac.id === 'fac-priya' && day === 'Friday' && slot === '16:00–17:00') {
          slotMap[slot] = false;
        } else if (fac.id === 'fac-rahul' && day === 'Wednesday' && slot === '09:00–10:00') {
          slotMap[slot] = false;
        } else {
          slotMap[slot] = true;
        }
      }
      daysMap[day] = slotMap;
    }
    map[fac.id] = daysMap;
  }
  return map;
}

export const DEFAULT_SETTINGS: AppSettings = {
  institutionName: 'National Institute of Engineering & Technology',
  academicYear: '2026–2027',
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  timeSlots: DEFAULT_TIME_SLOTS,
  defaultClassroomCapacity: 65,
  defaultLabCapacity: 50,
  optimization: {
    reduceIdleGaps: true,
    avoidConsecutiveHours: true,
    improveRoomUtilization: true,
    balanceFacultyWorkload: true,
    minimizeRescheduleDisruption: true,
  },
  notifications: {
    onGeneration: true,
    onConflict: true,
    onReschedule: true,
  },
  apiBaseUrl: '',
};

export function createInitialDemoSnapshot(): InstitutionalSnapshot {
  return {
    departments: DEFAULT_DEPARTMENTS,
    batches: DEFAULT_BATCHES,
    faculty: DEFAULT_FACULTY,
    rooms: DEFAULT_ROOMS,
    subjects: DEFAULT_SUBJECTS,
    availability: buildDefaultAvailability(DEFAULT_FACULTY),
    timetable: null,
    conflicts: [],
    rescheduleHistory: [],
    activities: [
      {
        id: 'act-init-1',
        activity: 'Loaded institutional demo dataset (CSE Dept, 2 Batches, 4 Faculty, 5 Rooms)',
        user: 'System Administrator',
        timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
        resource: 'CSE · Semester 5',
        status: 'info',
      },
      {
        id: 'act-init-2',
        activity: 'Registered 12 subject allocations across CSE-A and CSE-B',
        user: 'Dr. Eleanor Vance',
        timestamp: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
        resource: 'Subject Catalog',
        status: 'success',
      },
    ],
    settings: DEFAULT_SETTINGS,
  };
}
