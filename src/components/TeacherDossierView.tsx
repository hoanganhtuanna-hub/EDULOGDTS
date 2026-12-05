import React, { useState } from 'react';
import { Plus, UserPlus, X } from 'lucide-react';
import { EducationDataset, saveTeacher } from '../lib/firestoreService';
import { computeTeacherProgressSummaries } from '../lib/analytics';
import { exportTeacherDossier } from '../lib/exportService';
import { BLUEPRINT_LIMITS, getDayLabel } from '../types/education';
import { formatActionError, useDialog } from './DialogProvider';
import { ExportButtons } from './ExportButtons';

interface TeacherDossierViewProps {
  dataset: EducationDataset;
  selectedTeacherId: string;
  onSelectTeacherId: (id: string) => void;
  onRefresh: () => Promise<void>;
}

export function TeacherDossierView({
  dataset,
  selectedTeacherId,
  onSelectTeacherId,
  onRefresh,
}: TeacherDossierViewProps) {
  const { schoolMeta, departments, teachers, teachingPlans, timetableSlots, logbookEntries, subjects, classes } =
    dataset;
  const semester = schoolMeta.currentSemester;
  const currentWeek = schoolMeta.currentWeek;

  const { notify } = useDialog();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newTeacher, setNewTeacher] = useState({
    code: `GV0${teachers.length + 1}`,
    fullName: '',
    department: departments[0]?.name ?? 'Tổ Toán - Tin',
    primarySubject: subjects[0]?.name ?? 'Toán học',
    homeroomClass: '',
    targetPeriodsPerWeek: 17,
  });

  const progressList = computeTeacherProgressSummaries(
    teachers,
    teachingPlans,
    timetableSlots,
    logbookEntries,
    semester,
    currentWeek,
  );

  const activeTeacherId = teachers.some((t) => t.id === selectedTeacherId)
    ? selectedTeacherId
    : teachers[0]?.id ?? '';

  const activeTeacher = teachers.find((t) => t.id === activeTeacherId);
  const activeProgress = progressList.find((p) => p.teacher.id === activeTeacherId);

  const teacherSlots = timetableSlots.filter(
    (s) => s.teacherId === activeTeacherId && s.semester === semester,
  );
  const teacherPlans = teachingPlans.filter(
    (p) => p.teacherId === activeTeacherId && p.semester === semester,
  );
  const teacherLogs = logbookEntries.filter(
    (l) => l.teacherId === activeTeacherId && l.semester === semester,
  );

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacher.code.trim() || !newTeacher.fullName.trim()) return;
    const savedName = newTeacher.fullName.trim();
    const savedDept = newTeacher.department;
    try {
      setSaving(true);
      const id = await saveTeacher(newTeacher);
      await onRefresh();
      onSelectTeacherId(id);
      setModalOpen(false);
      setNewTeacher({
        code: `GV0${teachers.length + 2}`,
        fullName: '',
        department: departments[0]?.name ?? 'Tổ Toán - Tin',
        primarySubject: subjects[0]?.name ?? 'Toán học',
        homeroomClass: '',
        targetPeriodsPerWeek: 17,
      });
      await notify({
        variant: 'success',
        title: 'Đã thêm giáo viên mới',
        message: `Hồ sơ giáo viên ${savedName} (${savedDept}) đã được thêm thành công.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể thêm giáo viên',
        message: formatActionError(err),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Hồ sơ &amp; Xuất báo cáo theo từng Giáo viên
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tổng hợp Thời khóa biểu, Tiến độ kế hoạch bài dạy và Nhật ký Sổ đầu bài cho từng giáo viên
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTeacher && activeProgress && (
            <ExportButtons
              onExport={(format) =>
                exportTeacherDossier(
                  activeTeacher,
                  activeProgress,
                  teacherSlots,
                  teacherPlans,
                  teacherLogs,
                  schoolMeta,
                  format,
                )
              }
              excelLabel={`Xuất GV ${activeTeacher.code} (.xlsx)`}
              wordLabel={`Xuất GV ${activeTeacher.code} (.docx)`}
            />
          )}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Thêm giáo viên</span>
          </button>
        </div>
      </div>

      {/* Teacher Selector Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap gap-2">
        {progressList.map((tp) => {
          const isSelected = tp.teacher.id === activeTeacherId;
          return (
            <button
              key={tp.teacher.id}
              type="button"
              onClick={() => onSelectTeacherId(tp.teacher.id)}
              className={`px-3.5 py-2 rounded-md text-left transition-colors cursor-pointer border ${
                isSelected
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="text-xs font-semibold whitespace-nowrap">
                {tp.teacher.code} · {tp.teacher.fullName}
              </div>
              <div
                className={`text-[11px] mt-0.5 font-mono tabular-nums whitespace-nowrap ${
                  isSelected ? 'text-blue-100' : 'text-slate-500'
                }`}
              >
                {tp.teacher.primarySubject} · Hoàn thành {tp.completionRate}%
              </div>
            </button>
          );
        })}
      </div>

      {activeTeacher && activeProgress && (
        <>
          {/* Summary strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-4">
              <div className="text-xs text-slate-500">Thông tin công tác</div>
              <div className="text-sm font-semibold text-slate-900 mt-1">
                {activeTeacher.department}
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                Môn: {activeTeacher.primarySubject} · CN:{' '}
                {activeTeacher.homeroomClass || 'Không'}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Phân công Thời khóa biểu</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {activeProgress.weeklyTimetableSlots}/{activeTeacher.targetPeriodsPerWeek} tiết/tuần
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Tiến độ Kế hoạch bài dạy</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {activeProgress.completedLessons}/{activeProgress.totalPlannedLessons} bài (
                {activeProgress.completionRate}%)
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500">Sổ đầu bài đã báo cáo</div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {activeProgress.loggedEntriesCount} tiết ·{' '}
                {activeProgress.avgLessonScore > 0
                  ? `${activeProgress.avgLessonScore.toFixed(1)} đ`
                  : '—'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Teacher Timetable */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Thời khóa biểu ({teacherSlots.length} tiết/tuần)
                </h2>
              </div>
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2 px-4">Thứ</th>
                    <th className="py-2 px-4">Tiết</th>
                    <th className="py-2 px-4">Lớp</th>
                    <th className="py-2 px-4">Môn học</th>
                    <th className="py-2 px-4">Phòng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teacherSlots.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500 text-xs">
                        Chưa có phân công thời khóa biểu.
                      </td>
                    </tr>
                  ) : (
                    teacherSlots.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 px-4 text-xs font-medium">{getDayLabel(s.dayOfWeek)}</td>
                        <td className="py-2.5 px-4 font-mono text-xs">Tiết {s.period}</td>
                        <td className="py-2.5 px-4 font-medium">{s.className}</td>
                        <td className="py-2.5 px-4 text-slate-700">{s.subjectName}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-500">{s.room || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Teacher Logbook History */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Nhật ký Sổ đầu bài ({teacherLogs.length} lượt)
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {teacherLogs.length === 0 ? (
                  <div className="py-6 text-center text-slate-500 text-xs">
                    Chưa có tiết dạy nào được ghi vào sổ đầu bài.
                  </div>
                ) : (
                  teacherLogs.map((l) => (
                    <div key={l.id} className="px-5 py-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">
                          {l.className} · Tiết {l.lessonNumber}: {l.lessonTitle}
                        </span>
                        <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                          {l.lessonRating} ({l.lessonScore.toFixed(1)})
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {l.date} · Tiết {l.period} · Vắng {l.absentCount}/{l.totalStudents} (
                        {l.absentSummary})
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Teacher Lesson Plans */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Chi tiết tiến độ bài dạy của {activeTeacher.fullName}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-4">PPCT</th>
                    <th className="py-2.5 px-4">Lớp</th>
                    <th className="py-2.5 px-4">Tên bài dạy</th>
                    <th className="py-2.5 px-4 text-right">Tuần DK</th>
                    <th className="py-2.5 px-4">Trạng thái</th>
                    <th className="py-2.5 px-4">Ngày hoàn thành</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teacherPlans.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-4 font-mono text-xs">Tiết {p.lessonNumber}</td>
                      <td className="py-2.5 px-4 font-medium">{p.className}</td>
                      <td className="py-2.5 px-4 text-slate-800">{p.lessonTitle}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs">
                        Tuần {p.plannedWeek}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium">
                        <span
                          className={
                            p.status === 'completed'
                              ? 'text-emerald-700'
                              : p.plannedWeek < currentWeek
                              ? 'text-amber-700'
                              : 'text-slate-600'
                          }
                        >
                          {p.status === 'completed'
                            ? 'Đã hoàn thành'
                            : p.plannedWeek < currentWeek
                            ? 'Chậm tiến độ'
                            : p.status === 'in_progress'
                            ? 'Đang dạy'
                            : 'Chưa dạy'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                        {p.completedDate || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Add Teacher Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Thêm giáo viên mới</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddTeacher} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mã giáo viên</label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.CODE_MAX}
                    value={newTeacher.code}
                    onChange={(e) => setNewTeacher({ ...newTeacher, code: e.target.value })}
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Định mức tiết/tuần</label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    required
                    value={newTeacher.targetPeriodsPerWeek}
                    onChange={(e) =>
                      setNewTeacher({ ...newTeacher, targetPeriodsPerWeek: Number(e.target.value) })
                    }
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Họ và tên</label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                  value={newTeacher.fullName}
                  onChange={(e) => setNewTeacher({ ...newTeacher, fullName: e.target.value })}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tổ chuyên môn</label>
                  <select
                    value={newTeacher.department}
                    onChange={(e) => setNewTeacher({ ...newTeacher, department: e.target.value })}
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm bg-white"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                    <option value="Chưa phân tổ">Chưa phân tổ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Môn chính</label>
                  <select
                    value={newTeacher.primarySubject}
                    onChange={(e) =>
                      setNewTeacher({ ...newTeacher, primarySubject: e.target.value })
                    }
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Lớp chủ nhiệm (nếu có)</label>
                <select
                  value={newTeacher.homeroomClass}
                  onChange={(e) => setNewTeacher({ ...newTeacher, homeroomClass: e.target.value })}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                >
                  <option value="">Không chủ nhiệm</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      Lớp {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{saving ? 'Đang lưu...' : 'Lưu giáo viên'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
