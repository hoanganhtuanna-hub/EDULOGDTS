import { useState } from 'react';
import { Database, Download, RefreshCw, Terminal, X } from 'lucide-react';
import { saveAs } from 'file-saver';
import { firebaseConfig } from '../lib/firebase';
import { EducationDataset, seedDatabase, updateSchoolMeta } from '../lib/firestoreService';
import { formatActionError, useDialog } from './DialogProvider';

interface DatabaseModalProps {
  dataset: EducationDataset;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}

export function DatabaseModal({ dataset, onClose, onRefresh }: DatabaseModalProps) {
  const { notify, confirm } = useDialog();
  const [busy, setBusy] = useState(false);
  const [schoolName, setSchoolName] = useState(dataset.schoolMeta.schoolName);
  const [academicYear, setAcademicYear] = useState(dataset.schoolMeta.academicYear);
  const [currentWeek, setCurrentWeek] = useState(dataset.schoolMeta.currentWeek);

  const collectionStats = [
    { name: 'departments (Tổ chuyên môn)', count: dataset.departments.length },
    { name: 'teachers (Giáo viên)', count: dataset.teachers.length },
    { name: 'classes (Lớp học)', count: dataset.classes.length },
    { name: 'subjects (Môn học)', count: dataset.subjects.length },
    { name: 'students (Học sinh)', count: dataset.students.length },
    { name: 'timetableSlots (Thời khóa biểu)', count: dataset.timetableSlots.length },
    { name: 'teachingPlans (Kế hoạch bài dạy)', count: dataset.teachingPlans.length },
    { name: 'logbookEntries (Sổ đầu bài)', count: dataset.logbookEntries.length },
    { name: 'attendanceRecords (Chuyên cần)', count: dataset.attendanceRecords.length },
    { name: 'periodicGrades (Điểm định kỳ)', count: dataset.periodicGrades.length },
  ];

  const handleSaveMeta = async () => {
    try {
      setBusy(true);
      await updateSchoolMeta({ schoolName, academicYear, currentWeek });
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã lưu cấu hình trường',
        message: `Đã cập nhật tên trường "${schoolName}", năm học ${academicYear} và Tuần ${currentWeek}.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể lưu cấu hình trường',
        message: formatActionError(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetSeed = async () => {
    const ok = await confirm({
      title: 'Khởi tạo lại toàn bộ CSDL Firestore?',
      message:
        'Thao tác này sẽ đặt lại toàn bộ dữ liệu trên Cloud Firestore về bộ dữ liệu chuẩn ban đầu. Các thay đổi hiện tại chưa sao lưu sẽ bị ghi đè.',
      confirmText: 'Xác nhận đặt lại CSDL',
      destructive: true,
    });
    if (!ok) return;

    try {
      setBusy(true);
      const res = await seedDatabase(true);
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã khởi tạo lại CSDL Cloud Firestore',
        message: `Đã nạp lại thành công toàn bộ ${res.inserted} bản ghi dữ liệu chuẩn lên Cloud Firestore.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể đặt lại CSDL',
        message: formatActionError(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = async () => {
    try {
      const filename = `edulog-firestore-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const blob = new Blob([JSON.stringify(dataset, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      saveAs(blob, filename);
      await notify({
        variant: 'success',
        title: 'Đã xuất bản sao lưu JSON',
        message: `Tệp sao lưu toàn bộ dữ liệu Firestore (${filename}) đã được tải xuống.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể sao lưu JSON',
        message: formatActionError(err),
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-700" />
            <h3 className="text-base font-semibold text-slate-900">
              Quản lý CSDL Cloud Firestore &amp; Script CLI
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* School Meta Config */}
        <div className="border border-slate-200 rounded-md p-4 space-y-3">
          <h4 className="text-xs font-semibold text-slate-800">Cấu hình kỳ học &amp; tuần theo dõi</h4>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Tên trường</label>
              <input
                type="text"
                maxLength={150}
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Năm học</label>
              <input
                type="text"
                maxLength={20}
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Tuần hiện tại</label>
              <input
                type="number"
                min={1}
                max={35}
                value={currentWeek}
                onChange={(e) => setCurrentWeek(Number(e.target.value))}
                className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveMeta}
              className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded cursor-pointer disabled:opacity-50"
            >
              Lưu cấu hình trường
            </button>
          </div>
        </div>

        {/* Firestore Collection Counts */}
        <div className="border border-slate-200 rounded-md p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold text-slate-800">
              Cấu trúc Collections trên Cloud Firestore
            </h4>
            <span className="text-[11px] font-mono text-slate-500">
              Project: {firebaseConfig.projectId}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {collectionStats.map((col) => (
              <div
                key={col.name}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded flex items-center justify-between text-xs"
              >
                <span className="text-slate-700 truncate mr-2">{col.name}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {col.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* CLI Management Scripts Guide */}
        <div className="border border-slate-200 rounded-md p-4 bg-slate-50 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Terminal className="w-3.5 h-3.5 text-slate-600" />
            <span>Quản lý CSDL bằng Script (scripts/manage-db.ts)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
            <div className="bg-white border border-slate-200 rounded px-2.5 py-1.5 text-slate-700">
              npm run db:status <span className="text-slate-400"># Kiểm tra số bản ghi</span>
            </div>
            <div className="bg-white border border-slate-200 rounded px-2.5 py-1.5 text-slate-700">
              npm run db:seed <span className="text-slate-400"># Nạp dữ liệu mẫu</span>
            </div>
            <div className="bg-white border border-slate-200 rounded px-2.5 py-1.5 text-slate-700">
              npm run db:reset <span className="text-slate-400"># Reset toàn bộ CSDL</span>
            </div>
            <div className="bg-white border border-slate-200 rounded px-2.5 py-1.5 text-slate-700">
              npm run db:export <span className="text-slate-400"># Sao lưu JSON</span>
            </div>
          </div>
        </div>

        {/* Direct Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            disabled={busy}
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải bản sao lưu JSON</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleResetSeed}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>Khởi tạo / Đặt lại dữ liệu chuẩn trên Firestore</span>
          </button>
        </div>
      </div>
    </div>
  );
}
