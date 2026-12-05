import { AlertTriangle, BookOpen, CheckCircle2, ClipboardCheck, Clock } from 'lucide-react';
import { EducationDataset } from '../lib/firestoreService';
import {
  computeStudentAttendanceSummaries,
  computeTeacherProgressSummaries,
} from '../lib/analytics';
import { ExportFormat, exportLogbookEntries, exportTeacherDossier } from '../lib/exportService';
import { ExportButtons } from './ExportButtons';

interface OverviewViewProps {
  dataset: EducationDataset;
  onNavigate: (tab: string) => void;
  onSelectTeacher: (teacherId: string) => void;
}

export function OverviewView({ dataset, onNavigate, onSelectTeacher }: OverviewViewProps) {
  const { schoolMeta, teachers, teachingPlans, timetableSlots, logbookEntries, students, attendanceRecords } =
    dataset;
  const semester = schoolMeta.currentSemester;
  const currentWeek = schoolMeta.currentWeek;

  const teacherProgress = computeTeacherProgressSummaries(
    teachers,
    teachingPlans,
    timetableSlots,
    logbookEntries,
    semester,
    currentWeek,
  );

  const attendanceSummaries = computeStudentAttendanceSummaries(
    students,
    logbookEntries,
    attendanceRecords,
    semester,
  );

  const semesterPlans = teachingPlans.filter((p) => p.semester === semester);
  const completedPlans = semesterPlans.filter((p) => p.status === 'completed').length;
  const behindPlans = semesterPlans.filter(
    (p) => p.status !== 'completed' && p.plannedWeek < currentWeek,
  );
  const overallProgressRate =
    semesterPlans.length > 0 ? Math.round((completedPlans / semesterPlans.length) * 100) : 0;

  const avgAttendanceRate =
    attendanceSummaries.length > 0
      ? (
          attendanceSummaries.reduce((acc, s) => acc + s.attendanceRate, 0) /
          attendanceSummaries.length
        ).toFixed(1)
      : '100.0';

  const semesterLogs = logbookEntries.filter((l) => l.semester === semester);

  const handleTeacherExport = async (teacherId: string, format: ExportFormat) => {
    const teacher = teachers.find((t) => t.id === teacherId);
    const prog = teacherProgress.find((tp) => tp.teacher.id === teacherId);
    if (!teacher || !prog) return;
    const tSlots = timetableSlots.filter((s) => s.teacherId === teacherId && s.semester === semester);
    const tPlans = teachingPlans.filter((p) => p.teacherId === teacherId && p.semester === semester);
    const tLogs = logbookEntries.filter((l) => l.teacherId === teacherId && l.semester === semester);
    await exportTeacherDossier(teacher, prog, tSlots, tPlans, tLogs, schoolMeta, format);
  };

  return (
    <div className="space-y-6">
      {/* Header summary strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Theo dõi tiến trình giảng dạy &amp; Sổ đầu bài
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {schoolMeta.schoolName} · Năm học {schoolMeta.academicYear} · Học kỳ{' '}
            {semester === 'HK1' ? 'I' : 'II'} · Tuần học thứ{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900">{currentWeek}</span>
          </p>
        </div>
        <ExportButtons
          onExport={(format) =>
            exportLogbookEntries(semesterLogs, schoolMeta, `Học kỳ ${semester}`, format)
          }
          excelLabel="Xuất Nhật ký (.xlsx)"
          wordLabel="Xuất Nhật ký (.docx)"
        />
      </div>

      {/* 4-column KPI bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Tiến độ chương trình</span>
            <BookOpen className="w-4 h-4 text-blue-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {overallProgressRate}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              ({completedPlans}/{semesterPlans.length} bài)
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 rounded-full"
              style={{ width: `${overallProgressRate}%` }}
            />
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Lượt ghi Sổ đầu bài</span>
            <ClipboardCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {semesterLogs.length}
            </span>
            <span className="text-xs text-slate-500">tiết đã báo cáo</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Trên {timetableSlots.filter((s) => s.semester === semester).length} tiết phân công/tuần
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Chuyên cần toàn trường</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {avgAttendanceRate}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              ({students.length} học sinh)
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Tự động tổng hợp từ Sổ đầu bài
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Bài chậm tiến độ</span>
            <AlertTriangle
              className={`w-4 h-4 ${behindPlans.length > 0 ? 'text-amber-600' : 'text-slate-400'}`}
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-2xl font-semibold font-mono tabular-nums ${
                behindPlans.length > 0 ? 'text-amber-700' : 'text-slate-900'
              }`}
            >
              {behindPlans.length}
            </span>
            <span className="text-xs text-slate-500">bài trước tuần {currentWeek}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('plans')}
            className="mt-2 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
          >
            Xem chi tiết kế hoạch bài dạy →
          </button>
        </div>
      </div>

      {/* Teacher Teaching Progress Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tiến trình giảng dạy theo Giáo viên
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Đối chiếu số bài đã dạy qua Sổ đầu bài với phân phối chương trình đến Tuần {currentWeek}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('teachers')}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
          >
            Quản lý hồ sơ giáo viên →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">Mã GV</th>
                <th className="py-2.5 px-4">Giáo viên</th>
                <th className="py-2.5 px-4">Tổ · Môn chính</th>
                <th className="py-2.5 px-4 text-right">TKB/Tuần</th>
                <th className="py-2.5 px-4">Hoàn thành bài dạy</th>
                <th className="py-2.5 px-4 text-right">Chậm TĐ</th>
                <th className="py-2.5 px-4 text-right">ĐTB Giờ dạy</th>
                <th className="py-2.5 px-4 text-right">Xuất hồ sơ GV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {teacherProgress.map((tp) => (
                <tr key={tp.teacher.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {tp.teacher.code}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onSelectTeacher(tp.teacher.id)}
                      className="font-medium text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                    >
                      {tp.teacher.fullName}
                    </button>
                    {tp.teacher.homeroomClass && (
                      <div className="text-xs text-slate-500">Chủ nhiệm {tp.teacher.homeroomClass}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    <span>{tp.teacher.department}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="font-medium text-slate-800">{tp.teacher.primarySubject}</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {tp.weeklyTimetableSlots}/{tp.teacher.targetPeriodsPerWeek}
                  </td>
                  <td className="py-3 px-4 min-w-[180px]">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {tp.completedLessons}/{tp.totalPlannedLessons} bài
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {tp.completionRate}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          tp.behindScheduleLessons > 0 ? 'bg-amber-600' : 'bg-blue-700'
                        }`}
                        style={{ width: `${tp.completionRate}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {tp.behindScheduleLessons > 0 ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                        <Clock className="w-3.5 h-3.5" />
                        {tp.behindScheduleLessons} bài
                      </span>
                    ) : (
                      <span className="text-xs text-emerald-700 font-medium">Đúng tiến độ</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                    {tp.avgLessonScore > 0 ? tp.avgLessonScore.toFixed(1) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex justify-end">
                      <ExportButtons
                        compact
                        excelLabel="XLSX"
                        wordLabel="DOCX"
                        onExport={(format) => handleTeacherExport(tp.teacher.id, format)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-column split: Behind schedule alerts & Recent logbook */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-slate-200 rounded-lg flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Bài dạy cần lưu ý tiến độ (trước Tuần {currentWeek})
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {behindPlans.length} bài
            </span>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {behindPlans.length === 0 ? (
              <div className="p-6 text-sm text-slate-500 text-center">
                Toàn bộ bài dạy đến tuần {currentWeek} đều đúng kế hoạch.
              </div>
            ) : (
              behindPlans.slice(0, 5).map((p) => (
                <div key={p.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      Tiết {p.lessonNumber}: {p.lessonTitle}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Lớp {p.className} · {p.subjectName} · GV {p.teacherName}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-medium text-amber-700 font-mono tabular-nums">
                      KH Tuần {p.plannedWeek}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {p.status === 'in_progress' ? 'Đang dạy' : 'Chưa dạy'}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Sổ đầu bài cập nhật gần đây
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('logbook')}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              Mở Sổ đầu bài →
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {semesterLogs.length === 0 ? (
              <div className="p-6 text-sm text-slate-500 text-center">
                Chưa có bản ghi sổ đầu bài nào trong học kỳ này.
              </div>
            ) : (
              semesterLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {log.className} · {log.subjectName}: {log.lessonTitle}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      GV {log.teacherName} · {log.date} · Tiết {log.period} · Vắng {log.absentCount}/
                      {log.totalStudents}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-medium text-emerald-700">
                      {log.lessonRating} ({log.lessonScore.toFixed(1)})
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
