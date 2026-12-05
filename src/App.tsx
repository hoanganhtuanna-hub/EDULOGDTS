import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Database,
  GraduationCap,
  ImagePlus,
  Menu,
  Plus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AttendanceAndGradesView } from './components/AttendanceAndGradesView';
import { DatabaseModal } from './components/DatabaseModal';
import { DepartmentView } from './components/DepartmentView';
import { DialogProvider, formatActionError, useDialog } from './components/DialogProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogbookView } from './components/LogbookView';
import { LogoSettingsModal } from './components/LogoSettingsModal';
import { OverviewView } from './components/OverviewView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TeacherDossierView } from './components/TeacherDossierView';
import { TeachingPlanView } from './components/TeachingPlanView';
import { TimetableView } from './components/TimetableView';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { testConnection } from './lib/firebase';
import {
  EducationDataset,
  loadAllEducationData,
  seedDatabase,
  updateSchoolMeta,
} from './lib/firestoreService';
import { applyDynamicBrandingIcons, getCachedLogoDataUrl } from './lib/logoIconManager';
import { Semester, TimetableSlot } from './types/education';

type NavTab = 'overview' | 'timetable' | 'plans' | 'logbook' | 'outcomes' | 'departments' | 'teachers';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof BarChart3 }> = [
  { id: 'overview', label: 'Tổng quan tiến độ', icon: BarChart3 },
  { id: 'timetable', label: 'Thời khóa biểu', icon: CalendarDays },
  { id: 'plans', label: 'Kế hoạch bài dạy', icon: BookOpen },
  { id: 'logbook', label: 'Sổ đầu bài online', icon: ClipboardCheck },
  { id: 'outcomes', label: 'Chuyên cần & Điểm', icon: GraduationCap },
  { id: 'departments', label: 'Tổ chuyên môn', icon: Building2 },
  { id: 'teachers', label: 'Hồ sơ giáo viên', icon: Users },
];

