import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  logoDataUrl: string;
  schoolName: string;
}

export function PWAInstallButton({ logoDataUrl, schoolName }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const previewSrc = logoDataUrl || '/apple-touch-icon.png';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 transition-colors whitespace-nowrap cursor-pointer"
      >
        <Download className="w-4 h-4 text-blue-700 shrink-0" />
        <span>Cài ra màn hình chính</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
      >
        <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
        <span>Thêm vào MH chính</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Thêm ứng dụng vào Màn hình chính
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Home Screen Icon Preview */}
            <div className="bg-slate-50 border border-slate-200 rounded-md p-4 flex items-center gap-4">
              <img
                src={previewSrc}
                alt={schoolName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-xl border border-slate-200 bg-white object-contain shrink-0"
              />
              <div>
                <div className="text-sm font-semibold text-slate-900">DUYTANSCHOOL</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Logo &amp; tên hiển thị trên màn hình chính iPhone / Android
                </div>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
              <div className={`p-3 rounded border ${isIOS ? 'border-blue-300 bg-blue-50/40' : 'border-slate-200'}`}>
                <div className="font-semibold text-slate-900 flex items-center gap-1.5 mb-1">
                  <Share className="w-3.5 h-3.5 text-blue-700" />
                  <span>Trên iPhone / iPad (Safari)</span>
                </div>
                <p>
                  1. Nhấn nút <strong>Chia sẻ (Share)</strong> ở thanh dưới trình duyệt Safari.
                  <br />
                  2. Cuộn xuống và chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.
                </p>
              </div>

              <div className={`p-3 rounded border ${!isIOS ? 'border-blue-300 bg-blue-50/40' : 'border-slate-200'}`}>
                <div className="font-semibold text-slate-900 flex items-center gap-1.5 mb-1">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Trên điện thoại Android (Chrome)</span>
                </div>
                <p>
                  1. Nhấn biểu tượng <strong>⋮ (Menu)</strong> ở góc trên bên phải Chrome.
                  <br />
                  2. Chọn <strong>Cài đặt ứng dụng</strong> hoặc <strong>Thêm vào Màn hình chính</strong>.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
