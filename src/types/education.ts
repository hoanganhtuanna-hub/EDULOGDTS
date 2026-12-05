export type Semester = 'HK1' | 'HK2';
export type PlanStatus = 'planned' | 'in_progress' | 'completed';
export type LessonRating = 'Tốt' | 'Khá' | 'Trung bình' | 'Yếu';
export type AttendanceStatus = 'excused' | 'unexcused' | 'late';
export type ConductLevel = 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt';
export type AcademicRank = 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt' | 'Chưa có';

export const BLUEPRINT_LIMITS = {
  SCHOOL_NAME_MAX: 150,
  CODE_MAX: 24,
  NAME_MAX: 100,
  CLASS_NAME_MAX: 32,
  SUBJECT_NAME_MAX: 60,
  CHAPTER_MAX: 120,
  LESSON_TITLE_MAX: 200,
  NOTES_MAX: 400,
  COMMENT_MAX: 500,
  HOMEWORK_MAX: 300,
  ABSENT_SUMMARY_MAX: 600,
  CODE_REGEX: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface SchoolMeta {
  id: string;
  schoolName: string;
  academicYear: string;
  currentSemester: Semester;
  currentWeek: number;
  seeded: boolean;
  logoDataUrl: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  headTeacherName: string;
  subjectFocus: string;
  description: string;
}

export interface Teacher {
  id: string;
  code: string;
  fullName: string;
  department: string;
  primarySubject: string;
  homeroomClass: string;
  targetPeriodsPerWeek: number;
}

export interface SchoolClass {
  id: string;
  name: string;
  gradeLevel: number;
  academicYear: string;
  homeroomTeacherId: string;
  homeroomTeacherName: string;
  studentCount: number;
  room: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  department: string;
  totalPeriodsHK1: number;
  totalPeriodsHK2: number;
}

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  classId: string;
  className: string;
  gender: 'Nam' | 'Nữ';
  conduct: ConductLevel;
  status: 'active' | 'transferred';
}

export interface TeachingPlan {
  id: string;
  teacherId: string;
  teacherName: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  semester: Semester;
  lessonNumber: number;
  chapter: string;
  lessonTitle: string;
  plannedWeek: number;
  periodsCount: number;
  status: PlanStatus;
  completedDate: string;
  logEntryId: string;
  notes: string;
}

export interface TimetableSlot {
  id: string;
  semester: Semester;
  dayOfWeek: number; // 2..7 (Thứ 2 .. Thứ 7)
  period: number; // 1..10
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  room: string;
}

export interface LogbookEntry {
  id: string;
  semester: Semester;
  weekNumber: number;
  date: string;
  dayOfWeek: number;
  period: number;
  timetableSlotId: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  teachingPlanId: string;
  lessonNumber: number;
  lessonTitle: string;
  totalStudents: number;
  absentCount: number;
  absentSummary: string;
  lessonRating: LessonRating;
  lessonScore: number;
  comment: string;
  homework: string;
}

export interface AttendanceRecord {
  id: string;
  logEntryId: string;
  semester: Semester;
  weekNumber: number;
  date: string;
  period: number;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  status: AttendanceStatus;
  note: string;
}

export interface PeriodicGrade {
  id: string;
  semester: Semester;
  academicYear: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  tx1: number; // -1 if ungraded
  tx2: number;
  tx3: number;
  gk: number;
  ck: number;
  avgScore: number;
  rankLabel: AcademicRank;
  teacherNote: string;
}

export interface StudentAttendanceSummary {
  student: Student;
  totalPeriodsLogged: number;
  excusedCount: number;
  unexcusedCount: number;
  lateCount: number;
  presentPeriods: number;
  attendanceRate: number;
}

export interface StudentFinalSummary {
  student: Student;
  subjectAverages: Record<string, number>; // subjectId -> avgScore (-1 if none)
  overallAverage: number;
  academicRank: AcademicRank;
  conduct: ConductLevel;
  titleAward: 'Học sinh Xuất sắc' | 'Học sinh Giỏi' | 'Học sinh Tiên tiến' | 'Đạt' | 'Chưa đạt';
  attendanceRate: number;
  excusedCount: number;
  unexcusedCount: number;
}

export interface TeacherProgressSummary {
  teacher: Teacher;
  totalPlannedLessons: number;
  completedLessons: number;
  inProgressLessons: number;
  behindScheduleLessons: number;
  completionRate: number;
  weeklyTimetableSlots: number;
  loggedEntriesCount: number;
  avgLessonScore: number;
}

export function sanitizeText(value: string, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

export function sanitizeId(value: string): string {
  const cleaned = (value ?? '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'id_default';
}

export function computeSubjectAverage(
  tx1: number,
  tx2: number,
  tx3: number,
  gk: number,
  ck: number,
): { avgScore: number; rankLabel: AcademicRank } {
  const txScores = [tx1, tx2, tx3].filter((s) => s >= 0 && s <= 10);
  if (gk < 0 || ck < 0) {
    // Allow partial preview if needed, but official average requires GK & CK
    if (txScores.length === 0 && gk < 0 && ck < 0) {
      return { avgScore: -1, rankLabel: 'Chưa có' };
    }
    const numerator =
      txScores.reduce((acc, v) => acc + v, 0) +
      (gk >= 0 ? gk * 2 : 0) +
      (ck >= 0 ? ck * 3 : 0);
    const denominator = txScores.length + (gk >= 0 ? 2 : 0) + (ck >= 0 ? 3 : 0);
    if (denominator === 0) return { avgScore: -1, rankLabel: 'Chưa có' };
    const partial = Math.round((numerator / denominator) * 10) / 10;
    return { avgScore: partial, rankLabel: 'Chưa có' };
  }

  const numerator = txScores.reduce((acc, v) => acc + v, 0) + gk * 2 + ck * 3;
  const denominator = txScores.length + 5;
  const avgScore = Math.round((numerator / denominator) * 10) / 10;

  let rankLabel: AcademicRank = 'Chưa đạt';
  if (avgScore >= 8.0) rankLabel = 'Tốt';
  else if (avgScore >= 6.5) rankLabel = 'Khá';
  else if (avgScore >= 5.0) rankLabel = 'Đạt';

  return { avgScore, rankLabel };
}

export function formatScoreDisplay(score: number): string {
  return score >= 0 ? score.toFixed(1) : '—';
}

export function getDayLabel(dayOfWeek: number): string {
  if (dayOfWeek >= 2 && dayOfWeek <= 7) return `Thứ ${dayOfWeek}`;
  return `Ngày ${dayOfWeek}`;
}
