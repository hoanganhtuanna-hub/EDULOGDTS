import { useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { ExportFormat } from '../lib/exportService';
import { formatActionError, useDialog } from './DialogProvider';

interface ExportButtonsProps {
  onExport: (format: ExportFormat) => Promise<void> | void;
  excelLabel?: string;
  wordLabel?: string;
  compact?: boolean;
}

export function ExportButtons({
  onExport,
  excelLabel = 'Xuất Excel (.xlsx)',
  wordLabel = 'Xuất Word (.docx)',
  compact = false,
}: ExportButtonsProps) {
  const { notify } = useDialog();
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  const handle = async (format: ExportFormat) => {
    try {
      setBusy(format);
      await onExport(format);
      await notify({
        variant: 'success',
        title: format === 'xlsx' ? 'Đã xuất báo cáo Excel (.xlsx)' : 'Đã xuất báo cáo Word (.docx)',
        message:
          format === 'xlsx'
            ? 'Tệp bảng tính Excel (.xlsx) đã được tạo và tải xuống thiết bị của bạn.'
            : 'Tệp văn bản Word (.docx) đã được tạo và tải xuống thiết bị của bạn.',
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể xuất tệp báo cáo',
        message: formatActionError(err),
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => handle('xlsx')}
        className={`inline-flex items-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
        }`}
      >
        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
        <span>{busy === 'xlsx' ? 'Đang xuất...' : excelLabel}</span>
      </button>
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => handle('docx')}
        className={`inline-flex items-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
        }`}
      >
        <FileText className="w-3.5 h-3.5 text-blue-700 shrink-0" />
        <span>{busy === 'docx' ? 'Đang xuất...' : wordLabel}</span>
      </button>
    </div>
  );
}
