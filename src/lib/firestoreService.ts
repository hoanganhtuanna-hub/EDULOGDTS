import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { buildSeedBundle } from '../data/seedDataset';
import {
  AttendanceRecord,
  AttendanceStatus,
  BLUEPRINT_LIMITS,
  Department,
  LogbookEntry,
  PeriodicGrade,
  SchoolClass,
  SchoolMeta,
  Student,
  Subject,
  Teacher,
  TeachingPlan,
  TimetableSlot,
  computeSubjectAverage,
  sanitizeId,
  sanitizeText,
} from '../types/education';
import { OperationType, db, handleFirestoreError } from './firebase';

export interface EducationDataset {
  schoolMeta: SchoolMeta;
  departments: Department[];
  teachers: Teacher[];
  classes: SchoolClass[];
  subjects: Subject[];
  students: Student[];
  teachingPlans: TeachingPlan[];
  timetableSlots: TimetableSlot[];
  logbookEntries: LogbookEntry[];
  attendanceRecords: AttendanceRecord[];
  periodicGrades: PeriodicGrade[];
}

const DEFAULT_META: SchoolMeta = {
  id: 'config',
  schoolName: 'DUYTANSCHOOL - THCS',
  academicYear: '2025-2026',
  currentSemester: 'HK1',
  currentWeek: 10,
  seeded: false,
  logoDataUrl: '',
};

