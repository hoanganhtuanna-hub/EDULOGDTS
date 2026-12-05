import React, { useState } from 'react';
import { Calendar, ClipboardEdit, Plus, Trash2, X } from 'lucide-react';
import { EducationDataset, deleteTimetableSlot, saveTimetableSlot } from '../lib/firestoreService';
import { exportTimetable } from '../lib/exportService';
import { TimetableSlot, getDayLabel } from '../types/education';
import { formatActionError, useDialog } from './DialogProvider';
import { ExportButtons } from './ExportButtons';

interface TimetableViewProps {
  dataset: EducationDataset;
  onRefresh: () => Promise<void>;
  onOpenLogbookFromSlot: (slot: TimetableSlot) => void;
}

const DAYS = [2, 3, 4, 5, 6, 7];
const PERIODS = [1, 2, 3, 4, 5, 6, 7];

export function TimetableView({ dataset, onRefresh, onOpenLogbookFromSlot }: TimetableViewProps) {
  const { schoolMeta, classes, teachers, subjects, timetableSlots } = dataset;
  const semester = schoolMeta.currentSemester;

  const { notify, confirm } = useDialog();
  const [mode, setMode] = useState<'class' | 'teacher'>('class');
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id ?? '');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id ?? '');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formState, setFormState] = useState<{
    id?: string;
    dayOfWeek: number;
    period: number;
    classId: string;
    subjectId: string;
    teacherId: string;
    room: string;
  }>({
    dayOfWeek: 2,
    period: 1,
    classId: classes[0]?.id ?? '',
    subjectId: subjects[0]?.id ?? '',
    teacherId: teachers[0]?.id ?? '',
    room: 'P.201',
  });

  const activeClassId = classes.some((c) => c.id === selectedClassId)
    ? selectedClassId
    : classes[0]?.id ?? '';
  const activeTeacherId = teachers.some((t) => t.id === selectedTeacherId)
    ? selectedTeacherId
    : teachers[0]?.id ?? '';

  const filteredSlots = timetableSlots.filter((slot) => {
    if (slot.semester !== semester) return false;
    return mode === 'class' ? slot.classId === activeClassId : slot.teacherId === activeTeacherId;
  });

  const filterLabel =
    mode === 'class'
      ? `Lớp ${classes.find((c) => c.id === activeClassId)?.name ?? ''}`
      : `GV ${teachers.find((t) => t.id === activeTeacherId)?.fullName ?? ''}`;

  const openCreateModal = (dayOfWeek = 2, period = 1) => {
    const cls = classes.find((c) => c.id === activeClassId) ?? classes[0];
    setFormState({
      dayOfWeek,
      period,
      classId: cls?.id ?? '',
      subjectId: subjects[0]?.id ?? '',
      teacherId: mode === 'teacher' ? activeTeacherId : teachers[0]?.id ?? '',
      room: cls?.room ?? 'P.201',
    });
    setModalOpen(true);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === formState.classId);
    const sub = subjects.find((s) => s.id === formState.subjectId);
    const tch = teachers.find((t) => t.id === formState.teacherId);
    if (!cls || !sub || !tch) return;

    try {
      setSaving(true);
      await saveTimetableSlot({
        id: formState.id,
        semester,
        dayOfWeek: formState.dayOfWeek,
        period: formState.period,
        classId: cls.id,
        className: cls.name,
        subjectId: sub.id,
        subjectName: sub.name,
        teacherId: tch.id,
        teacherName: tch.fullName,
        room: formState.room || cls.room,
      });
      await onRefresh();
      setModalOpen(false);
      await notify({
        variant: 'success',
        title: 'Đã lưu phân công Thời khóa biểu',
        message: `Đã xếp ${sub.name} · Lớp ${cls.name} (${getDayLabel(formState.dayOfWeek)}, Tiết ${formState.period}) cho GV ${tch.fullName}.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể lưu tiết Thời khóa biểu',
        message: formatActionError(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSlot = async (slot: TimetableSlot) => {
    const ok = await confirm({
      title: 'Xác nhận xóa tiết Thời khóa biểu',
      message: `Bạn có chắc muốn xóa tiết ${slot.period} (${getDayLabel(slot.dayOfWeek)}) · ${slot.subjectName} · Lớp ${slot.className}?`,
      confirmText: 'Xác nhận xóa',
      destructive: true,
    });
    if (!ok) return;

    try {
      await deleteTimetableSlot(slot.id);
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã xóa tiết Thời khóa biểu',
        message: `Đã gỡ tiết ${slot.period} (${getDayLabel(slot.dayOfWeek)}) môn ${slot.subjectName} khỏi thời khóa biểu.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể xóa tiết Thời khóa biểu',
        message: formatActionError(err),
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Thời khóa biểu giảng dạy</h1>
          <p className="text-sm text-slate-600 mt-1">
            Phân công tiết học theo tuần · Nhấn trực tiếp vào tiết học để ghi Sổ đầu bài
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons
            onExport={(format) => exportTimetable(filteredSlots, schoolMeta, filterLabel, format)}
          />
          <button
            type="button"
            onClick={() => openCreateModal(2, 1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm tiết TKB</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setMode('class')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'class' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Xem theo Lớp
            </button>
            <button
              type="button"
              onClick={() => setMode('teacher')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'teacher' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Xem theo Giáo viên
            </button>
          </div>

          {mode === 'class' ? (
            <select
              value={activeClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="border border-slate-200 rounded-md px-3 py-1.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Lớp {c.name} · GVCN {c.homeroomTeacherName}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={activeTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="border border-slate-200 rounded-md px-3 py-1.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} · {t.fullName} ({t.primarySubject})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
          <Calendar className="w-4 h-4 text-slate-400" />
          <span>Tổng cộng {filteredSlots.length} tiết/tuần</span>
        </div>
      </div>

      {/* Timetable Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-3 px-3 text-center w-20 border-r border-slate-200">Tiết</th>
                {DAYS.map((d) => (
                  <th key={d} className="py-3 px-3 text-left border-r border-slate-200 last:border-r-0">
                    {getDayLabel(d)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {PERIODS.map((period) => (
                <tr key={period} className="divide-x divide-slate-200">
                  <td className="py-3 px-3 text-center font-mono tabular-nums text-xs font-semibold text-slate-700 bg-slate-50/60">
                    Tiết {period}
                    <div className="text-[11px] font-normal text-slate-400 mt-0.5">
                      {period <= 5 ? 'Sáng' : 'Chiều'}
                    </div>
                  </td>
                  {DAYS.map((day) => {
                    const cellSlots = filteredSlots.filter(
                      (s) => s.dayOfWeek === day && s.period === period,
                    );
                    return (
                      <td key={`${day}-${period}`} className="p-2 align-top min-w-[130px]">
                        {cellSlots.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => openCreateModal(day, period)}
                            className="w-full h-16 border border-dashed border-slate-200 rounded hover:border-blue-300 hover:bg-blue-50/30 text-slate-300 hover:text-blue-600 flex items-center justify-center transition-colors cursor-pointer"
                            title="Thêm tiết học vào ô này"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <div className="space-y-1.5">
                            {cellSlots.map((slot) => (
                              <div
                                key={slot.id}
                                className="p-2.5 rounded border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-blue-300 transition-colors"
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <span className="text-xs font-semibold text-slate-900">
                                    {slot.subjectName}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSlot(slot)}
                                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                                    title="Xóa tiết này"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                                <div className="text-xs text-slate-600 mt-0.5">
                                  {mode === 'class' ? slot.teacherName : `Lớp ${slot.className}`}
                                  {slot.room ? ` · ${slot.room}` : ''}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onOpenLogbookFromSlot(slot)}
                                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
                                >
                                  <ClipboardEdit className="w-3 h-3" />
                                  <span>Ghi sổ đầu bài</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Timetable Slot Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Phân công tiết Thời khóa biểu</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSlot} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Thứ</label>
                  <select
                    value={formState.dayOfWeek}
                    onChange={(e) => setFormState({ ...formState, dayOfWeek: Number(e.target.value) })}
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {getDayLabel(d)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tiết học</label>
                  <select
                    value={formState.period}
                    onChange={(e) => setFormState({ ...formState, period: Number(e.target.value) })}
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                  >
                    {PERIODS.map((p) => (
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
                  value={formState.classId}
                  onChange={(e) => setFormState({ ...formState, classId: e.target.value })}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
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
                  value={formState.subjectId}
                  onChange={(e) => setFormState({ ...formState, subjectId: e.target.value })}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Giáo viên giảng dạy</label>
                <select
                  value={formState.teacherId}
                  onChange={(e) => setFormState({ ...formState, teacherId: e.target.value })}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.primarySubject})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phòng học</label>
                <input
                  type="text"
                  maxLength={32}
                  value={formState.room}
                  onChange={(e) => setFormState({ ...formState, room: e.target.value })}
                  placeholder="Vd: P.201, Lab Lý"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Đang lưu...' : 'Lưu phân công'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