function WorkspaceApp() {
  const { notify } = useDialog();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [dataset, setDataset] = useState<EducationDataset | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dbModalOpen, setDbModalOpen] = useState(false);
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [cachedLogo] = useState<string>(() => getCachedLogoDataUrl());
  const isOnline = useOnlineStatus();
  const [prefilledSlot, setPrefilledSlot] = useState<TimetableSlot | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  const refreshData = useCallback(async () => {
    try {
      const data = await loadAllEducationData();
      setDataset(data);
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await testConnection();
        let data = await loadAllEducationData();
        // Auto-seed once if database is completely empty on first launch
        if (!data.schoolMeta.seeded && data.teachers.length === 0) {
          await seedDatabase(false);
          data = await loadAllEducationData();
        }
        if (active) {
          setDataset(data);
          setSelectedTeacherId(data.teachers[0]?.id ?? '');
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleChangeSemester = async (semester: Semester) => {
    if (dataset?.schoolMeta.currentSemester === semester) return;
    try {
      await updateSchoolMeta({ currentSemester: semester });
      await refreshData();
      await notify({
        variant: 'info',
        title: 'Đã chuyển học kỳ làm việc',
        message: `Hệ thống đã chuyển sang dữ liệu ${semester === 'HK1' ? 'Học kỳ I' : 'Học kỳ II'}.`,
      });
    } catch (err) {
      await notify({
        variant: 'error',
        title: 'Không thể chuyển học kỳ',
        message: formatActionError(err),
      });
    }
  };

  const handleOpenLogbookFromSlot = (slot: TimetableSlot) => {
    setPrefilledSlot(slot);
    setActiveTab('logbook');
  };

  const handleSelectTeacherFromOverview = (teacherId: string) => {
    setSelectedTeacherId(teacherId);
    setActiveTab('teachers');
  };

  const activeLogoUrl = dataset ? dataset.schoolMeta.logoDataUrl : cachedLogo;
  const schoolName = dataset?.schoolMeta.schoolName || 'DUYTANSCHOOL - THCS';

  useEffect(() => {
    void applyDynamicBrandingIcons(activeLogoUrl, schoolName);
  }, [activeLogoUrl, schoolName]);

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Tổng quan';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="px-4 py-3.5 border-b border-slate-200">
          <button
            type="button"
            onClick={() => dataset && setLogoModalOpen(true)}
            title="Cài đặt logo webapp & icon màn hình chính"
            className="w-full flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <img
              src={activeLogoUrl || '/icon.svg'}
              alt={schoolName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded border border-slate-200 bg-white object-contain shrink-0"
            />
            <span className="text-sm font-bold tracking-tight text-slate-900 group-hover:text-blue-700 transition-colors truncate">
              {schoolName}
            </span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-1">
          <PWAInstallButton logoDataUrl={activeLogoUrl} schoolName={schoolName} />
          <button
            type="button"
            onClick={() => dataset && setLogoModalOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ImagePlus className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Logo &amp; Icon App</span>
          </button>
          <button
            type="button"
            onClick={() => setDbModalOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Database className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Quản lý CSDL &amp; Script</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 bg-white border-r border-slate-200 h-full flex flex-col z-10">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={activeLogoUrl || '/icon.svg'}
                  alt={schoolName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded border border-slate-200 bg-white object-contain shrink-0"
                />
                <span className="text-sm font-bold text-slate-900 truncate">
                  {schoolName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium whitespace-nowrap cursor-pointer ${
                      isActive ? 'bg-blue-50 text-blue-800' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200 space-y-1">
              <PWAInstallButton logoDataUrl={activeLogoUrl} schoolName={schoolName} />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (dataset) setLogoModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-slate-400" />
                <span>Logo &amp; Icon App</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDbModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <Database className="w-4 h-4 text-slate-400" />
                <span>Quản lý CSDL &amp; Script</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb / Context — Semester Selector — 1 Primary Action */}
        <header className="bg-white border-b border-slate-200 px-4 lg:px-8 h-14 flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-slate-900 whitespace-nowrap truncate">
              <span className="text-slate-400 hidden sm:inline">
                {dataset?.schoolMeta.schoolName || 'DUYTANSCHOOL - THCS'} /{' '}
              </span>
              <span>{activeNavLabel}</span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <div className="inline-flex p-0.5 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => handleChangeSemester('HK1')}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                  dataset?.schoolMeta.currentSemester === 'HK1'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Học kỳ I
              </button>
              <button
                type="button"
                onClick={() => handleChangeSemester('HK2')}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                  dataset?.schoolMeta.currentSemester === 'HK2'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Học kỳ II
              </button>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              Tuần {dataset?.schoolMeta.currentWeek ?? 10}
            </span>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('logbook')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ghi sổ đầu bài</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1360px] w-full mx-auto">
          {!isOnline && (
            <div className="mb-4 px-4 py-2.5 rounded-md border border-amber-200 bg-amber-50 text-amber-800 text-xs flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>Bạn đang ngoại tuyến. Một số thao tác đồng bộ dữ liệu sẽ tự cập nhật khi có kết nối mạng trở lại.</span>
            </div>
          )}
          {loading || !dataset ? (
            <div className="space-y-4">
              <div className="h-8 w-64 bg-slate-200 rounded animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((k) => (
                  <div key={k} className="h-24 bg-white border border-slate-200 rounded-lg animate-pulse" />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  dataset={dataset}
                  onNavigate={(tab) => setActiveTab(tab as NavTab)}
                  onSelectTeacher={handleSelectTeacherFromOverview}
                />
              )}
              {activeTab === 'timetable' && (
                <TimetableView
                  dataset={dataset}
                  onRefresh={refreshData}
                  onOpenLogbookFromSlot={handleOpenLogbookFromSlot}
                />
              )}
              {activeTab === 'plans' && (
                <TeachingPlanView dataset={dataset} onRefresh={refreshData} />
              )}
              {activeTab === 'logbook' && (
                <LogbookView
                  dataset={dataset}
                  onRefresh={refreshData}
                  prefilledSlot={prefilledSlot}
                  onClearPrefill={() => setPrefilledSlot(null)}
                />
              )}
              {activeTab === 'outcomes' && (
                <AttendanceAndGradesView dataset={dataset} onRefresh={refreshData} />
              )}
              {activeTab === 'departments' && (
                <DepartmentView
                  dataset={dataset}
                  onRefresh={refreshData}
                  onSelectTeacher={handleSelectTeacherFromOverview}
                />
              )}
              {activeTab === 'teachers' && (
                <TeacherDossierView
                  dataset={dataset}
                  selectedTeacherId={selectedTeacherId}
                  onSelectTeacherId={setSelectedTeacherId}
                  onRefresh={refreshData}
                />
              )}
            </>
          )}
        </main>
      </div>

      {dbModalOpen && dataset && (
        <DatabaseModal
          dataset={dataset}
          onClose={() => setDbModalOpen(false)}
          onRefresh={refreshData}
        />
      )}

      {logoModalOpen && dataset && (
        <LogoSettingsModal
          dataset={dataset}
          onClose={() => setLogoModalOpen(false)}
          onRefresh={refreshData}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DialogProvider>
        <WorkspaceApp />
      </DialogProvider>
    </ErrorBoundary>
  );
}
