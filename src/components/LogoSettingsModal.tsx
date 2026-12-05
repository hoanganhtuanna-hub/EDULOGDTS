import React, { useEffect, useRef, useState } from 'react';
import { Download, ImagePlus, RotateCcw, Upload, X } from 'lucide-react';
import { saveAs } from 'file-saver';
import { EducationDataset, updateSchoolMeta } from '../lib/firestoreService';
import {
  GeneratedIconPack,
  applyDynamicBrandingIcons,
  generateIconVariantsFromLogo,
  processUploadedLogoFile,
} from '../lib/logoIconManager';
import { formatActionError, useDialog } from './DialogProvider';

interface LogoSettingsModalProps {
  dataset: EducationDataset;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}

export function LogoSettingsModal({ dataset, onClose, onRefresh }: LogoSettingsModalProps) {
  const { schoolMeta } = dataset;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { notify, confirm } = useDialog();
  const [previewLogo, setPreviewLogo] = useState<string>(schoolMeta.logoDataUrl ?? '');
  const [padWithWhiteBg, setPadWithWhiteBg] = useState<boolean>(true);
  const [iconPack, setIconPack] = useState<GeneratedIconPack | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!previewLogo) {
      setIconPack(null);
      return;
    }
    generateIconVariantsFromLogo(previewLogo)
      .then((pack) => {
        if (active) setIconPack(pack);
      })
      .catch(() => {
        if (active) setIconPack(null);
      });
    return () => {
      active = false;
    };
  }, [previewLogo]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      await notify({
        variant: 'error',
        title: 'Định dạng tệp không hợp lệ',
        message: 'Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, SVG, WebP).',
      });
      return;
    }
    try {
      setLastFile(file);
      const processed = await processUploadedLogoFile(file, padWithWhiteBg);
      setPreviewLogo(processed);
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể xử lý tệp hình ảnh',
        message: formatActionError(err, 'Không thể xử lý tệp hình ảnh.'),
      });
    }
  };

  const handleTogglePadding = async (checked: boolean) => {
    setPadWithWhiteBg(checked);
    if (lastFile) {
      try {
        const processed = await processUploadedLogoFile(lastFile, checked);
        setPreviewLogo(processed);
      } catch (err) {
        await notify({
          variant: 'error',
          title: 'Không thể xử lý lại ảnh logo',
          message: formatActionError(err),
        });
      }
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await updateSchoolMeta({ logoDataUrl: previewLogo });
      await applyDynamicBrandingIcons(previewLogo, schoolMeta.schoolName);
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã lưu Logo & Icon Màn hình chính',
        message:
          'Logo mới đã được lưu lên Cloud Firestore và áp dụng đồng bộ cho Webapp, biểu tượng iOS (Safari) và Android (Chrome).',
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể lưu logo',
        message: formatActionError(err, 'Lỗi khi lưu logo.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    const ok = await confirm({
      title: 'Khôi phục logo mặc định?',
      message:
        'Logo tùy chỉnh hiện tại sẽ được gỡ bỏ và hệ thống sẽ sử dụng lại bộ biểu tượng mặc định của DUYTANSCHOOL - THCS.',
      confirmText: 'Khôi phục mặc định',
      destructive: true,
    });
    if (!ok) return;

    try {
      setSaving(true);
      setLastFile(null);
      setPreviewLogo('');
      await updateSchoolMeta({ logoDataUrl: '' });
      await applyDynamicBrandingIcons('', schoolMeta.schoolName);
      await onRefresh();
      await notify({
        variant: 'success',
        title: 'Đã khôi phục logo mặc định',
        message: 'Logo webapp và icon màn hình chính đã trở về mặc định.',
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể khôi phục logo mặc định',
        message: formatActionError(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadIcon = async (dataUrl: string, filename: string) => {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      saveAs(blob, filename);
      await notify({
        variant: 'success',
        title: 'Đã tải xuống tệp icon',
        message: `Tệp biểu tượng "${filename}" đã được lưu về máy.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể tải xuống icon',
        message: formatActionError(err),
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <ImagePlus className="w-4 h-4 text-blue-700" />
            <h3 className="text-base font-semibold text-slate-900">
              Cài đặt Logo Webapp &amp; Icon Màn hình chính (iOS / Android)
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

        {/* Upload Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileChange(e.dataTransfer.files?.[0]);
          }}
          className="border border-dashed border-slate-300 hover:border-blue-500 rounded-lg p-5 bg-slate-50/70 flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors"
        >
          <div className="space-y-1 text-center sm:text-left">
            <div className="text-sm font-semibold text-slate-900">
              Tải lên hình ảnh Logo của trường
            </div>
            <p className="text-xs text-slate-500">
              Hỗ trợ PNG, JPG, SVG, WebP. Hệ thống tự động tối ưu kích thước chuẩn 180×180 (iOS) và
              192×192 / 512×512 Maskable (Android).
            </p>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={padWithWhiteBg}
                onChange={(e) => handleTogglePadding(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Thêm nền trắng &amp; khoảng lề an toàn (chống đen viền trên iPhone / cắt góc Android)</span>
            </label>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Chọn file ảnh</span>
          </button>
        </div>

        {/* 3-Surface Live Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Webapp Sidebar Header Preview */}
          <div className="border border-slate-200 rounded-lg p-4 bg-white space-y-3">
            <div className="text-xs font-semibold text-slate-700">1. Hiển thị trên Webapp</div>
            <div className="border border-slate-200 rounded p-3 bg-slate-50 flex items-center gap-2.5">
              <img
                src={previewLogo || '/icon.svg'}
                alt="Logo Webapp"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded border border-slate-200 bg-white object-contain shrink-0"
              />
              <span className="text-xs font-bold text-slate-900 truncate">
                {schoolMeta.schoolName}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              Hiển thị ở thanh điều hướng và tab trình duyệt.
            </div>
          </div>

          {/* iOS Safari Home Screen Preview */}
          <div className="border border-slate-200 rounded-lg p-4 bg-white space-y-3">
            <div className="text-xs font-semibold text-slate-700">2. Màn hình chính iOS</div>
            <div className="flex flex-col items-center justify-center py-2 bg-slate-100 rounded border border-slate-200">
              <img
                src={iconPack?.ios180 || previewLogo || '/apple-touch-icon.png'}
                alt="iOS Home Icon"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-[13px] shadow-xs border border-slate-200 bg-white object-cover"
              />
              <span className="text-[11px] font-medium text-slate-800 mt-1.5">DUYTANSCHOOL</span>
            </div>
            <div className="text-[11px] text-slate-500">
              Chuẩn PNG 180×180 (`apple-touch-icon`).
            </div>
          </div>

          {/* Android Home Screen Preview */}
          <div className="border border-slate-200 rounded-lg p-4 bg-white space-y-3">
            <div className="text-xs font-semibold text-slate-700">3. Màn hình chính Android</div>
            <div className="flex flex-col items-center justify-center py-2 bg-slate-100 rounded border border-slate-200">
              <img
                src={iconPack?.androidMaskable512 || previewLogo || '/pwa-maskable-512x512.png'}
                alt="Android Maskable Icon"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full shadow-xs border border-slate-200 bg-white object-cover"
              />
              <span className="text-[11px] font-medium text-slate-800 mt-1.5">DUYTANSCHOOL</span>
            </div>
            <div className="text-[11px] text-slate-500">
              Chuẩn 192×192 &amp; 512×512 Maskable.
            </div>
          </div>
        </div>

        {/* Optional Static PNG Downloads */}
        {iconPack && (
          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-600">Tải file icon PNG đã tự động tạo:</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadIcon(iconPack.ios180, 'apple-touch-icon.png')}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 rounded text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>iOS 180px</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadIcon(iconPack.android192, 'pwa-192x192.png')}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 rounded text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>Android 192px</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleDownloadIcon(iconPack.androidMaskable512, 'pwa-maskable-512x512.png')
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 rounded text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>Maskable 512px</span>
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            disabled={saving}
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục mặc định</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Đang lưu...' : 'Lưu logo cho Webapp & Điện thoại'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
