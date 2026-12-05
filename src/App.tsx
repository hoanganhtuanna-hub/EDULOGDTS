import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Database,
  GraduationCap,
  Menu,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { AttendanceAndGradesView } from './components/AttendanceAndGradesView';
import { DatabaseModal } from './components/DatabaseModal';
import { DepartmentView } from './components/DepartmentView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogbookView } from './components/LogbookView';
import { OverviewView } from './components/OverviewView';
import { TeacherDossierView } from './components/TeacherDossierView';
import { TeachingPlanView } from './components/TeachingPlanView';
import { TimetableView } from './components/TimetableView';
import { testConnection } from './lib/firebase';
import {
  EducationDataset,
  loadAllEducationData,
  seedDatabase,
  updateSchoolMeta,
} from './lib/firestoreService';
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
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [dataset, setDataset] = useState<EducationDataset | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dbModalOpen, setDbModalOpen] = useState(false);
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
    await updateSchoolMeta({ currentSemester: semester });
    await refreshData();
  };

  const handleOpenLogbookFromSlot = (slot: TimetableSlot) => {
    setPrefilledSlot(slot);
    setActiveTab('logbook');
  };

  const handleSelectTeacherFromOverview = (teacherId: string) => {
    setSelectedTeacherId(teacherId);
    setActiveTab('teachers');
  };

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Tổng quan';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-slate-200">
          <div className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            {dataset?.schoolMeta.schoolName || 'DUYTANSCHOOL - THCS'}
          </div>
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

        <div className="p-3 border-t border-slate-200">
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
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">
                {dataset?.schoolMeta.schoolName || 'DUYTANSCHOOL - THCS'}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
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
            <div className="p-3 border-t border-slate-200">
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
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