async function fetchCollection<T>(colName: string, maxRows = 500): Promise<T[]> {
  try {
    const q = query(collection(db, colName), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Record<string, unknown>),
    })) as T[];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function loadAllEducationData(): Promise<EducationDataset> {
  let schoolMeta = DEFAULT_META;
  try {
    const metaSnap = await getDoc(doc(db, 'schoolMeta', 'config'));
    if (metaSnap.exists()) {
      const data = metaSnap.data();
      schoolMeta = {
        id: metaSnap.id,
        schoolName: String(data.schoolName ?? DEFAULT_META.schoolName),
        academicYear: String(data.academicYear ?? DEFAULT_META.academicYear),
        currentSemester: data.currentSemester === 'HK2' ? 'HK2' : 'HK1',
        currentWeek: Number(data.currentWeek ?? 10),
        seeded: Boolean(data.seeded),
        logoDataUrl: String(data.logoDataUrl ?? ''),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'schoolMeta/config');
  }

  const [
    departments,
    teachers,
    classes,
    subjects,
    students,
    teachingPlans,
    timetableSlots,
    logbookEntries,
    attendanceRecords,
    periodicGrades,
  ] = await Promise.all([
    fetchCollection<Department>('departments', 100),
    fetchCollection<Teacher>('teachers', 100),
    fetchCollection<SchoolClass>('classes', 100),
    fetchCollection<Subject>('subjects', 100),
    fetchCollection<Student>('students', 500),
    fetchCollection<TeachingPlan>('teachingPlans', 500),
    fetchCollection<TimetableSlot>('timetableSlots', 500),
    fetchCollection<LogbookEntry>('logbookEntries', 500),
    fetchCollection<AttendanceRecord>('attendanceRecords', 500),
    fetchCollection<PeriodicGrade>('periodicGrades', 500),
  ]);

  return {
    schoolMeta,
    departments: departments.sort((a, b) => a.code.localeCompare(b.code)),
    teachers: teachers.sort((a, b) => a.code.localeCompare(b.code)),
    classes: classes.sort((a, b) => a.name.localeCompare(b.name)),
    subjects: subjects.sort((a, b) => a.name.localeCompare(b.name)),
    students: students.sort((a, b) => a.studentCode.localeCompare(b.studentCode)),
    teachingPlans: teachingPlans.sort((a, b) => a.lessonNumber - b.lessonNumber),
    timetableSlots: timetableSlots.sort((a, b) =>
      a.dayOfWeek !== b.dayOfWeek ? a.dayOfWeek - b.dayOfWeek : a.period - b.period,
    ),
    logbookEntries: logbookEntries.sort((a, b) => b.date.localeCompare(a.date) || b.period - a.period),
    attendanceRecords: attendanceRecords.sort((a, b) => b.date.localeCompare(a.date)),
    periodicGrades,
  };
}

export async function updateSchoolMeta(
  updates: Partial<Omit<SchoolMeta, 'id'>>,
): Promise<void> {
  const path = 'schoolMeta/config';
  try {
    const ref = doc(db, 'schoolMeta', 'config');
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        schoolName: sanitizeText(updates.schoolName ?? DEFAULT_META.schoolName, BLUEPRINT_LIMITS.SCHOOL_NAME_MAX),
        academicYear: sanitizeText(updates.academicYear ?? DEFAULT_META.academicYear, 20),
        currentSemester: updates.currentSemester ?? DEFAULT_META.currentSemester,
        currentWeek: Math.max(1, Math.min(35, Number(updates.currentWeek ?? DEFAULT_META.currentWeek))),
        seeded: Boolean(updates.seeded ?? false),
        logoDataUrl: sanitizeText(updates.logoDataUrl ?? '', 200000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = existing.data();
      await updateDoc(ref, {
        schoolName: sanitizeText(updates.schoolName ?? String(data.schoolName), BLUEPRINT_LIMITS.SCHOOL_NAME_MAX),
        academicYear: sanitizeText(updates.academicYear ?? String(data.academicYear), 20),
        currentSemester: updates.currentSemester ?? data.currentSemester,
        currentWeek: Math.max(1, Math.min(35, Number(updates.currentWeek ?? data.currentWeek))),
        seeded: updates.seeded ?? Boolean(data.seeded),
        logoDataUrl:
          updates.logoDataUrl !== undefined
            ? sanitizeText(updates.logoDataUrl, 200000)
            : String(data.logoDataUrl ?? ''),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedDatabase(overwrite = false): Promise<{ inserted: number; skipped: boolean }> {
  try {
    const metaRef = doc(db, 'schoolMeta', 'config');
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists() && metaSnap.data().seeded === true && !overwrite) {
      return { inserted: 0, skipped: true };
    }

    if (overwrite) {
      await clearAllCollections();
    }

    const bundle = buildSeedBundle();
    const operations: Array<{ col: string; id: string; data: Record<string, unknown> }> = [];

    operations.push({
      col: 'schoolMeta',
      id: 'config',
      data: {
        schoolName: bundle.schoolMeta.schoolName,
        academicYear: bundle.schoolMeta.academicYear,
        currentSemester: bundle.schoolMeta.currentSemester,
        currentWeek: bundle.schoolMeta.currentWeek,
        seeded: true,
        logoDataUrl: bundle.schoolMeta.logoDataUrl ?? '',
      },
    });

    bundle.departments.forEach(({ id, ...rest }) => operations.push({ col: 'departments', id, data: rest }));
    bundle.teachers.forEach(({ id, ...rest }) => operations.push({ col: 'teachers', id, data: rest }));
    bundle.classes.forEach(({ id, ...rest }) => operations.push({ col: 'classes', id, data: rest }));
    bundle.subjects.forEach(({ id, ...rest }) => operations.push({ col: 'subjects', id, data: rest }));
    bundle.students.forEach(({ id, ...rest }) => operations.push({ col: 'students', id, data: rest }));
    bundle.teachingPlans.forEach(({ id, ...rest }) => operations.push({ col: 'teachingPlans', id, data: rest }));
    bundle.timetableSlots.forEach(({ id, ...rest }) => operations.push({ col: 'timetableSlots', id, data: rest }));
    bundle.logbookEntries.forEach(({ id, ...rest }) => operations.push({ col: 'logbookEntries', id, data: rest }));
    bundle.attendanceRecords.forEach(({ id, ...rest }) => operations.push({ col: 'attendanceRecords', id, data: rest }));
    bundle.periodicGrades.forEach(({ id, ...rest }) => operations.push({ col: 'periodicGrades', id, data: rest }));

    // Commit in chunks of 400
    for (let i = 0; i < operations.length; i += 400) {
      const chunk = operations.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.set(doc(db, item.col, item.id), {
          ...item.data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return { inserted: operations.length, skipped: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedDatabase');
  }
}

export async function clearAllCollections(): Promise<number> {
  const collections = [
    'schoolMeta',
    'departments',
    'teachers',
    'classes',
    'subjects',
    'students',
    'teachingPlans',
    'timetableSlots',
    'logbookEntries',
    'attendanceRecords',
    'periodicGrades',
  ];
  let deleted = 0;
  for (const colName of collections) {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(500)));
      if (snap.empty) continue;
      for (let i = 0; i < snap.docs.length; i += 400) {
        const chunk = snap.docs.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        deleted += chunk.length;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, colName);
    }
  }
  return deleted;
}

// =========================================================
// Teaching Plans CRUD
// =========================================================
export async function saveTeachingPlan(
  plan: Omit<TeachingPlan, 'id'> & { id?: string },
): Promise<string> {
  const docId = sanitizeId(plan.id || `plan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `teachingPlans/${docId}`;
  const payload = {
    teacherId: sanitizeId(plan.teacherId),
    teacherName: sanitizeText(plan.teacherName, BLUEPRINT_LIMITS.NAME_MAX),
    classId: sanitizeId(plan.classId),
    className: sanitizeText(plan.className, BLUEPRINT_LIMITS.CLASS_NAME_MAX),
    subjectId: sanitizeId(plan.subjectId),
    subjectName: sanitizeText(plan.subjectName, BLUEPRINT_LIMITS.SUBJECT_NAME_MAX),
    semester: plan.semester,
    lessonNumber: Math.max(1, Math.min(200, Math.round(plan.lessonNumber))),
    chapter: sanitizeText(plan.chapter, BLUEPRINT_LIMITS.CHAPTER_MAX) || 'Chương chung',
    lessonTitle: sanitizeText(plan.lessonTitle, BLUEPRINT_LIMITS.LESSON_TITLE_MAX),
    plannedWeek: Math.max(1, Math.min(35, Math.round(plan.plannedWeek))),
    periodsCount: Math.max(1, Math.min(6, Math.round(plan.periodsCount))),
    status: plan.status,
    completedDate: sanitizeText(plan.completedDate, 32),
    logEntryId: sanitizeText(plan.logEntryId, 128),
    notes: sanitizeText(plan.notes, BLUEPRINT_LIMITS.NOTES_MAX),
  };

  try {
    const ref = doc(db, 'teachingPlans', docId);
    if (plan.id) {
      await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, plan.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTeachingPlan(planId: string): Promise<void> {
  const path = `teachingPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'teachingPlans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Timetable Slots CRUD
// =========================================================
export async function saveTimetableSlot(
  slot: Omit<TimetableSlot, 'id'> & { id?: string },
): Promise<string> {
  const docId = sanitizeId(
    slot.id || `tkb_${slot.semester}_${slot.classId}_t${slot.dayOfWeek}_${slot.period}_${Date.now().toString(36)}`,
  );
  const path = `timetableSlots/${docId}`;
  const payload = {
    semester: slot.semester,
    dayOfWeek: Math.max(2, Math.min(7, Math.round(slot.dayOfWeek))),
    period: Math.max(1, Math.min(10, Math.round(slot.period))),
    classId: sanitizeId(slot.classId),
    className: sanitizeText(slot.className, BLUEPRINT_LIMITS.CLASS_NAME_MAX),
    subjectId: sanitizeId(slot.subjectId),
    subjectName: sanitizeText(slot.subjectName, BLUEPRINT_LIMITS.SUBJECT_NAME_MAX),
    teacherId: sanitizeId(slot.teacherId),
    teacherName: sanitizeText(slot.teacherName, BLUEPRINT_LIMITS.NAME_MAX),
    room: sanitizeText(slot.room, 32),
  };

  try {
    const ref = doc(db, 'timetableSlots', docId);
    if (slot.id) {
      await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, slot.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTimetableSlot(slotId: string): Promise<void> {
  const path = `timetableSlots/${slotId}`;
  try {
    await deleteDoc(doc(db, 'timetableSlots', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Online Logbook Entry + Auto TeachingPlan & Attendance Sync
// =========================================================
export interface AbsentStudentInput {
  studentId: string;
  studentCode: string;
  studentName: string;
  status: AttendanceStatus;
  note: string;
}

export async function submitLogbookEntry(
  entry: Omit<LogbookEntry, 'id' | 'absentCount' | 'absentSummary'>,
  absentees: AbsentStudentInput[],
  existingId?: string,
  oldAttendanceIds: string[] = [],
): Promise<string> {
  const entryId = sanitizeId(existingId || `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const absentCount = Math.min(entry.totalStudents, absentees.length);
  const statusLabels: Record<AttendanceStatus, string> = {
    excused: 'Có phép',
    unexcused: 'Không phép',
    late: 'Đi muộn',
  };
  const absentSummary =
    absentees.length === 0
      ? 'Đủ sĩ số'
      : sanitizeText(
          absentees.map((a) => `${a.studentName} (${statusLabels[a.status]})`).join(', '),
          BLUEPRINT_LIMITS.ABSENT_SUMMARY_MAX,
        );

  const entryPayload = {
    semester: entry.semester,
    weekNumber: Math.max(1, Math.min(35, Math.round(entry.weekNumber))),
    date: sanitizeText(entry.date, 32),
    dayOfWeek: Math.max(2, Math.min(7, Math.round(entry.dayOfWeek))),
    period: Math.max(1, Math.min(10, Math.round(entry.period))),
    timetableSlotId: sanitizeText(entry.timetableSlotId, 128),
    classId: sanitizeId(entry.classId),
    className: sanitizeText(entry.className, BLUEPRINT_LIMITS.CLASS_NAME_MAX),
    subjectId: sanitizeId(entry.subjectId),
    subjectName: sanitizeText(entry.subjectName, BLUEPRINT_LIMITS.SUBJECT_NAME_MAX),
    teacherId: sanitizeId(entry.teacherId),
    teacherName: sanitizeText(entry.teacherName, BLUEPRINT_LIMITS.NAME_MAX),
    teachingPlanId: sanitizeText(entry.teachingPlanId, 128),
    lessonNumber: Math.max(1, Math.min(200, Math.round(entry.lessonNumber))),
    lessonTitle: sanitizeText(entry.lessonTitle, BLUEPRINT_LIMITS.LESSON_TITLE_MAX),
    totalStudents: Math.max(1, Math.min(100, Math.round(entry.totalStudents))),
    absentCount,
    absentSummary,
    lessonRating: entry.lessonRating,
    lessonScore: Math.max(0, Math.min(10, Number(entry.lessonScore))),
    comment: sanitizeText(entry.comment, BLUEPRINT_LIMITS.COMMENT_MAX),
    homework: sanitizeText(entry.homework, BLUEPRINT_LIMITS.HOMEWORK_MAX),
  };

  try {
    const batch = writeBatch(db);
    const entryRef = doc(db, 'logbookEntries', entryId);

    if (existingId) {
      batch.update(entryRef, { ...entryPayload, updatedAt: serverTimestamp() });
    } else {
      batch.set(entryRef, {
        ...entryPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Automatically update linked Teaching Plan progress to 'completed'
    if (entry.teachingPlanId) {
      const planRef = doc(db, 'teachingPlans', entry.teachingPlanId);
      const planSnap = await getDoc(planRef);
      if (planSnap.exists()) {
        batch.update(planRef, {
          status: 'completed',
          completedDate: entryPayload.date,
          logEntryId: entryId,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // Remove old attendance records linked to this logbook entry if editing
    for (const oldAttId of oldAttendanceIds) {
      batch.delete(doc(db, 'attendanceRecords', oldAttId));
    }

    // Create normalized attendance records for each absent/late student
    for (const abs of absentees) {
      const attId = sanitizeId(`att_${entryId}_${abs.studentId}`);
      batch.set(doc(db, 'attendanceRecords', attId), {
        logEntryId: entryId,
        semester: entryPayload.semester,
        weekNumber: entryPayload.weekNumber,
        date: entryPayload.date,
        period: entryPayload.period,
        classId: entryPayload.classId,
        className: entryPayload.className,
        subjectId: entryPayload.subjectId,
        subjectName: entryPayload.subjectName,
        teacherId: entryPayload.teacherId,
        studentId: sanitizeId(abs.studentId),
        studentCode: sanitizeText(abs.studentCode, BLUEPRINT_LIMITS.CODE_MAX),
        studentName: sanitizeText(abs.studentName, BLUEPRINT_LIMITS.NAME_MAX),
        status: abs.status,
        note: sanitizeText(abs.note, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return entryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `logbookEntries/${entryId}`);
  }
}

export async function deleteLogbookEntry(
  entryId: string,
  linkedAttendanceIds: string[],
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'logbookEntries', entryId));
    for (const attId of linkedAttendanceIds) {
      batch.delete(doc(db, 'attendanceRecords', attId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `logbookEntries/${entryId}`);
  }
}

// =========================================================
// Periodic Grades Save (Batch or Single)
// =========================================================
export async function savePeriodicGrade(grade: PeriodicGrade): Promise<void> {
  const gradeId = sanitizeId(grade.id || `grade_${grade.semester}_${grade.studentId}_${grade.subjectId}`);
  const { avgScore, rankLabel } = computeSubjectAverage(
    grade.tx1,
    grade.tx2,
    grade.tx3,
    grade.gk,
    grade.ck,
  );
  const payload = {
    semester: grade.semester,
    academicYear: sanitizeText(grade.academicYear, 20),
    studentId: sanitizeId(grade.studentId),
    studentCode: sanitizeText(grade.studentCode, BLUEPRINT_LIMITS.CODE_MAX),
    studentName: sanitizeText(grade.studentName, BLUEPRINT_LIMITS.NAME_MAX),
    classId: sanitizeId(grade.classId),
    className: sanitizeText(grade.className, BLUEPRINT_LIMITS.CLASS_NAME_MAX),
    subjectId: sanitizeId(grade.subjectId),
    subjectName: sanitizeText(grade.subjectName, BLUEPRINT_LIMITS.SUBJECT_NAME_MAX),
    teacherId: sanitizeId(grade.teacherId),
    tx1: grade.tx1,
    tx2: grade.tx2,
    tx3: grade.tx3,
    gk: grade.gk,
    ck: grade.ck,
    avgScore,
    rankLabel,
    teacherNote: sanitizeText(grade.teacherNote, 300),
  };

  try {
    const ref = doc(db, 'periodicGrades', gradeId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `periodicGrades/${gradeId}`);
  }
}

export async function saveStudentConduct(studentId: string, conduct: Student['conduct']): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await updateDoc(doc(db, 'students', studentId), {
      conduct,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTeacher(
  teacher: Omit<Teacher, 'id'> & { id?: string },
): Promise<string> {
  const id = sanitizeId(teacher.id || `gv_${teacher.code.toLowerCase()}_${Date.now().toString(36)}`);
  const payload = {
    code: sanitizeText(teacher.code, BLUEPRINT_LIMITS.CODE_MAX).replace(/[^a-zA-Z0-9_-]/g, ''),
    fullName: sanitizeText(teacher.fullName, BLUEPRINT_LIMITS.NAME_MAX),
    department: sanitizeText(teacher.department, 80),
    primarySubject: sanitizeText(teacher.primarySubject, BLUEPRINT_LIMITS.SUBJECT_NAME_MAX),
    homeroomClass: sanitizeText(teacher.homeroomClass, BLUEPRINT_LIMITS.CLASS_NAME_MAX),
    targetPeriodsPerWeek: Math.max(0, Math.min(40, Math.round(teacher.targetPeriodsPerWeek))),
  };
  try {
    const ref = doc(db, 'teachers', id);
    if (teacher.id) {
      await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, teacher.id ? OperationType.UPDATE : OperationType.CREATE, `teachers/${id}`);
  }
}

export async function deleteTeacher(teacherId: string): Promise<void> {
  const path = `teachers/${teacherId}`;
  try {
    await deleteDoc(doc(db, 'teachers', teacherId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Departments CRUD (Tổ chuyên môn)
// =========================================================
export async function saveDepartment(
  dept: Omit<Department, 'id'> & { id?: string },
  previousName?: string,
  affectedTeachers: Teacher[] = [],
): Promise<string> {
  const cleanCode = sanitizeText(dept.code, BLUEPRINT_LIMITS.CODE_MAX).replace(/[^a-zA-Z0-9_-]/g, '') || 'TO_CM';
  const id = sanitizeId(dept.id || `dept_${cleanCode.toLowerCase()}_${Date.now().toString(36)}`);
  const cleanName = sanitizeText(dept.name, 80);
  const payload = {
    code: cleanCode,
    name: cleanName,
    headTeacherName: sanitizeText(dept.headTeacherName, BLUEPRINT_LIMITS.NAME_MAX),
    subjectFocus: sanitizeText(dept.subjectFocus, 120),
    description: sanitizeText(dept.description, 300),
  };

  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'departments', id);
    if (dept.id) {
      batch.update(ref, { ...payload, updatedAt: serverTimestamp() });
      // Keep teacher.department synchronized if department name changed
      if (previousName && previousName !== cleanName) {
        affectedTeachers
          .filter((t) => t.department === previousName)
          .forEach((t) => {
            batch.update(doc(db, 'teachers', t.id), {
              department: cleanName,
              updatedAt: serverTimestamp(),
            });
          });
      }
    } else {
      batch.set(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, dept.id ? OperationType.UPDATE : OperationType.CREATE, `departments/${id}`);
  }
}

export async function deleteDepartment(
  deptId: string,
  deptName: string,
  affectedTeachers: Teacher[] = [],
): Promise<void> {
  const path = `departments/${deptId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'departments', deptId));
    affectedTeachers
      .filter((t) => t.department === deptName)
      .forEach((t) => {
        batch.update(doc(db, 'teachers', t.id), {
          department: 'Chưa phân tổ',
          updatedAt: serverTimestamp(),
        });
      });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

