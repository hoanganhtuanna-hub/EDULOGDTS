import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type DialogVariant = 'success' | 'info' | 'warning' | 'error';

export interface NotifyOptions {
  title: string;
  message: string;
  detail?: string;
  variant?: DialogVariant;
  confirmText?: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  detail?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

interface ActiveDialogState {
  kind: 'notify' | 'confirm';
  title: string;
  message: string;
  detail?: string;
  variant: DialogVariant;
  confirmText: string;
  cancelText: string;
  destructive: boolean;
  resolve: (confirmed: boolean) => void;
}

interface DialogContextValue {
  notify: (options: NotifyOptions) => Promise<void>;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export function formatActionError(err: unknown, fallback = 'Đã xảy ra lỗi khi xử lý thao tác.'): string {
  if (!(err instanceof Error)) return String(err || fallback);
  try {
    const parsed = JSON.parse(err.message) as { error?: string; path?: string };
    if (parsed && typeof parsed.error === 'string') {
      return parsed.path ? `${parsed.error} (${parsed.path})` : parsed.error;
    }
  } catch {
    // Plain error message
  }
  return err.message || fallback;
}

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<ActiveDialogState[]>([]);
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);
  const current = queue[0] ?? null;

  const notify = useCallback((options: NotifyOptions): Promise<void> => {
    return new Promise((resolve) => {
      setQueue((prev) => [
        ...prev,
        {
          kind: 'notify',
          title: options.title,
          message: options.message,
          detail: options.detail,
          variant: options.variant ?? 'success',
          confirmText: options.confirmText ?? 'Đóng',
          cancelText: 'Hủy',
          destructive: false,
          resolve: () => resolve(),
        },
      ]);
    });
  }, []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setQueue((prev) => [
        ...prev,
        {
          kind: 'confirm',
          title: options.title,
          message: options.message,
          detail: options.detail,
          variant: options.destructive ? 'warning' : 'info',
          confirmText: options.confirmText ?? (options.destructive ? 'Xác nhận xóa' : 'Xác nhận'),
          cancelText: options.cancelText ?? 'Hủy',
          destructive: Boolean(options.destructive),
          resolve,
        },
      ]);
    });
  }, []);

  const closeCurrent = useCallback((result: boolean) => {
    setQueue((prev) => {
      const [head, ...rest] = prev;
      if (head) {
        head.resolve(result);
      }
      return rest;
    });
  }, []);

  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => {
      confirmButtonRef.current?.focus();
    }, 20);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCurrent(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [current, closeCurrent]);

  const variantMeta = current
    ? {
        success: {
          icon: CheckCircle2,
          iconColor: 'text-emerald-700',
          iconBg: 'bg-emerald-50 border-emerald-200',
          label: 'Hoàn tất',
          btnClass: 'bg-blue-700 hover:bg-blue-800 text-white',
        },
        info: {
          icon: Info,
          iconColor: 'text-blue-700',
          iconBg: 'bg-blue-50 border-blue-200',
          label: 'Thông báo',
          btnClass: 'bg-blue-700 hover:bg-blue-800 text-white',
        },
        warning: {
          icon: AlertTriangle,
          iconColor: 'text-amber-700',
          iconBg: 'bg-amber-50 border-amber-200',
          label: 'Xác nhận thao tác',
          btnClass: current.destructive
            ? 'bg-red-600 hover:bg-red-700 text-white'
            : 'bg-amber-600 hover:bg-amber-700 text-white',
        },
        error: {
          icon: AlertCircle,
          iconColor: 'text-red-700',
          iconBg: 'bg-red-50 border-red-200',
          label: 'Lỗi thực hiện',
          btnClass: 'bg-slate-900 hover:bg-slate-800 text-white',
        },
      }[current.variant]
    : null;

  return (
    <DialogContext.Provider value={{ notify, confirm }}>
      {children}

      {current && variantMeta && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-dialog-title"
          onClick={() => closeCurrent(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 space-y-4 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 ${variantMeta.iconBg}`}
                >
                  <variantMeta.icon className={`w-5 h-5 ${variantMeta.iconColor}`} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-500">{variantMeta.label}</div>
                  <h3
                    id="app-dialog-title"
                    className="text-base font-semibold text-slate-900 mt-0.5 leading-snug"
                  >
                    {current.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => closeCurrent(false)}
                aria-label="Đóng thông báo"
                className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{current.message}</p>

            {current.detail && (
              <div className="bg-slate-50 border border-slate-200 rounded px-3 py-2 text-xs text-slate-700 break-words">
                {current.detail}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              {current.kind === 'confirm' && (
                <button
                  type="button"
                  onClick={() => closeCurrent(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  {current.cancelText}
                </button>
              )}
              <button
                ref={confirmButtonRef}
                type="button"
                onClick={() => closeCurrent(true)}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${variantMeta.btnClass}`}
              >
                {current.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
}
