import {
  AcademicRank,
  AttendanceRecord,
  LogbookEntry,
  PeriodicGrade,
  Semester,
  Student,
  StudentAttendanceSummary,
  StudentFinalSummary,
  Subject,
  Teacher,
  TeacherProgressSummary,
  TeachingPlan,
  TimetableSlot,
} from '../types/education';

export function computeTeacherProgressSummaries(
  teachers: Teacher[],
  teachingPlans: TeachingPlan[],
  timetableSlots: TimetableSlot[],
  logbookEntries: LogbookEntry[],
  semester: Semester,
  currentWeek: number,
): TeacherProgressSummary[] {
  return teachers.map((teacher) => {
    const plans = teachingPlans.filter(
      (p) => p.teacherId === teacher.id && p.semester === semester,
    );
    const completedLessons = plans.filter((p) => p.status === 'completed').length;
    const inProgressLessons = plans.filter((p) => p.status === 'in_progress').length;
    const behindScheduleLessons = plans.filter(
      (p) => p.status !== 'completed' && p.plannedWeek < currentWeek,
    ).length;
    const totalPlannedLessons = plans.length;
    const completionRate =
      totalPlannedLessons > 0
        ? Math.round((completedLessons / totalPlannedLessons) * 100)
        : 0;

    const slots = timetableSlots.filter(
      (s) => s.teacherId === teacher.id && s.semester === semester,
    );
    const logs = logbookEntries.filter(
      (l) => l.teacherId === teacher.id && l.semester === semester,
    );
    const avgLessonScore =
      logs.length > 0
        ? Math.round(
            (logs.reduce((sum, l) => sum + Number(l.lessonScore || 0), 0) / logs.length) * 10,
          ) / 10
        : 0;

    return {
      teacher,
      totalPlannedLessons,
      completedLessons,
      inProgressLessons,
      behindScheduleLessons,
      completionRate,
      weeklyTimetableSlots: slots.length,
      loggedEntriesCount: logs.length,
      avgLessonScore,
    };
  });
}

export function computeStudentAttendanceSummaries(
  students: Student[],
  logbookEntries: LogbookEntry[],
  attendanceRecords: AttendanceRecord[],
  semester: Semester,
  classIdFilter = 'all',
): StudentAttendanceSummary[] {
  const filteredStudents =
    classIdFilter === 'all'
      ? students
      : students.filter((s) => s.classId === classIdFilter);

  return filteredStudents.map((student) => {
    const classLogs = logbookEntries.filter(
      (l) => l.classId === student.classId && l.semester === semester,
    );
    const totalPeriodsLogged = classLogs.length;

    const studentAtt = attendanceRecords.filter(
      (a) => a.studentId === student.id && a.semester === semester,
    );
    const excusedCount = studentAtt.filter((a) => a.status === 'excused').length;
    const unexcusedCount = studentAtt.filter((a) => a.status === 'unexcused').length;
    const lateCount = studentAtt.filter((a) => a.status === 'late').length;
    const absentPeriods = excusedCount + unexcusedCount;
    const presentPeriods = Math.max(0, totalPeriodsLogged - absentPeriods);
    const attendanceRate =
      totalPeriodsLogged > 0
        ? Math.round((presentPeriods / totalPeriodsLogged) * 1000) / 10
        : 100;

    return {
      student,
      totalPeriodsLogged,
      excusedCount,
      unexcusedCount,
      lateCount,
      presentPeriods,
      attendanceRate,
    };
  });
}

export function computeStudentFinalSummaries(
  students: Student[],
  subjects: Subject[],
  periodicGrades: PeriodicGrade[],
  attendanceSummaries: StudentAttendanceSummary[],
  semester: Semester,
  classIdFilter = 'all',
): StudentFinalSummary[] {
  const filteredStudents =
    classIdFilter === 'all'
      ? students
      : students.filter((s) => s.classId === classIdFilter);

  const attMap = new Map<string, StudentAttendanceSummary>();
  attendanceSummaries.forEach((a) => attMap.set(a.student.id, a));

  return filteredStudents.map((student) => {
    const subjectAverages: Record<string, number> = {};
    const validScores: number[] = [];

    subjects.forEach((sub) => {
      const grade = periodicGrades.find(
        (g) =>
          g.studentId === student.id &&
          g.subjectId === sub.id &&
          g.semester === semester,
      );
      if (grade && grade.avgScore >= 0) {
        subjectAverages[sub.id] = grade.avgScore;
        validScores.push(grade.avgScore);
      } else {
        subjectAverages[sub.id] = -1;
      }
    });

    const overallAverage =
      validScores.length > 0
        ? Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 10) / 10
        : -1;

    let academicRank: AcademicRank = 'Chưa có';
    if (overallAverage >= 0) {
      if (overallAverage >= 8.0 && validScores.every((s) => s >= 6.5)) {
        academicRank = 'Tốt';
      } else if (overallAverage >= 6.5 && validScores.every((s) => s >= 5.0)) {
        academicRank = 'Khá';
      } else if (overallAverage >= 5.0 && validScores.every((s) => s >= 3.5)) {
        academicRank = 'Đạt';
      } else {
        academicRank = 'Chưa đạt';
      }
    }

    const att = attMap.get(student.id);
    const attendanceRate = att?.attendanceRate ?? 100;
    const excusedCount = att?.excusedCount ?? 0;
    const unexcusedCount = att?.unexcusedCount ?? 0;

    let titleAward: StudentFinalSummary['titleAward'] = 'Đạt';
    if (academicRank === 'Tốt' && student.conduct === 'Tốt' && overallAverage >= 8.8) {
      titleAward = 'Học sinh Xuất sắc';
    } else if (academicRank === 'Tốt' && student.conduct === 'Tốt') {
      titleAward = 'Học sinh Giỏi';
    } else if (
      (academicRank === 'Tốt' || academicRank === 'Khá') &&
      (student.conduct === 'Tốt' || student.conduct === 'Khá')
    ) {
      titleAward = 'Học sinh Tiên tiến';
    } else if (academicRank === 'Chưa đạt' || student.conduct === 'Chưa đạt') {
      titleAward = 'Chưa đạt';
    }

    return {
      student,
      subjectAverages,
      overallAverage,
      academicRank,
      conduct: student.conduct,
      titleAward,
      attendanceRate,
      excusedCount,
      unexcusedCount,
    };
  });
}
