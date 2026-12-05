import { useState } from 'react';
import { Save } from 'lucide-react';
import {
  EducationDataset,
  savePeriodicGrade,
  saveStudentConduct,
} from '../lib/firestoreService';
import {
  computeStudentAttendanceSummaries,
  computeStudentFinalSummaries,
  computeTeacherProgressSummaries,
} from '../lib/analytics';
import {
  exportAttendanceReport,
  exportFinalTermReport,
  exportPeriodicGrades,
} from '../lib/exportService';
import {
  ConductLevel,
  PeriodicGrade,
  computeSubjectAverage,
  formatScoreDisplay,
} from '../types/education';
import { formatActionError, useDialog } from './DialogProvider';
import { ExportButtons } from './ExportButtons';

interface AttendanceAndGradesViewProps {
  dataset: EducationDataset;
  onRefresh: () => Promise<void>;
}

export function AttendanceAndGradesView({ dataset, onRefresh }: AttendanceAndGradesViewProps) {
  const {
    schoolMeta,
    classes,
    subjects,
    students,
    teachers,
    teachingPlans,
    timetableSlots,
    logbookEntries,
    attendanceRecords,
    periodicGrades,
  } = dataset;
  const semester = schoolMeta.currentSemester;

  const { notify } = useDialog();
  const [activeTab, setActiveTab] = useState<'attendance' | 'grades' | 'final'>('attendance');
  const [classFilter, setClassFilter] = useState<string>(classes[0]?.id ?? 'all');
  const [subjectFilter, setSubjectFilter] = useState<string>(subjects[0]?.id ?? '');
  const [draftGrades, setDraftGrades] = useState<Record<string, PeriodicGrade>>({});
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);

  const selectedClassName =
    classFilter === 'all'
      ? 'Toàn trường'
      : `Lớp ${classes.find((c) => c.id === classFilter)?.name ?? ''}`;

  const attendanceSummaries = computeStudentAttendanceSummaries(
    students,
    logbookEntries,
    attendanceRecords,
    semester,
    classFilter,
  );

  const filteredAttendanceLogs = attendanceRecords.filter(
    (r) =>
      r.semester === semester && (classFilter === 'all' || r.classId === classFilter),
  );

  const finalSummaries = computeStudentFinalSummaries(
    students,
    subjects,
    periodicGrades,
    computeStudentAttendanceSummaries(students, logbookEntries, attendanceRecords, semester, 'all'),
    semester,
    classFilter,
  );

  const teacherProgress = computeTeacherProgressSummaries(
    teachers,
    teachingPlans,
    timetableSlots,
    logbookEntries,
    semester,
    schoolMeta.currentWeek,
  );

  const activeSubjectId = subjects.some((s) => s.id === subjectFilter)
    ? subjectFilter
    : subjects[0]?.id ?? '';
  const activeSubject = subjects.find((s) => s.id === activeSubjectId);

  const studentsForGrades =
    classFilter === 'all'
      ? students
      : students.filter((s) => s.classId === classFilter);

  const getRowGrade = (studentId: string): PeriodicGrade => {
    const draftKey = `${studentId}_${activeSubjectId}`;
    if (draftGrades[draftKey]) return draftGrades[draftKey];

    const existing = periodicGrades.find(
      (g) =>
        g.studentId === studentId &&
        g.subjectId === activeSubjectId &&
        g.semester === semester,
    );
    if (existing) return existing;

    const stu = students.find((s) => s.id === studentId)!;
    return {
      id: `grade_${semester}_${studentId}_${activeSubjectId}`,
      semester,
      academicYear: schoolMeta.academicYear,
      studentId,
      studentCode: stu.studentCode,
      studentName: stu.fullName,
      classId: stu.classId,
      className: stu.className,
      subjectId: activeSubjectId,
      subjectName: activeSubject?.name ?? '',
      teacherId: teachers[0]?.id ?? 'gv_tuan',
      tx1: -1,
      tx2: -1,
      tx3: -1,
      gk: -1,
      ck: -1,
      avgScore: -1,
      rankLabel: 'Chưa có',
      teacherNote: '',
    };
  };

  const updateDraftScore = (
    studentId: string,
    field: 'tx1' | 'tx2' | 'tx3' | 'gk' | 'ck' | 'teacherNote',
    rawVal: string,
  ) => {
    const current = getRowGrade(studentId);
    const updated: PeriodicGrade = { ...current };
    if (field === 'teacherNote') {
      updated.teacherNote = rawVal.slice(0, 300);
    } else {
      const parsed = rawVal.trim() === '' ? -1 : Math.max(0, Math.min(10, Number(rawVal)));
      updated[field] = Number.isNaN(parsed) ? -1 : parsed;
    }
    const { avgScore, rankLabel } = computeSubjectAverage(
      updated.tx1,
      updated.tx2,
      updated.tx3,
      updated.gk,
      updated.ck,
    );
    updated.avgScore = avgScore;
    updated.rankLabel = rankLabel;
    setDraftGrades((prev) => ({
      ...prev,
      [`${studentId}_${activeSubjectId}`]: updated,
    }));
  };

  const handleSaveGradeRow = async (studentId: string) => {
    const row = getRowGrade(studentId);
    try {
      setSavingStudentId(studentId);
      await savePeriodicGrade(row);
      setDraftGrades((prev) => {
        const next = { ...prev };
        delete next[`${studentId}_${activeSubjectId}`];
        return next;
      });
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã lưu điểm định kỳ',
        message: `Đã lưu bảng điểm môn ${row.subjectName} của học sinh ${row.studentName} (Lớp ${row.className}).`,
        detail: `ĐTB môn: ${formatScoreDisplay(row.avgScore)} · Xếp loại: ${row.rankLabel}`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể lưu điểm định kỳ',
        message: formatActionError(err),
      });
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleConductChange = async (studentId: string, conduct: ConductLevel) => {
    const stu = students.find((s) => s.id === studentId);
    try {
      await saveStudentConduct(studentId, conduct);
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã cập nhật hạnh kiểm',
        message: `Hạnh kiểm của học sinh ${stu?.fullName ?? studentId} đã được cập nhật thành "${conduct}".`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể cập nhật hạnh kiểm',
        message: formatActionError(err),
      });
    }
  };

  const gradesForExport = studentsForGrades.map((s) => getRowGrade(s.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Chuyên cần, Điểm định kỳ &amp; Tổng hợp Cuối kỳ
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Chuyên cần tự động tổng hợp từ Sổ đầu bài · Điểm định kỳ tính ĐTB theo Thông tư 22
          </p>
        </div>

        {activeTab === 'attendance' && (
          <ExportButtons
            onExport={(format) =>
              exportAttendanceReport(
                attendanceSummaries,
                filteredAttendanceLogs,
                schoolMeta,
                selectedClassName,
                format,
              )
            }
            excelLabel="Xuất Chuyên cần (.xlsx)"
            wordLabel="Xuất Chuyên cần (.docx)"
          />
        )}
        {activeTab === 'grades' && (
          <ExportButtons
            onExport={(format) =>
              exportPeriodicGrades(
                gradesForExport,
                schoolMeta,
                `${selectedClassName} · Môn ${activeSubject?.name ?? ''}`,
                format,
              )
            }
            excelLabel="Xuất Bảng điểm (.xlsx)"
            wordLabel="Xuất Bảng điểm (.docx)"
          />
        )}
        {activeTab === 'final' && (
          <ExportButtons
            onExport={(format) =>
              exportFinalTermReport(
                finalSummaries,
                subjects,
                teacherProgress,
                schoolMeta,
                selectedClassName,
                format,
              )
            }
            excelLabel="Xuất Tổng hợp Cuối kỳ (.xlsx)"
            wordLabel="Xuất Tổng hợp Cuối kỳ (.docx)"
          />
        )}
      </div>

      {/* Tabs + Class/Subject filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-100 rounded-md flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'attendance'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            1. Tổng hợp Chuyên cần
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('grades')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'grades'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            2. Bảng điểm định kỳ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('final')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'final'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            3. Tổng hợp kết quả cuối kỳ
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="border border-slate-200 rounded-md px-3 py-1.5 text-sm bg-white"
          >
            <option value="all">Tất cả các lớp</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Lớp {c.name}
              </option>
            ))}
          </select>

          {activeTab === 'grades' && (
            <select
              value={activeSubjectId}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="border border-slate-200 rounded-md px-3 py-1.5 text-sm bg-white"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  Môn {s.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Tab 1: Attendance */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Bảng tổng hợp chuyên cần ({selectedClassName})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-4">Mã HS</th>
                    <th className="py-2.5 px-4">Họ và tên</th>
                    <th className="py-2.5 px-4">Lớp</th>
                    <th className="py-2.5 px-4 text-right">Tổng tiết</th>
                    <th className="py-2.5 px-4 text-right">Có mặt</th>
                    <th className="py-2.5 px-4 text-right">Vắng CP</th>
                    <th className="py-2.5 px-4 text-right">Vắng KP</th>
                    <th className="py-2.5 px-4 text-right">Đi muộn</th>
                    <th className="py-2.5 px-4 text-right">Chuyên cần</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {attendanceSummaries.map((s) => (
                    <tr key={s.student.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                        {s.student.studentCode}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {s.student.fullName}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{s.student.className}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {s.totalPeriodsLogged}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {s.presentPeriods}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                        {s.excusedCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-700 font-medium">
                        {s.unexcusedCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {s.lateCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                        <span
                          className={
                            s.attendanceRate >= 90
                              ? 'text-emerald-700'
                              : s.attendanceRate >= 80
                              ? 'text-amber-700'
                              : 'text-red-700'
                          }
                        >
                          {s.attendanceRate.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Chi tiết lượt vắng &amp; đi muộn ({filteredAttendanceLogs.length} lượt)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-4">Ngày / Tiết</th>
                    <th className="py-2.5 px-4">Lớp · Môn</th>
                    <th className="py-2.5 px-4">Học sinh</th>
                    <th className="py-2.5 px-4">Trạng thái</th>
                    <th className="py-2.5 px-4">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredAttendanceLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Chưa ghi nhận lượt vắng hoặc đi muộn nào.
                      </td>
                    </tr>
                  ) : (
                    filteredAttendanceLogs.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-600">
                          {r.date} · Tiết {r.period}
                        </td>
                        <td className="py-2.5 px-4 text-slate-800">
                          {r.className} · {r.subjectName}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {r.studentCode} · {r.studentName}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium">
                          <span
                            className={
                              r.status === 'unexcused'
                                ? 'text-red-700'
                                : r.status === 'excused'
                                ? 'text-amber-700'
                                : 'text-blue-700'
                            }
                          >
                            {r.status === 'unexcused'
                              ? 'Vắng không phép'
                              : r.status === 'excused'
                              ? 'Vắng có phép'
                              : 'Đi muộn'}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">{r.note || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Periodic Grades */}
      {activeTab === 'grades' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Bảng điểm định kỳ — {selectedClassName} · Môn {activeSubject?.name ?? ''}
            </h2>
            <span className="text-xs text-slate-500">
              Công thức: (TX1 + TX2 + TX3 + GK×2 + CK×3) / (Số TX + 5)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-3">Mã HS</th>
                  <th className="py-2.5 px-3">Họ và tên</th>
                  <th className="py-2.5 px-3">Lớp</th>
                  <th className="py-2.5 px-2 text-center">TX1</th>
                  <th className="py-2.5 px-2 text-center">TX2</th>
                  <th className="py-2.5 px-2 text-center">TX3</th>
                  <th className="py-2.5 px-2 text-center">GK (×2)</th>
                  <th className="py-2.5 px-2 text-center">CK (×3)</th>
                  <th className="py-2.5 px-3 text-right">ĐTB Môn</th>
                  <th className="py-2.5 px-3">Xếp loại</th>
                  <th className="py-2.5 px-3">Nhận xét GV</th>
                  <th className="py-2.5 px-3 text-right">Lưu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {studentsForGrades.map((stu) => {
                  const row = getRowGrade(stu.id);
                  const isDirty = Boolean(draftGrades[`${stu.id}_${activeSubjectId}`]);
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                        {stu.studentCode}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {stu.fullName}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">{stu.className}</td>
                      {(['tx1', 'tx2', 'tx3', 'gk', 'ck'] as const).map((field) => (
                        <td key={field} className="py-2 px-1.5 text-center">
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            max={10}
                            value={row[field] >= 0 ? row[field] : ''}
                            onChange={(e) => updateDraftScore(stu.id, field, e.target.value)}
                            placeholder="—"
                            className="w-14 border border-slate-200 rounded px-1.5 py-1 text-center text-xs font-mono tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-600"
                          />
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatScoreDisplay(row.avgScore)}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            row.rankLabel === 'Tốt'
                              ? 'text-emerald-700'
                              : row.rankLabel === 'Khá'
                              ? 'text-blue-700'
                              : row.rankLabel === 'Đạt'
                              ? 'text-amber-700'
                              : row.rankLabel === 'Chưa đạt'
                              ? 'text-red-700'
                              : 'text-slate-400'
                          }
                        >
                          {row.rankLabel}
                        </span>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          maxLength={300}
                          value={row.teacherNote}
                          onChange={(e) => updateDraftScore(stu.id, 'teacherNote', e.target.value)}
                          placeholder="Nhận xét..."
                          className="w-36 border border-slate-200 rounded px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          disabled={savingStudentId === stu.id}
                          onClick={() => handleSaveGradeRow(stu.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                            isDirty
                              ? 'bg-blue-700 text-white hover:bg-blue-800'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          <Save className="w-3 h-3" />
                          <span>{savingStudentId === stu.id ? '...' : 'Lưu'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: End-of-Term Summary */}
      {activeTab === 'final' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            {[
              { label: 'Tổng học sinh', val: finalSummaries.length },
              {
                label: 'HS Xuất sắc',
                val: finalSummaries.filter((s) => s.titleAward === 'Học sinh Xuất sắc').length,
              },
              {
                label: 'HS Giỏi',
                val: finalSummaries.filter((s) => s.titleAward === 'Học sinh Giỏi').length,
              },
              {
                label: 'HS Tiên tiến',
                val: finalSummaries.filter((s) => s.titleAward === 'Học sinh Tiên tiến').length,
              },
              {
                label: 'Đạt / Chưa đạt',
                val: finalSummaries.filter(
                  (s) => s.titleAward === 'Đạt' || s.titleAward === 'Chưa đạt',
                ).length,
              },
            ].map((item) => (
              <div key={item.label} className="p-4">
                <div className="text-xs text-slate-500">{item.label}</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Bảng tổng hợp kết quả học tập &amp; rèn luyện cuối kỳ ({selectedClassName})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-3">Mã HS</th>
                    <th className="py-2.5 px-3">Họ và tên</th>
                    <th className="py-2.5 px-3">Lớp</th>
                    {subjects.map((sub) => (
                      <th key={sub.id} className="py-2.5 px-2.5 text-right">
                        {sub.code}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">ĐTB Chung</th>
                    <th className="py-2.5 px-3">Học lực</th>
                    <th className="py-2.5 px-3">Hạnh kiểm</th>
                    <th className="py-2.5 px-3 text-right">Chuyên cần</th>
                    <th className="py-2.5 px-3">Danh hiệu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {finalSummaries.map((s) => (
                    <tr key={s.student.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                        {s.student.studentCode}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {s.student.fullName}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">{s.student.className}</td>
                      {subjects.map((sub) => (
                        <td
                          key={sub.id}
                          className="py-2.5 px-2.5 text-right font-mono tabular-nums text-xs text-slate-700"
                        >
                          {formatScoreDisplay(s.subjectAverages[sub.id] ?? -1)}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatScoreDisplay(s.overallAverage)}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            s.academicRank === 'Tốt'
                              ? 'text-emerald-700'
                              : s.academicRank === 'Khá'
                              ? 'text-blue-700'
                              : s.academicRank === 'Đạt'
                              ? 'text-amber-700'
                              : 'text-red-700'
                          }
                        >
                          {s.academicRank}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <select
                          aria-label={`Hạnh kiểm ${s.student.fullName}`}
                          value={s.conduct}
                          onChange={(e) =>
                            handleConductChange(s.student.id, e.target.value as ConductLevel)
                          }
                          className="border border-slate-200 rounded px-2 py-1 text-xs bg-white"
                        >
                          <option value="Tốt">Tốt</option>
                          <option value="Khá">Khá</option>
                          <option value="Đạt">Đạt</option>
                          <option value="Chưa đạt">Chưa đạt</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-slate-700">
                        {s.attendanceRate.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {s.titleAward}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
