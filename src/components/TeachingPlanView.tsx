import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Circle, Plus, Trash2, X } from 'lucide-react';
import {
  EducationDataset,
  deleteTeachingPlan,
  saveTeachingPlan,
} from '../lib/firestoreService';
import { exportTeachingPlans } from '../lib/exportService';
import { BLUEPRINT_LIMITS, PlanStatus, TeachingPlan } from '../types/education';
import { formatActionError, useDialog } from './DialogProvider';
import { ExportButtons } from './ExportButtons';

interface TeachingPlanViewProps {
  dataset: EducationDataset;
  onRefresh: () => Promise<void>;
}

export function TeachingPlanView({ dataset, onRefresh }: TeachingPlanViewProps) {
  const { schoolMeta, teachers, classes, subjects, teachingPlans } = dataset;
  const semester = schoolMeta.currentSemester;
  const currentWeek = schoolMeta.currentWeek;

  const { notify, confirm } = useDialog();
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PlanStatus | 'behind'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formState, setFormState] = useState<{
    id?: string;
    teacherId: string;
    classId: string;
    subjectId: string;
    lessonNumber: number;
    chapter: string;
    lessonTitle: string;
    plannedWeek: number;
    periodsCount: number;
    status: PlanStatus;
    completedDate: string;
    notes: string;
  }>({
    teacherId: teachers[0]?.id ?? '',
    classId: classes[0]?.id ?? '',
    subjectId: subjects[0]?.id ?? '',
    lessonNumber: 1,
    chapter: 'Chương I',
    lessonTitle: '',
    plannedWeek: currentWeek,
    periodsCount: 2,
    status: 'planned',
    completedDate: '',
    notes: '',
  });

  const filteredPlans = teachingPlans.filter((p) => {
    if (p.semester !== semester) return false;
    if (teacherFilter !== 'all' && p.teacherId !== teacherFilter) return false;
    if (classFilter !== 'all' && p.classId !== classFilter) return false;
    if (statusFilter === 'behind') {
      return p.status !== 'completed' && p.plannedWeek < currentWeek;
    }
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    return true;
  });

  const completedCount = filteredPlans.filter((p) => p.status === 'completed').length;
  const behindCount = filteredPlans.filter(
    (p) => p.status !== 'completed' && p.plannedWeek < currentWeek,
  ).length;

  const filterLabelParts = [
    teacherFilter === 'all'
      ? 'Tất cả GV'
      : teachers.find((t) => t.id === teacherFilter)?.fullName ?? '',
    classFilter === 'all' ? 'Tất cả lớp' : `Lớp ${classes.find((c) => c.id === classFilter)?.name ?? ''}`,
  ];

  const openAddModal = () => {
    setFormState({
      teacherId: teacherFilter !== 'all' ? teacherFilter : teachers[0]?.id ?? '',
      classId: classFilter !== 'all' ? classFilter : classes[0]?.id ?? '',
      subjectId: subjects[0]?.id ?? '',
      lessonNumber: filteredPlans.length + 1,
      chapter: '',
      lessonTitle: '',
      plannedWeek: currentWeek,
      periodsCount: 2,
      status: 'planned',
      completedDate: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (plan: TeachingPlan) => {
    setFormState({
      id: plan.id,
      teacherId: plan.teacherId,
      classId: plan.classId,
      subjectId: plan.subjectId,
      lessonNumber: plan.lessonNumber,
      chapter: plan.chapter,
      lessonTitle: plan.lessonTitle,
      plannedWeek: plan.plannedWeek,
      periodsCount: plan.periodsCount,
      status: plan.status,
      completedDate: plan.completedDate,
      notes: plan.notes,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const tch = teachers.find((t) => t.id === formState.teacherId);
    const cls = classes.find((c) => c.id === formState.classId);
    const sub = subjects.find((s) => s.id === formState.subjectId);
    if (!tch || !cls || !sub || !formState.lessonTitle.trim()) return;
    const isEdit = Boolean(formState.id);
    const title = formState.lessonTitle.trim();

    try {
      setSaving(true);
      await saveTeachingPlan({
        id: formState.id,
        teacherId: tch.id,
        teacherName: tch.fullName,
        classId: cls.id,
        className: cls.name,
        subjectId: sub.id,
        subjectName: sub.name,
        semester,
        lessonNumber: formState.lessonNumber,
        chapter: formState.chapter || 'Chương chung',
        lessonTitle: formState.lessonTitle,
        plannedWeek: formState.plannedWeek,
        periodsCount: formState.periodsCount,
        status: formState.status,
        completedDate:
          formState.status === 'completed'
            ? formState.completedDate || new Date().toISOString().slice(0, 10)
            : '',
        logEntryId: '',
        notes: formState.notes,
      });
      await onRefresh();
      setModalOpen(false);
      await notify({
        variant: 'success',
        title: isEdit ? 'Đã cập nhật bài dạy' : 'Đã thêm bài dạy mới',
        message: `Bài "${title}" (Tiết PPCT ${formState.lessonNumber} · Lớp ${cls.name} · ${sub.name}) đã được lưu.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể lưu bài dạy',
        message: formatActionError(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (plan: TeachingPlan, nextStatus: PlanStatus) => {
    const statusLabel =
      nextStatus === 'completed'
        ? 'Đã hoàn thành'
        : nextStatus === 'in_progress'
        ? 'Đang dạy'
        : 'Chưa dạy';
    try {
      await saveTeachingPlan({
        ...plan,
        status: nextStatus,
        completedDate:
          nextStatus === 'completed'
            ? plan.completedDate || new Date().toISOString().slice(0, 10)
            : '',
      });
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã cập nhật tiến độ bài dạy',
        message: `Bài "${plan.lessonTitle}" (Lớp ${plan.className}) đã chuyển sang trạng thái "${statusLabel}".`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể cập nhật trạng thái',
        message: formatActionError(err),
      });
    }
  };

  const handleDelete = async (plan: TeachingPlan) => {
    const ok = await confirm({
      title: 'Xác nhận xóa bài dạy',
      message: `Bạn có chắc muốn xóa bài dạy "${plan.lessonTitle}" (Tiết ${plan.lessonNumber} · Lớp ${plan.className}) khỏi kế hoạch giảng dạy?`,
      confirmText: 'Xác nhận xóa',
      destructive: true,
    });
    if (!ok) return;

    try {
      await deleteTeachingPlan(plan.id);
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã xóa bài dạy',
        message: `Bài dạy "${plan.lessonTitle}" đã được xóa khỏi kế hoạch giảng dạy.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể xóa bài dạy',
        message: formatActionError(err),
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Kế hoạch giảng dạy từng bài dạy (PPCT)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tổng số {filteredPlans.length} bài · Hoàn thành {completedCount} bài · Chậm tiến độ{' '}
            {behindCount} bài (so với Tuần {currentWeek})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons
            onExport={(format) =>
              exportTeachingPlans(filteredPlans, schoolMeta, filterLabelParts.join(' · '), format)
            }
          />
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm bài dạy</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center gap-3">
        <select
          value={teacherFilter}
          onChange={(e) => setTeacherFilter(e.target.value)}
          className="border border-slate-200 rounded-md px-3 py-1.5 text-sm text-slate-800 bg-white"
        >
          <option value="all">Tất cả giáo viên</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.fullName} ({t.primarySubject})
            </option>
          ))}
        </select>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="border border-slate-200 rounded-md px-3 py-1.5 text-sm text-slate-800 bg-white"
        >
          <option value="all">Tất cả lớp</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Lớp {c.name}
            </option>
          ))}
        </select>

        <div className="inline-flex p-1 bg-slate-100 rounded-md flex-wrap">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'completed', label: 'Hoàn thành' },
              { id: 'in_progress', label: 'Đang dạy' },
              { id: 'planned', label: 'Chưa dạy' },
              { id: 'behind', label: 'Chậm tiến độ' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">PPCT</th>
                <th className="py-2.5 px-4">Lớp · Môn · GV</th>
                <th className="py-2.5 px-4">Chương &amp; Tên bài dạy</th>
                <th className="py-2.5 px-4 text-right">Tuần DK</th>
                <th className="py-2.5 px-4">Trạng thái</th>
                <th className="py-2.5 px-4">Ngày hoàn thành</th>
                <th className="py-2.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredPlans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Không có bài dạy nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                filteredPlans.map((plan) => {
                  const isBehind = plan.status !== 'completed' && plan.plannedWeek < currentWeek;
                  return (
                    <tr key={plan.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-slate-700 whitespace-nowrap">
                        Tiết {plan.lessonNumber}
                        <div className="font-normal text-slate-400">{plan.periodsCount} tiết</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {plan.className} · {plan.subjectName}
                        </div>
                        <div className="text-xs text-slate-500">{plan.teacherName}</div>
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <div className="text-xs text-slate-500">{plan.chapter}</div>
                        <div className="font-medium text-slate-900 mt-0.5">{plan.lessonTitle}</div>
                        {plan.notes && (
                          <div className="text-xs text-slate-500 mt-0.5">{plan.notes}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span className={isBehind ? 'text-amber-700 font-semibold' : 'text-slate-700'}>
                          Tuần {plan.plannedWeek}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {plan.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đã hoàn thành
                          </span>
                        ) : isBehind ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Chậm tiến độ
                          </span>
                        ) : plan.status === 'in_progress' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
                            <Clock className="w-3.5 h-3.5" />
                            Đang dạy
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                            <Circle className="w-3.5 h-3.5" />
                            Chưa dạy
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {plan.completedDate || '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <select
                            aria-label="Cập nhật trạng thái bài dạy"
                            value={plan.status}
                            onChange={(e) => handleQuickStatus(plan, e.target.value as PlanStatus)}
                            className="border border-slate-200 rounded px-2 py-1 text-xs text-slate-700 bg-white"
                          >
                            <option value="planned">Chưa dạy</option>
                            <option value="in_progress">Đang dạy</option>
                            <option value="completed">Hoàn thành</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => openEditModal(plan)}
                            className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(plan)}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Xóa bài dạy"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Lesson Plan Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {formState.id ? 'Cập nhật bài dạy' : 'Thêm bài dạy vào Kế hoạch giảng dạy'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Giáo viên</label>
                  <select
                    value={formState.teacherId}
                    onChange={(e) => setFormState({ ...formState, teacherId: e.target.value })}
                    className="w-full border border-slate-200 rounded-md px-2.5 py-2 text-sm"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Lớp học</label>
                  <select
                    value={formState.classId}
                    onChange={(e) => setFormState({ ...formState, classId: e.target.value })}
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
                    value={formState.subjectId}
                    onChange={(e) => setFormState({ ...formState, subjectId: e.target.value })}
                    className="w-full border border-slate-200 rounded-md px-2.5 py-2 text-sm"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tiết PPCT</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    required
                    value={formState.lessonNumber}
                    onChange={(e) =>
                      setFormState({ ...formState, lessonNumber: Number(e.target.value) })
                    }
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tuần dự kiến</label>
                  <input
                    type="number"
                    min={1}
                    max={35}
                    required
                    value={formState.plannedWeek}
                    onChange={(e) =>
                      setFormState({ ...formState, plannedWeek: Number(e.target.value) })
                    }
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Số tiết</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    required
                    value={formState.periodsCount}
                    onChange={(e) =>
                      setFormState({ ...formState, periodsCount: Number(e.target.value) })
                    }
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Chương / Chủ đề</label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.CHAPTER_MAX}
                  required
                  value={formState.chapter}
                  onChange={(e) => setFormState({ ...formState, chapter: e.target.value })}
                  placeholder="Vd: Chương IV: Vectơ"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tên bài dạy</label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.LESSON_TITLE_MAX}
                  required
                  value={formState.lessonTitle}
                  onChange={(e) => setFormState({ ...formState, lessonTitle: e.target.value })}
                  placeholder="Nhập tên bài dạy theo PPCT"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Trạng thái</label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState({ ...formState, status: e.target.value as PlanStatus })
                    }
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                  >
                    <option value="planned">Chưa dạy</option>
                    <option value="in_progress">Đang dạy</option>
                    <option value="completed">Đã hoàn thành</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Ngày hoàn thành
                  </label>
                  <input
                    type="date"
                    value={formState.completedDate}
                    onChange={(e) => setFormState({ ...formState, completedDate: e.target.value })}
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ghi chú chuyên môn</label>
                <textarea
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.NOTES_MAX}
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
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
                  {saving ? 'Đang lưu...' : 'Lưu bài dạy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
