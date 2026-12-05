import React, { useEffect, useState } from 'react';
import { ClipboardCheck, Trash2, UserCheck, UserX } from 'lucide-react';
import {
  AbsentStudentInput,
  EducationDataset,
  deleteLogbookEntry,
  submitLogbookEntry,
} from '../lib/firestoreService';
import { exportLogbookEntries } from '../lib/exportService';
import {
  AttendanceStatus,
  BLUEPRINT_LIMITS,
  LessonRating,
  LogbookEntry,
  TimetableSlot,
  getDayLabel,
} from '../types/education';
import { formatActionError, useDialog } from './DialogProvider';
import { ExportButtons } from './ExportButtons';

interface LogbookViewProps {
  dataset: EducationDataset;
  onRefresh: () => Promise<void>;
  prefilledSlot: TimetableSlot | null;
  onClearPrefill: () => void;
}

export function LogbookView({
  dataset,
  onRefresh,
  prefilledSlot,
  onClearPrefill,
}: LogbookViewProps) {
  const {
    schoolMeta,
    classes,
    subjects,
    teachers,
    students,
    teachingPlans,
    timetableSlots,
    logbookEntries,
    attendanceRecords,
  } = dataset;

  const semester = schoolMeta.currentSemester;
  const semesterSlots = timetableSlots.filter((s) => s.semester === semester);

  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [weekNumber, setWeekNumber] = useState<number>(schoolMeta.currentWeek);
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [dayOfWeek, setDayOfWeek] = useState<number>(2);
  const [period, setPeriod] = useState<number>(1);
  const [classId, setClassId] = useState<string>(classes[0]?.id ?? '');
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id ?? '');
  const [teacherId, setTeacherId] = useState<string>(teachers[0]?.id ?? '');
  const [teachingPlanId, setTeachingPlanId] = useState<string>('');
  const [lessonNumber, setLessonNumber] = useState<number>(1);
  const [lessonTitle, setLessonTitle] = useState<string>('');
  const [lessonRating, setLessonRating] = useState<LessonRating>('Tốt');
  const [lessonScore, setLessonScore] = useState<number>(9.0);
  const [comment, setComment] = useState<string>('');
  const [homework, setHomework] = useState<string>('');
  const [absentMap, setAbsentMap] = useState<
    Record<string, { status: AttendanceStatus; note: string }>
  >({});

  const { notify, confirm } = useDialog();
  const [submitting, setSubmitting] = useState(false);
  const [historyClassFilter, setHistoryClassFilter] = useState<string>('all');
  const [historyTeacherFilter, setHistoryTeacherFilter] = useState<string>('all');

  // Auto-suggest next teaching plan when class/subject/teacher changes
  const matchingPlans = teachingPlans.filter(
    (p) =>
      p.semester === semester &&
      p.classId === classId &&
      p.subjectId === subjectId,
  );

  const applySlot = (slot: TimetableSlot) => {
    setSelectedSlotId(slot.id);
    setDayOfWeek(slot.dayOfWeek);
    setPeriod(slot.period);
    setClassId(slot.classId);
    setSubjectId(slot.subjectId);
    setTeacherId(slot.teacherId);
    setAbsentMap({});

    const nextPlan =
      teachingPlans.find(
        (p) =>
          p.semester === semester &&
          p.classId === slot.classId &&
          p.subjectId === slot.subjectId &&
          p.status !== 'completed',
      ) ??
      teachingPlans.find(
        (p) =>
          p.semester === semester &&
          p.classId === slot.classId &&
          p.subjectId === slot.subjectId,
      );

    if (nextPlan) {
      setTeachingPlanId(nextPlan.id);
      setLessonNumber(nextPlan.lessonNumber);
      setLessonTitle(nextPlan.lessonTitle);
    } else {
      setTeachingPlanId('');
      setLessonTitle('');
    }
  };

  useEffect(() => {
    if (prefilledSlot) {
      applySlot(prefilledSlot);
      onClearPrefill();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefilledSlot]);

  const classStudents = students.filter((s) => s.classId === classId && s.status === 'active');

  const toggleStudentAbsent = (studentId: string, status: AttendanceStatus | 'present') => {
    setAbsentMap((prev) => {
      const next = { ...prev };
      if (status === 'present') {
        delete next[studentId];
      } else {
        next[studentId] = { status, note: next[studentId]?.note ?? '' };
      }
      return next;
    });
  };

  const handleSelectPlan = (planId: string) => {
    setTeachingPlanId(planId);
    const plan = teachingPlans.find((p) => p.id === planId);
    if (plan) {
      setLessonNumber(plan.lessonNumber);
      setLessonTitle(plan.lessonTitle);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === classId);
    const sub = subjects.find((s) => s.id === subjectId);
    const tch = teachers.find((t) => t.id === teacherId);
    if (!cls || !sub || !tch || !lessonTitle.trim()) return;

    const absentees: AbsentStudentInput[] = Object.entries(absentMap).map(([sid, info]) => {
      const stu = classStudents.find((s) => s.id === sid);
      return {
        studentId: sid,
        studentCode: stu?.studentCode ?? 'HS',
        studentName: stu?.fullName ?? 'Học sinh',
        status: info.status,
        note: info.note,
      };
    });

    try {
      setSubmitting(true);
      await submitLogbookEntry(
        {
          semester,
          weekNumber,
          date,
          dayOfWeek,
          period,
          timetableSlotId: selectedSlotId,
          classId: cls.id,
          className: cls.name,
          subjectId: sub.id,
          subjectName: sub.name,
          teacherId: tch.id,
          teacherName: tch.fullName,
          teachingPlanId,
          lessonNumber,
          lessonTitle,
          totalStudents: Math.max(classStudents.length, cls.studentCount, 1),
          lessonRating,
          lessonScore,
          comment,
          homework,
        },
        absentees,
      );
      await onRefresh();
      setAbsentMap({});
      setComment('');
      setHomework('');
      await notify({
        variant: 'success',
        title: 'Đã ghi Sổ đầu bài trực tuyến',
        message: `Đã lưu báo cáo tiết dạy lớp ${cls.name} (${sub.name}) và tự động cập nhật tiến độ bài dạy cùng tổng hợp chuyên cần.`,
        detail: `Bài dạy: ${lessonTitle} · Xếp loại: ${lessonRating} (${lessonScore.toFixed(1)} điểm) · Vắng/muộn: ${absentees.length} HS`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể lưu Sổ đầu bài',
        message: formatActionError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEntry = async (entry: LogbookEntry) => {
    const ok = await confirm({
      title: 'Xác nhận xóa bản ghi Sổ đầu bài',
      message: `Bạn có chắc muốn xóa bản ghi "${entry.lessonTitle}" (${entry.className} · ${entry.subjectName} · ngày ${entry.date}) và các lượt điểm danh đi kèm?`,
      confirmText: 'Xác nhận xóa',
      destructive: true,
    });
    if (!ok) return;

    const linkedAttIds = attendanceRecords
      .filter((a) => a.logEntryId === entry.id)
      .map((a) => a.id);
    try {
      await deleteLogbookEntry(entry.id, linkedAttIds);
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã xóa bản ghi Sổ đầu bài',
        message: `Đã xóa tiết dạy "${entry.lessonTitle}" (lớp ${entry.className}) và cập nhật lại số liệu chuyên cần.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể xóa bản ghi Sổ đầu bài',
        message: formatActionError(err),
      });
    }
  };

  const filteredLogs = logbookEntries.filter((l) => {
    if (l.semester !== semester) return false;
    if (historyClassFilter !== 'all' && l.classId !== historyClassFilter) return false;
    if (historyTeacherFilter !== 'all' && l.teacherId !== historyTeacherFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Sổ đầu bài trực tuyến</h1>
          <p className="text-sm text-slate-600 mt-1">
            Giáo viên báo cáo trực tiếp sau tiết dạy · Tự động cập nhật tiến độ bài dạy &amp; tổng hợp chuyên cần
          </p>
        </div>
        <ExportButtons
          onExport={(format) =>
            exportLogbookEntries(
              filteredLogs,
              schoolMeta,
              `Học kỳ ${semester} (${filteredLogs.length} tiết)`,
              format,
            )
          }
        />
      </div>

      {/* Online Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">Báo cáo tiết dạy mới</h2>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Chọn nhanh từ TKB:
            </label>
            <select
              value={selectedSlotId}
              onChange={(e) => {
                const slot = semesterSlots.find((s) => s.id === e.target.value);
                if (slot) applySlot(slot);
                else setSelectedSlotId('');
              }}
              className="border border-slate-200 rounded-md px-2.5 py-1.5 text-xs bg-white max-w-xs"
            >
              <option value="">-- Nhập thủ công hoặc chọn tiết TKB --</option>
              {semesterSlots.map((s) => (
                <option key={s.id} value={s.id}>
                  {getDayLabel(s.dayOfWeek)} T{s.period} · {s.className} · {s.subjectName} ({s.teacherName})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Ngày dạy</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-slate-200 rounded-md px-2.5 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tuần học</label>
            <input
              type="number"
              min={1}
              max={35}
              required
              value={weekNumber}
              onChange={(e) => setWeekNumber(Number(e.target.value))}
              className="w-full border border-slate-200 rounded-md px-2.5 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Thứ / Tiết</label>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
                className="border border-slate-200 rounded-md px-2 py-2 text-xs"
              >
                {[2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d}>
                    T{d}
                  </option>
                ))}
              </select>
              <select
                value={period}
                onChange={(e) => setPeriod(Number(e.target.value))}
                className="border border-slate-200 rounded-md px-2 py-2 text-xs"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                  <option key={p} value={p}>
                    Tiết {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Lớp học</label>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setAbsentMap({});
              }}
              className="w-full border border-slate-200 rounded-md px-2.5 py-2 text-sm"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Lớp {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Môn học</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full border border-slate-200 rounded-md px-2.5 py-2 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Giáo viên</label>
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="w-full border border-slate-200 rounded-md px-2.5 py-2 text-sm"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Lesson & PPCT linking */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Liên kết bài dạy trong Kế hoạch (tự động hoàn thành)
            </label>
            <select
              value={teachingPlanId}
              onChange={(e) => handleSelectPlan(e.target.value)}
              className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm bg-white"
            >
              <option value="">-- Nhập bài dạy tự do --</option>
              {matchingPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  Tiết {p.lessonNumber}: {p.lessonTitle} (
                  {p.status === 'completed' ? 'Đã dạy' : 'Chưa xong'})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Tiết PPCT</label>
            <input
              type="number"
              min={1}
              max={200}
              required
              value={lessonNumber}
              onChange={(e) => setLessonNumber(Number(e.target.value))}
              className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>

          <div className="lg:col-span-6">
            <label className="block text-xs font-medium text-slate-700 mb-1">Tên bài dạy</label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.LESSON_TITLE_MAX}
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              placeholder="Nhập tên bài dạy thực tế trên lớp"
              className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Interactive Student Attendance Checklist */}
        <div className="border border-slate-200 rounded-md p-4 bg-slate-50/50">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-slate-700" />
              <span className="text-xs font-semibold text-slate-900">
                Điểm danh sĩ số lớp ({classStudents.length} học sinh · Vắng/muộn:{' '}
                <span className="font-mono tabular-nums text-blue-700">
                  {Object.keys(absentMap).length}
                </span>
                )
              </span>
            </div>
            <span className="text-xs text-slate-500">
              Mặc định Có mặt — chỉ chọn trạng thái đối với học sinh vắng hoặc đi muộn
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {classStudents.map((stu) => {
              const record = absentMap[stu.id];
              return (
                <div
                  key={stu.id}
                  className={`p-2.5 rounded border text-xs flex flex-col gap-1.5 ${
                    record ? 'bg-amber-50/60 border-amber-300' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-900 truncate">
                      {stu.studentCode} · {stu.fullName}
                    </span>
                    <select
                      aria-label={`Trạng thái chuyên cần ${stu.fullName}`}
                      value={record?.status ?? 'present'}
                      onChange={(e) =>
                        toggleStudentAbsent(stu.id, e.target.value as AttendanceStatus | 'present')
                      }
                      className="border border-slate-200 rounded px-1.5 py-1 text-[11px] bg-white"
                    >
                      <option value="present">Có mặt</option>
                      <option value="excused">Vắng có phép</option>
                      <option value="unexcused">Vắng không phép</option>
                      <option value="late">Đi muộn</option>
                    </select>
                  </div>
                  {record && (
                    <input
                      type="text"
                      maxLength={200}
                      placeholder="Lý do / ghi chú..."
                      value={record.note}
                      onChange={(e) =>
                        setAbsentMap((prev) => ({
                          ...prev,
                          [stu.id]: { ...prev[stu.id], note: e.target.value },
                        }))
                      }
                      className="w-full border border-slate-200 rounded px-2 py-1 text-[11px] bg-white"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Evaluation & Submit */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Xếp loại giờ học</label>
            <select
              value={lessonRating}
              onChange={(e) => setLessonRating(e.target.value as LessonRating)}
              className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
            >
              <option value="Tốt">Tốt</option>
              <option value="Khá">Khá</option>
              <option value="Trung bình">Trung bình</option>
              <option value="Yếu">Yếu</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Điểm giờ (0-10)</label>
            <input
              type="number"
              step={0.5}
              min={0}
              max={10}
              required
              value={lessonScore}
              onChange={(e) => setLessonScore(Number(e.target.value))}
              className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">Nhận xét tiết học</label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.COMMENT_MAX}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Nề nếp, tinh thần học tập của lớp..."
              className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">Dặn dò / Bài tập về nhà</label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.HOMEWORK_MAX}
              value={homework}
              onChange={(e) => setHomework(e.target.value)}
              placeholder="Nội dung chuẩn bị cho tiết sau..."
              className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-md transition-colors disabled:opacity-50 cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>{submitting ? 'Đang lưu sổ đầu bài...' : 'Lưu báo cáo Sổ đầu bài'}</span>
          </button>
        </div>
      </form>

      {/* Logbook History Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            Lịch sử Sổ đầu bài ({filteredLogs.length} tiết)
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={historyClassFilter}
              onChange={(e) => setHistoryClassFilter(e.target.value)}
              className="border border-slate-200 rounded-md px-2.5 py-1.5 text-xs bg-white"
            >
              <option value="all">Tất cả lớp</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Lớp {c.name}
                </option>
              ))}
            </select>
            <select
              value={historyTeacherFilter}
              onChange={(e) => setHistoryTeacherFilter(e.target.value)}
              className="border border-slate-200 rounded-md px-2.5 py-1.5 text-xs bg-white"
            >
              <option value="all">Tất cả giáo viên</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">Thời gian</th>
                <th className="py-2.5 px-4">Lớp · Môn · GV</th>
                <th className="py-2.5 px-4">Nội dung bài dạy</th>
                <th className="py-2.5 px-4">Chuyên cần</th>
                <th className="py-2.5 px-4">Đánh giá giờ</th>
                <th className="py-2.5 px-4">Nhận xét &amp; Dặn dò</th>
                <th className="py-2.5 px-4 text-right">Xóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Chưa có bản ghi sổ đầu bài nào cho bộ lọc này.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                      <div className="font-medium text-slate-900">{log.date}</div>
                      <div className="text-slate-500">
                        Tuần {log.weekNumber} · {getDayLabel(log.dayOfWeek)} · Tiết {log.period}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {log.className} · {log.subjectName}
                      </div>
                      <div className="text-xs text-slate-500">{log.teacherName}</div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="text-xs font-mono text-slate-500">PPCT Tiết {log.lessonNumber}</div>
                      <div className="font-medium text-slate-900">{log.lessonTitle}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-mono tabular-nums font-medium text-slate-800">
                        {log.totalStudents - log.absentCount}/{log.totalStudents} có mặt
                      </div>
                      <div className="text-slate-500 flex items-center gap-1 mt-0.5">
                        {log.absentCount > 0 && <UserX className="w-3 h-3 text-amber-600 shrink-0" />}
                        <span>{log.absentSummary}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          log.lessonRating === 'Tốt'
                            ? 'text-emerald-700'
                            : log.lessonRating === 'Khá'
                            ? 'text-blue-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {log.lessonRating} ({log.lessonScore.toFixed(1)})
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs text-xs text-slate-600">
                      <div>{log.comment || '—'}</div>
                      {log.homework && (
                        <div className="text-slate-500 mt-0.5">Dặn dò: {log.homework}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(log)}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Xóa bản ghi sổ đầu bài"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
