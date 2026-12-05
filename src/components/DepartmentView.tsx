import React, { useState } from 'react';
import {
  Building2,
  Edit3,
  Plus,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  EducationDataset,
  deleteDepartment,
  deleteTeacher,
  saveDepartment,
  saveTeacher,
} from '../lib/firestoreService';
import { exportDepartments } from '../lib/exportService';
import { BLUEPRINT_LIMITS, Department, Teacher } from '../types/education';
import { formatActionError, useDialog } from './DialogProvider';
import { ExportButtons } from './ExportButtons';

interface DepartmentViewProps {
  dataset: EducationDataset;
  onRefresh: () => Promise<void>;
  onSelectTeacher: (teacherId: string) => void;
}

export function DepartmentView({
  dataset,
  onRefresh,
  onSelectTeacher,
}: DepartmentViewProps) {
  const { schoolMeta, departments, teachers, subjects, classes } = dataset;
  const { notify, confirm } = useDialog();

  // Add/Edit Department modal state
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptSaving, setDeptSaving] = useState(false);
  const [deptForm, setDeptForm] = useState({
    code: '',
    name: '',
    headTeacherName: '',
    subjectFocus: '',
    description: '',
  });

  // Manage Teachers inside a Department modal state
  const [managingDeptId, setManagingDeptId] = useState<string | null>(null);
  const [teacherSaving, setTeacherSaving] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [existingTeacherToAdd, setExistingTeacherToAdd] = useState<string>('');
  const [teacherForm, setTeacherForm] = useState({
    code: '',
    fullName: '',
    primarySubject: subjects[0]?.name ?? 'Toán học',
    homeroomClass: '',
    targetPeriodsPerWeek: 17,
  });

  const managingDept = departments.find((d) => d.id === managingDeptId) ?? null;
  const managingMembers = managingDept
    ? teachers.filter((t) => t.department === managingDept.name)
    : [];
  const otherTeachers = managingDept
    ? teachers.filter((t) => t.department !== managingDept.name)
    : [];

  const unassignedTeachers = teachers.filter(
    (t) => !departments.some((d) => d.name === t.department),
  );

  // =========================================================
  // Department CRUD Handlers
  // =========================================================
  const openCreateDept = () => {
    setEditingDept(null);
    setDeptForm({
      code: `TO_CM_${departments.length + 1}`,
      name: '',
      headTeacherName: '',
      subjectFocus: '',
      description: '',
    });
    setDeptModalOpen(true);
  };

  const openEditDept = (dept: Department) => {
    setEditingDept(dept);
    setDeptForm({
      code: dept.code,
      name: dept.name,
      headTeacherName: dept.headTeacherName,
      subjectFocus: dept.subjectFocus,
      description: dept.description,
    });
    setDeptModalOpen(true);
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptForm.code.trim() || !deptForm.name.trim()) return;
    const isEdit = Boolean(editingDept);
    const savedName = deptForm.name.trim();
    try {
      setDeptSaving(true);
      await saveDepartment(
        {
          id: editingDept?.id,
          code: deptForm.code,
          name: deptForm.name,
          headTeacherName: deptForm.headTeacherName,
          subjectFocus: deptForm.subjectFocus,
          description: deptForm.description,
        },
        editingDept?.name,
        teachers,
      );
      await onRefresh();
      setDeptModalOpen(false);
      await notify({
        variant: 'success',
        title: isEdit ? 'Đã cập nhật tổ chuyên môn' : 'Đã thêm tổ chuyên môn mới',
        message: isEdit
          ? `Thông tin tổ "${savedName}" đã được cập nhật thành công.`
          : `Tổ chuyên môn "${savedName}" đã được tạo và lưu vào hệ thống.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể lưu tổ chuyên môn',
        message: formatActionError(err),
      });
    } finally {
      setDeptSaving(false);
    }
  };

  const handleRequestDeleteDept = async (dept: Department) => {
    const ok = await confirm({
      title: `Xác nhận xóa ${dept.name}`,
      message:
        'Bạn có chắc chắn muốn xóa tổ chuyên môn này? Các giáo viên hiện thuộc tổ sẽ được chuyển sang trạng thái "Chưa phân tổ" để bạn phân công lại sau.',
      confirmText: 'Xác nhận xóa',
      destructive: true,
    });
    if (!ok) return;

    try {
      setDeptSaving(true);
      await deleteDepartment(dept.id, dept.name, teachers);
      await onRefresh();
      if (managingDeptId === dept.id) {
        setManagingDeptId(null);
      }
      await notify({
        variant: 'success',
        title: 'Đã xóa tổ chuyên môn',
        message: `Tổ "${dept.name}" đã được xóa khỏi danh sách.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể xóa tổ chuyên môn',
        message: formatActionError(err),
      });
    } finally {
      setDeptSaving(false);
    }
  };

  // =========================================================
  // Manage Teachers Inside Selected Department Handlers
  // =========================================================
  const openManageMembers = (dept: Department) => {
    setManagingDeptId(dept.id);
    setEditingTeacher(null);
    setExistingTeacherToAdd('');
    setTeacherForm({
      code: `GV0${teachers.length + 1}`,
      fullName: '',
      primarySubject: subjects[0]?.name ?? 'Toán học',
      homeroomClass: '',
      targetPeriodsPerWeek: 17,
    });
  };

  const startEditMember = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setTeacherForm({
      code: teacher.code,
      fullName: teacher.fullName,
      primarySubject: teacher.primarySubject,
      homeroomClass: teacher.homeroomClass,
      targetPeriodsPerWeek: teacher.targetPeriodsPerWeek,
    });
  };

  const resetTeacherForm = () => {
    setEditingTeacher(null);
    setTeacherForm({
      code: `GV0${teachers.length + 1}`,
      fullName: '',
      primarySubject: subjects[0]?.name ?? 'Toán học',
      homeroomClass: '',
      targetPeriodsPerWeek: 17,
    });
  };

  const handleSaveTeacherInDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingDept || !teacherForm.code.trim() || !teacherForm.fullName.trim()) return;
    const isEdit = Boolean(editingTeacher);
    const teacherName = teacherForm.fullName.trim();
    const deptName = managingDept.name;
    try {
      setTeacherSaving(true);
      await saveTeacher({
        id: editingTeacher?.id,
        code: teacherForm.code,
        fullName: teacherForm.fullName,
        department: deptName,
        primarySubject: teacherForm.primarySubject,
        homeroomClass: teacherForm.homeroomClass,
        targetPeriodsPerWeek: teacherForm.targetPeriodsPerWeek,
      });
      await onRefresh();
      resetTeacherForm();
      await notify({
        variant: 'success',
        title: isEdit ? 'Đã cập nhật giáo viên' : 'Đã thêm giáo viên mới',
        message: isEdit
          ? `Hồ sơ giáo viên ${teacherName} (${deptName}) đã được cập nhật.`
          : `Giáo viên ${teacherName} đã được thêm mới vào ${deptName}.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể lưu thông tin giáo viên',
        message: formatActionError(err),
      });
    } finally {
      setTeacherSaving(false);
    }
  };

  const handleAssignExistingTeacher = async () => {
    if (!managingDept || !existingTeacherToAdd) return;
    const target = teachers.find((t) => t.id === existingTeacherToAdd);
    if (!target) return;
    try {
      setTeacherSaving(true);
      await saveTeacher({
        ...target,
        department: managingDept.name,
      });
      await onRefresh();
      setExistingTeacherToAdd('');
      await notify({
        variant: 'success',
        title: 'Đã điều chuyển giáo viên',
        message: `Giáo viên ${target.fullName} đã được chuyển vào ${managingDept.name}.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể điều chuyển giáo viên',
        message: formatActionError(err),
      });
    } finally {
      setTeacherSaving(false);
    }
  };

  const handleRemoveFromDept = async (teacher: Teacher) => {
    const ok = await confirm({
      title: `Gỡ ${teacher.fullName} khỏi tổ?`,
      message: `Giáo viên ${teacher.fullName} sẽ được chuyển sang trạng thái "Chưa phân tổ" (dữ liệu giảng dạy vẫn giữ nguyên).`,
      confirmText: 'Gỡ khỏi tổ',
      destructive: true,
    });
    if (!ok) return;

    try {
      setTeacherSaving(true);
      await saveTeacher({
        ...teacher,
        department: 'Chưa phân tổ',
      });
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã gỡ giáo viên khỏi tổ',
        message: `Giáo viên ${teacher.fullName} hiện đang ở trạng thái "Chưa phân tổ".`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể gỡ giáo viên',
        message: formatActionError(err),
      });
    } finally {
      setTeacherSaving(false);
    }
  };

  const handleDeleteTeacherCompletely = async (teacher: Teacher) => {
    const ok = await confirm({
      title: `Xác nhận xóa giáo viên ${teacher.fullName}`,
      message: `Bạn có chắc chắn muốn xóa vĩnh viễn giáo viên ${teacher.code} · ${teacher.fullName} khỏi hệ thống?`,
      confirmText: 'Xác nhận xóa',
      destructive: true,
    });
    if (!ok) return;

    try {
      setTeacherSaving(true);
      await deleteTeacher(teacher.id);
      await onRefresh();
      if (editingTeacher?.id === teacher.id) {
        resetTeacherForm();
      }
      await notify({
        variant: 'success',
        title: 'Đã xóa giáo viên',
        message: `Đã xóa giáo viên ${teacher.fullName} khỏi hệ thống.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể xóa giáo viên',
        message: formatActionError(err),
      });
    } finally {
      setTeacherSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Quản lý Tổ chuyên môn &amp; Thành viên
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tổng số {departments.length} tổ chuyên môn · {teachers.length} giáo viên ·{' '}
            {unassignedTeachers.length > 0
              ? `${unassignedTeachers.length} giáo viên chưa phân tổ`
              : 'Đã phân công đầy đủ'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons
            onExport={(format) => exportDepartments(departments, teachers, schoolMeta, format)}
            excelLabel="Xuất Tổ CM (.xlsx)"
            wordLabel="Xuất Tổ CM (.docx)"
          />
          <button
            type="button"
            onClick={openCreateDept}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm tổ chuyên môn</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tổng số Tổ chuyên môn</span>
            <Building2 className="w-4 h-4 text-blue-700" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1.5">
            {departments.length}
          </div>
        </div>
        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tổng số Giáo viên</span>
            <Users className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1.5">
            {teachers.length}
          </div>
        </div>
        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Giáo viên chưa phân tổ</span>
            <UserPlus className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1.5">
            {unassignedTeachers.length}
          </div>
        </div>
      </div>

      {/* Departments Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Bảng danh sách Tổ chuyên môn
          </h2>
          <span className="text-xs text-slate-500">
            Chọn &ldquo;Quản lý GV&rdquo; ở từng dòng để thêm mới hoặc điều chuyển giáo viên vào tổ
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">Mã tổ</th>
                <th className="py-2.5 px-4">Tên tổ &amp; Tổ trưởng</th>
                <th className="py-2.5 px-4">Mô tả &amp; Môn phụ trách</th>
                <th className="py-2.5 px-4">Thành viên</th>
                <th className="py-2.5 px-4 text-right">Số lượng</th>
                <th className="py-2.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {departments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Chưa có tổ chuyên môn nào. Nhấn &ldquo;Thêm tổ chuyên môn&rdquo; để khởi tạo.
                  </td>
                </tr>
              ) : (
                departments.map((dept) => {
                  const members = teachers.filter((t) => t.department === dept.name);
                  return (
                    <tr key={dept.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap align-top">
                        {dept.code}
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{dept.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Tổ trưởng: {dept.headTeacherName || 'Chưa phân công'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-xs">
                        {dept.subjectFocus && (
                          <div className="text-xs font-medium text-slate-800">
                            {dept.subjectFocus}
                          </div>
                        )}
                        <div className="text-xs text-slate-500 mt-0.5">
                          {dept.description || '—'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-sm">
                        {members.length === 0 ? (
                          <span className="text-xs text-slate-400">Chưa có giáo viên</span>
                        ) : (
                          <div className="space-y-1">
                            {members.map((m) => (
                              <div key={m.id} className="text-xs text-slate-700 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onSelectTeacher(m.id)}
                                  className="font-medium text-slate-900 hover:text-blue-700 cursor-pointer"
                                >
                                  {m.fullName}
                                </button>
                                <span className="text-slate-400">·</span>
                                <span className="font-mono text-[11px] text-slate-500">{m.code}</span>
                                <span className="text-slate-400">·</span>
                                <span className="text-slate-500">{m.primarySubject}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 align-top whitespace-nowrap">
                        {members.length} GV
                      </td>
                      <td className="py-3.5 px-4 text-right align-top whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openManageMembers(dept)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-medium rounded transition-colors cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Quản lý GV</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditDept(dept)}
                            className="inline-flex items-center gap-1 px-2 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded transition-colors cursor-pointer"
                            title="Sửa tổ chuyên môn"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestDeleteDept(dept)}
                            className="p-1.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                            title="Xóa tổ chuyên môn"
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

      {/* Unassigned Teachers Section if any */}
      {unassignedTeachers.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">
            Giáo viên chưa thuộc tổ chuyên môn nào ({unassignedTeachers.length})
          </h3>
          <div className="divide-y divide-slate-100">
            {unassignedTeachers.map((t) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <div>
                  <span className="font-mono text-xs text-slate-500 mr-2">{t.code}</span>
                  <span className="font-medium text-slate-900">{t.fullName}</span>
                  <span className="text-xs text-slate-500 ml-2">· Môn {t.primarySubject}</span>
                </div>
                <select
                  defaultValue=""
                  onChange={async (e) => {
                    const deptName = e.target.value;
                    if (!deptName) return;
                    try {
                      await saveTeacher({ ...t, department: deptName });
                      await onRefresh();
                      await notify({
                        variant: 'success',
                        title: 'Đã phân công tổ chuyên môn',
                        message: `Giáo viên ${t.fullName} đã được phân công vào ${deptName}.`,
                      });
                    } catch (err) {
                      await notify({
                        variant: 'error',
                        title: 'Không thể phân công giáo viên',
                        message: formatActionError(err),
                      });
                    }
                  }}
                  className="border border-slate-200 rounded px-2.5 py-1 text-xs bg-white"
                >
                  <option value="">-- Phân công vào tổ --</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add / Edit Department Modal */}
      {deptModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {editingDept ? `Cập nhật ${editingDept.name}` : 'Thêm Tổ chuyên môn mới'}
              </h3>
              <button
                type="button"
                onClick={() => setDeptModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDept} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mã tổ</label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.CODE_MAX}
                    value={deptForm.code}
                    onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                    placeholder="Vd: TO_TOAN_TIN"
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tổ trưởng chuyên môn
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                    value={deptForm.headTeacherName}
                    onChange={(e) =>
                      setDeptForm({ ...deptForm, headTeacherName: e.target.value })
                    }
                    placeholder="Họ tên tổ trưởng"
                    className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tên tổ chuyên môn
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  placeholder="Vd: Tổ Khoa học Tự nhiên"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Các môn phụ trách
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={deptForm.subjectFocus}
                  onChange={(e) => setDeptForm({ ...deptForm, subjectFocus: e.target.value })}
                  placeholder="Vd: Toán học, Tin học"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mô tả chức năng / nhiệm vụ
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  placeholder="Mô tả ngắn về phạm vi chuyên môn của tổ..."
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeptModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={deptSaving}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md disabled:opacity-50 cursor-pointer"
                >
                  {deptSaving ? 'Đang lưu...' : editingDept ? 'Lưu thay đổi' : 'Tạo tổ chuyên môn'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Teachers Inside Department Modal */}
      {managingDept && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Quản lý giáo viên trong {managingDept.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Mã tổ: {managingDept.code} · Tổ trưởng: {managingDept.headTeacherName || '—'} ·
                  Hiện có {managingMembers.length} thành viên
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingDeptId(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Current Members Table */}
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2 px-3">Mã GV</th>
                    <th className="py-2 px-3">Họ và tên</th>
                    <th className="py-2 px-3">Môn chính</th>
                    <th className="py-2 px-3">Lớp CN</th>
                    <th className="py-2 px-3 text-right">Định mức</th>
                    <th className="py-2 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {managingMembers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                        Chưa có giáo viên nào trong tổ này. Hãy thêm mới hoặc chuyển giáo viên vào bên dưới.
                      </td>
                    </tr>
                  ) : (
                    managingMembers.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-600">{m.code}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{m.fullName}</td>
                        <td className="py-2.5 px-3 text-xs text-slate-700">{m.primarySubject}</td>
                        <td className="py-2.5 px-3 text-xs text-slate-600">
                          {m.homeroomClass || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                          {m.targetPeriodsPerWeek} tiết
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => startEditMember(m)}
                              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              disabled={teacherSaving}
                              onClick={() => handleRemoveFromDept(m)}
                              className="inline-flex items-center gap-0.5 text-xs text-amber-700 hover:underline cursor-pointer"
                              title="Gỡ khỏi tổ này"
                            >
                              <UserMinus className="w-3 h-3" />
                              <span>Gỡ khỏi tổ</span>
                            </button>
                            <button
                              type="button"
                              disabled={teacherSaving}
                              onClick={() => handleDeleteTeacherCompletely(m)}
                              className="text-slate-400 hover:text-red-600 cursor-pointer"
                              title="Xóa giáo viên"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Assign existing teacher from another department */}
            {otherTeachers.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs font-medium text-slate-700">
                  Điều chuyển giáo viên đã có vào {managingDept.name}:
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={existingTeacherToAdd}
                    onChange={(e) => setExistingTeacherToAdd(e.target.value)}
                    className="border border-slate-200 rounded px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="">-- Chọn giáo viên hiện có --</option>
                    {otherTeachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} · {t.fullName} ({t.department})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!existingTeacherToAdd || teacherSaving}
                    onClick={handleAssignExistingTeacher}
                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    Chuyển vào tổ
                  </button>
                </div>
              </div>
            )}

            {/* Add New / Edit Teacher directly into this department */}
            <form
              onSubmit={handleSaveTeacherInDept}
              className="border border-slate-200 rounded-md p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-900">
                  {editingTeacher
                    ? `Chỉnh sửa giáo viên: ${editingTeacher.fullName}`
                    : `Thêm mới giáo viên trực tiếp vào ${managingDept.name}`}
                </h4>
                {editingTeacher && (
                  <button
                    type="button"
                    onClick={resetTeacherForm}
                    className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Hủy sửa (chuyển sang thêm mới)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Mã GV
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.CODE_MAX}
                    value={teacherForm.code}
                    onChange={(e) => setTeacherForm({ ...teacherForm, code: e.target.value })}
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Họ và tên giáo viên
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                    value={teacherForm.fullName}
                    onChange={(e) => setTeacherForm({ ...teacherForm, fullName: e.target.value })}
                    placeholder="Nhập họ và tên đầy đủ"
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Môn giảng dạy
                  </label>
                  <select
                    value={teacherForm.primarySubject}
                    onChange={(e) =>
                      setTeacherForm({ ...teacherForm, primarySubject: e.target.value })
                    }
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs bg-white"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Tiết/tuần
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    required
                    value={teacherForm.targetPeriodsPerWeek}
                    onChange={(e) =>
                      setTeacherForm({
                        ...teacherForm,
                        targetPeriodsPerWeek: Number(e.target.value),
                      })
                    }
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-medium text-slate-600">Lớp chủ nhiệm:</label>
                  <select
                    value={teacherForm.homeroomClass}
                    onChange={(e) =>
                      setTeacherForm({ ...teacherForm, homeroomClass: e.target.value })
                    }
                    className="border border-slate-200 rounded px-2.5 py-1 text-xs bg-white"
                  >
                    <option value="">Không chủ nhiệm</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        Lớp {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={teacherSaving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md disabled:opacity-50 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    {teacherSaving
                      ? 'Đang lưu...'
                      : editingTeacher
                      ? 'Lưu cập nhật GV'
                      : `Thêm mới vào ${managingDept.name}`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
