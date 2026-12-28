import React, { useState, useEffect } from 'react';
import { api } from './services/api';
import { BRAND_INFO, PAPER_SECTIONS, TRANSLATIONS, translateBackendError } from './translations';
import StudentProgressView from './components/StudentProgressView';
import { 
  FileText, 
  UploadCloud, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Download, 
  Layers, 
  ChevronRight, 
  RefreshCw, 
  LogOut, 
  BookOpen, 
  ArrowRight, 
  PlusCircle, 
  ArrowDown, 
  Clock, 
  Search, 
  FileSpreadsheet, 
  Trash2, 
  ExternalLink, 
  ShieldAlert, 
  GraduationCap, 
  Lock, 
  Unlock,
  Globe,
  LayoutGrid,
  ClipboardList,
  Flame,
  Calendar,
  CalendarRange,
  Users,
  UserCheck,
  Check,
  HardDrive,
  KeyRound,
  Sun,
  Moon,
  TrendingUp,
  Award,
  Sparkles,
  CheckSquare
} from 'lucide-react';

const LOGIN_SLIDES = [
  '/slides/maths-calculus.jpg',
  '/slides/maths-study.jpg',
  '/slides/maths-mechanics.jpg',
  '/slides/maths-campus.jpg',
];

// Default 2027 G.C.E. A/L Exam Start Date: Monday, 9 August 2027, 8:30 AM (Sri Lanka Time, UTC+05:30)
const DEFAULT_EXAM_COUNTDOWN = {
  targetYear: 2027,
  examDate: '2027-08-09',
};

const EN_WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EN_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SI_WEEKDAYS = ['ඉරිදා', 'සඳුදා', 'අඟහරුවාදා', 'බදාදා', 'බ්‍රහස්පතින්දා', 'සිකුරාදා', 'සෙනසුරාදා'];
const SI_MONTHS = [
  'ජනවාරි', 'පෙබරවාරි', 'මාර්තු', 'අප්‍රේල්', 'මැයි', 'ජූනි',
  'ජූලි', 'අගෝස්තු', 'සැප්තැම්බර්', 'ඔක්තෝබර්', 'නොවැම්බර්', 'දෙසැම්බර්',
];

const formatExamStartDate = (examDate, lang = 'en') => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((examDate || '').trim());
  if (!match) return examDate || '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(utcDate.getTime())) return examDate;
  const weekday = utcDate.getUTCDay();
  if (lang === 'si') {
    const dayPadded = String(day).padStart(2, '0');
    return `${year} ${SI_MONTHS[month - 1]} ${dayPadded} (${SI_WEEKDAYS[weekday]})`;
  }
  return `${EN_WEEKDAYS_SHORT[weekday]}, ${day} ${EN_MONTHS_SHORT[month - 1]} ${year}`;
};

const getAlExamCountdown = (config = DEFAULT_EXAM_COUNTDOWN) => {
  const targetYear = Number(config?.targetYear) || DEFAULT_EXAM_COUNTDOWN.targetYear;
  const examDate = config?.examDate || DEFAULT_EXAM_COUNTDOWN.examDate;
  const nowMs = Date.now();
  const targetMs = new Date(`${examDate}T08:30:00+05:30`).getTime();
  const diffMs = Number.isNaN(targetMs) ? 0 : targetMs - nowMs;
  const daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  return {
    targetYear,
    examDate,
    daysLeft,
  };
};

// ---------------------------------------------------------------------------------
// INITIAL DATA & HELPERS
// ---------------------------------------------------------------------------------
const INITIAL_PAPERS = [];
const INITIAL_SUBMISSIONS = [];
const MAX_UPLOAD_BYTES = 35 * 1024 * 1024; // 35 MB (matches backend FilesController)

const getDefaultDueDateInput = () => {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T23:59`;
};

const formatDueDateDisplay = (dtLocal) => {
  if (!dtLocal) return '';
  const d = new Date(dtLocal);
  if (Number.isNaN(d.getTime())) return dtLocal;
  return d.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const getPaperSection = (paper) => {
  const raw = paper?.section;
  if (!raw) return 'Full Papers';
  return PAPER_SECTIONS.find(s => s.toLowerCase() === raw.toLowerCase()) || raw;
};

const isSubmissionLinkPaper = (paper) =>
  (paper?.paperMode || 'TIMED_EXAM').toUpperCase() === 'SUBMISSION_LINK';

const isDeadlinePassed = (paper, nowMs = Date.now()) => {
  if (!paper?.dueDateUtc) return false;
  const ts = new Date(paper.dueDateUtc).getTime();
  return !Number.isNaN(ts) && nowMs > ts;
};

const toDatetimeLocalInput = (isoUtc) => {
  if (!isoUtc) return getDefaultDueDateInput();
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) return getDefaultDueDateInput();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatDeadlineCountdown = (dueDateUtc, nowMs, t) => {
  if (!dueDateUtc) return null;
  const diffMs = new Date(dueDateUtc).getTime() - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) return null;
  const totalMins = Math.max(1, Math.ceil(diffMs / 60000));
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  return t.submissionLink.timeLeftText(days, hours, mins);
};

const getVisibilityDisplay = (paper, students, t) => {
  const isSelected = (paper?.visibility || 'ALL').toUpperCase() === 'SELECTED';
  if (!isSelected) {
    return {
      isSelected: false,
      label: t.visibility.badgeAll,
      fullNames: [],
      count: students.length,
    };
  }
  const assignedIds = Array.isArray(paper?.assignedStudentIds) ? paper.assignedStudentIds : [];
  const matchedStudents = assignedIds
    .map((id) => students.find((s) => s.id === id))
    .filter(Boolean);
  const fullNames = matchedStudents.map((s) => (s.indexNo ? `${s.name} (${s.indexNo})` : s.name));
  const firstNames = matchedStudents.map((s) => (s.name || '').trim().split(/\s+/)[0] || s.indexNo || 'Student');

  let label;
  if (firstNames.length > 0) {
    const shown = firstNames.slice(0, 2).join(', ');
    const extra = firstNames.length - 2;
    label = t.visibility.badgeSelectedPreview(shown, extra);
  } else {
    label = t.visibility.badgeSelectedCount(assignedIds.length);
  }

  return {
    isSelected: true,
    label,
    fullNames,
    count: assignedIds.length,
  };
};

const SECTION_STYLES = {
  'Home Work Assignment': {
    Icon: ClipboardList,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  'Challenge Papers': {
    Icon: Flame,
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/60 text-[#4f46e5] dark:text-indigo-400 border-indigo-200 dark:border-indigo-800',
  },
  'Week Test': {
    Icon: Calendar,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  'Month Test': {
    Icon: CalendarRange,
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  'Full Papers': {
    Icon: FileText,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  Tutes: {
    Icon: BookOpen,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
};

function BrandSocialLinks({ t, variant = 'light', compact = false }) {
  const isDark = variant === 'dark';
  const baseBtn = compact
    ? 'inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer'
    : 'inline-flex items-center space-x-2 px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer';

  const ytClass = isDark
    ? 'bg-white/10 hover:bg-red-600 text-white border border-white/15 hover:border-red-500'
    : 'bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200/80';

  const fbClass = isDark
    ? 'bg-white/10 hover:bg-[#1877F2] text-white border border-white/15 hover:border-[#1877F2]'
    : 'bg-blue-50 hover:bg-[#1877F2] text-blue-700 hover:text-white border border-blue-200/80';

  const waClass = isDark
    ? 'bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-white border border-emerald-400/30'
    : 'bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200/80';

  return (
    <div className="flex items-center flex-wrap gap-2">
      <a
        href={BRAND_INFO.youtubeUrl}
        target="_blank"
        rel="noreferrer"
        className={`${baseBtn} ${ytClass}`}
        title={`YouTube — ${BRAND_INFO.brandName}`}
      >
        <svg className="w-3.5 h-3.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
        </svg>
        <span>{t.brand.youtubeLabel}</span>
      </a>
      <a
        href={BRAND_INFO.facebookUrl}
        target="_blank"
        rel="noreferrer"
        className={`${baseBtn} ${fbClass}`}
        title={`Facebook — ${BRAND_INFO.brandName}`}
      >
        <svg className="w-3.5 h-3.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z" />
        </svg>
        <span>{t.brand.facebookLabel}</span>
      </a>
      <a
        href={BRAND_INFO.whatsappUrl}
        target="_blank"
        rel="noreferrer"
        className={`${baseBtn} ${waClass}`}
        title={t.brand.whatsappHint}
      >
        <svg className="w-3.5 h-3.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.82 14.01c-.25.7-1.44 1.34-1.99 1.42-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.59.84 2.06.92 2.21.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.64-.07.17-.2.74-.87.94-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.07.12.07.72-.18 1.42Z" />
        </svg>
        <span>{compact ? BRAND_INFO.phoneDisplay : `${t.brand.whatsappLabel} • ${BRAND_INFO.phoneDisplay}`}</span>
      </a>
    </div>
  );
}

function ThemeToggle({ theme, toggleTheme, t }) {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? t.nav.switchToLight : t.nav.switchToDark}
      aria-label={isDark ? t.nav.switchToLight : t.nav.switchToDark}
      className="p-2 rounded-full bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-slate-700 text-slate-600 dark:text-amber-300 hover:text-indigo-600 border border-slate-200 dark:border-slate-700 transition flex items-center justify-center cursor-pointer shrink-0"
    >
      {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
    </button>
  );
}

function LanguageToggle({ lang, setLang, fullLabels = false, title = 'Select Language' }) {
  return (
    <div
      className="inline-flex items-center p-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold shrink-0"
      role="group"
      aria-label={title}
      title={title}
    >
      <span className="pl-2 pr-1 text-indigo-600 dark:text-indigo-400 flex items-center">
        <Globe className="w-3.5 h-3.5" />
      </span>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
          lang === 'en'
            ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {fullLabels ? 'English' : 'EN'}
      </button>
      <button
        type="button"
        onClick={() => setLang('si')}
        className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
          lang === 'si'
            ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {fullLabels ? 'සිංහල' : 'සිං'}
      </button>
    </div>
  );
}

export default function App() {
  // Theme State (Light / Dark Mode persisted in localStorage)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('cm_portal_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('cm_portal_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  // Language State (Default: English 'en', Secondary: Sinhala 'si')
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('cm_portal_lang');
    return saved === 'si' ? 'si' : 'en';
  });
  const t = TRANSLATIONS[lang];

  // Authentication State (requires valid Bearer token)
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('cm_moodle_user');
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      return parsed?.token ? parsed : null;
    } catch {
      return null;
    }
  });

  // Data persistence
  const [papers, setPapers] = useState(INITIAL_PAPERS);
  const [submissions, setSubmissions] = useState(INITIAL_SUBMISSIONS);
  const [students, setStudents] = useState([]);
  const [storageSummary, setStorageSummary] = useState(null);
  const [examCountdownConfig, setExamCountdownConfig] = useState(DEFAULT_EXAM_COUNTDOWN);

  // Active Live Exam Session for Current Student
  const [activeSession, setActiveSession] = useState(() => {
    try {
      const saved = localStorage.getItem('cm_active_exam_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Navigation: 'courses' | 'assignment' | 'teacher_grading' | 'teacher_students'
  const [activeView, setActiveView] = useState('courses');
  const [selectedPaperId, setSelectedPaperId] = useState(null);
  const [selectedSection, setSelectedSection] = useState('ALL');

  // Modals & UI States
  const [showConfirmStartModal, setShowConfirmStartModal] = useState(false);
  const [showAddPaperModal, setShowAddPaperModal] = useState(false);
  const [addModalInitialMode, setAddModalInitialMode] = useState('TIMED_EXAM');
  const [accessPaper, setAccessPaper] = useState(null);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showEditExamDateModal, setShowEditExamDateModal] = useState(false);
  const [gradingSubmission, setGradingSubmission] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const refreshStudents = async () => {
    if (currentUser?.role !== 'teacher') return;
    try {
      const fetchedStudents = await api.getStudents();
      setStudents(fetchedStudents || []);
    } catch (err) {
      console.warn('Failed to refresh students:', err);
    }
  };

  const refreshStorageSummary = async () => {
    if (currentUser?.role !== 'teacher') return;
    try {
      const summary = await api.getStorageSummary();
      setStorageSummary(summary);
    } catch (err) {
      console.warn('Failed to fetch storage summary:', err);
    }
  };

  const openAddPaperModal = (mode = 'TIMED_EXAM') => {
    setAddModalInitialMode(mode === 'SUBMISSION_LINK' ? 'SUBMISSION_LINK' : 'TIMED_EXAM');
    refreshStudents();
    setShowAddPaperModal(true);
  };

  const openAccessModal = (paper) => {
    refreshStudents();
    setAccessPaper(paper);
  };

  // Anti-Cheat: Tab Switch Alert State
  const [tabSwitchAlert, setTabSwitchAlert] = useState(false);

  // Authenticated Data Load from ASP.NET Core Web API
  useEffect(() => {
    if (!currentUser?.token) {
      return;
    }

    let cancelled = false;
    async function fetchFromBackend() {
      try {
        const verifiedUser = await api.getMe();
        if (cancelled) return;
        if (verifiedUser?.token && verifiedUser.token !== currentUser.token) {
          localStorage.setItem('cm_moodle_user', JSON.stringify(verifiedUser));
        }
      } catch {
        if (cancelled) return;
        localStorage.removeItem('cm_moodle_user');
        setCurrentUser(null);
        setActiveSession(null);
        setToastMessage({ message: TRANSLATIONS[lang].toasts.sessionExpired, type: 'warning' });
        return;
      }

      try {
        const fetchedPapers = await api.getPapers();
        if (!cancelled) setPapers(fetchedPapers || []);
      } catch (err) {
        console.warn('Failed to fetch papers:', err);
      }

      try {
        const fetchedSubmissions = await api.getSubmissions();
        if (!cancelled) setSubmissions(fetchedSubmissions || []);
      } catch (err) {
        console.warn('Failed to fetch submissions:', err);
      }

      try {
        const countdownSetting = await api.getExamCountdownSetting();
        if (!cancelled && countdownSetting?.examDate) {
          setExamCountdownConfig({
            targetYear: Number(countdownSetting.targetYear) || DEFAULT_EXAM_COUNTDOWN.targetYear,
            examDate: countdownSetting.examDate,
          });
        }
      } catch (err) {
        console.warn('Failed to fetch exam countdown setting:', err);
      }

      if (currentUser.role === 'teacher') {
        try {
          const fetchedStudents = await api.getStudents();
          if (!cancelled) setStudents(fetchedStudents || []);
        } catch (err) {
          console.warn('Failed to fetch students:', err);
        }
        try {
          const summary = await api.getStorageSummary();
          if (!cancelled) setStorageSummary(summary);
        } catch (err) {
          console.warn('Failed to fetch storage summary:', err);
        }
      }
    }
    fetchFromBackend();
    return () => {
      cancelled = true;
    };
  }, [currentUser?.token, currentUser?.role, lang]);

  // Restore active exam session from server when student opens a timed paper
  useEffect(() => {
    if (!currentUser?.token || currentUser.role !== 'student' || activeView !== 'assignment' || !selectedPaperId) {
      return;
    }
    const openedPaper = papers.find((p) => p.id === selectedPaperId);
    if (openedPaper && isSubmissionLinkPaper(openedPaper)) {
      return;
    }
    if (activeSession && activeSession.paperId === selectedPaperId && activeSession.backendSessionId) {
      return;
    }
    let cancelled = false;
    api.getActiveSession(currentUser.indexNo, selectedPaperId)
      .then((serverSession) => {
        if (cancelled || !serverSession) return;
        setActiveSession({
          backendSessionId: serverSession.id,
          paperId: serverSession.paperId,
          studentIndex: serverSession.studentIndex,
          startedAt: serverSession.startedAt,
          writingEndsAt: serverSession.writingEndsAt,
          hardCutoffAt: serverSession.hardCutoffAt,
          durationMinutes: serverSession.durationMinutes,
          gracePeriodMinutes: serverSession.gracePeriodMinutes,
          tabSwitches: serverSession.tabSwitches || 0,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser?.token, currentUser?.role, currentUser?.indexNo, activeView, selectedPaperId, activeSession, papers]);

  const handleDeletePaper = async (paperId) => {
    if (!window.confirm(t.confirms.deletePaper)) {
      return;
    }
    try {
      await api.deletePaper(paperId);
      setPapers(prev => prev.filter(p => p.id !== paperId));
      setSubmissions(prev => prev.filter(s => s.paperId !== paperId));
      if (selectedPaperId === paperId) {
        setSelectedPaperId(null);
        setActiveView('courses');
      }
      refreshStorageSummary();
      showToast(t.toasts.paperDeleted, 'info');
    } catch (err) {
      showToast(translateBackendError(err.message, lang, err.message), 'error');
    }
  };

  const handleResetStudentPassword = async (student, newPassword) => {
    await api.resetStudentPassword(student.id, newPassword);
    showToast(t.toasts.studentPasswordReset(student.name), 'success');
  };

  const handleDeleteStudent = async (student) => {
    if (!window.confirm(t.confirms.deleteStudent(student.name, student.indexNo || ''))) {
      return;
    }
    try {
      await api.deleteStudent(student.id);
      setStudents(prev => prev.filter(s => s.id !== student.id));
      setPapers(prev =>
        prev.map(p =>
          Array.isArray(p.assignedStudentIds) && p.assignedStudentIds.includes(student.id)
            ? { ...p, assignedStudentIds: p.assignedStudentIds.filter(id => id !== student.id) }
            : p
        )
      );
      showToast(t.toasts.studentDeleted, 'info');
    } catch (err) {
      showToast(translateBackendError(err.message, lang, err.message), 'error');
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [currentUser?.id, activeView]);

  // Sync with LocalStorage
  useEffect(() => {
    localStorage.setItem('cm_portal_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('cm_moodle_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('cm_moodle_user');
    }
  }, [currentUser]);

  useEffect(() => {
    if (activeSession) {
      localStorage.setItem('cm_active_exam_session', JSON.stringify(activeSession));
    } else {
      localStorage.removeItem('cm_active_exam_session');
    }
  }, [activeSession]);

  // Anti-Cheat Tab Switch Tracker when an exam is active
  useEffect(() => {
    if (!activeSession) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setActiveSession(prev => {
          if (!prev) return null;
          const updated = (prev.tabSwitches || 0) + 1;
          if (prev.backendSessionId) {
            api.logTabSwitch(prev.backendSessionId).catch(() => {});
          }
          return { ...prev, tabSwitches: updated };
        });
        setTabSwitchAlert(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeSession]);

  const showToast = (message, type = 'info') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleLogin = (user) => {
    localStorage.setItem('cm_moodle_user', JSON.stringify(user));
    setCurrentUser(user);
    setActiveView('courses');
    const roleLabel = user.role === 'teacher' ? t.common.teacherRole : t.common.studentRole;
    showToast(t.toasts.loggedInAs(user.name, roleLabel), 'success');
  };

  const handleLogout = () => {
    localStorage.removeItem('cm_moodle_user');
    setCurrentUser(null);
    setActiveSession(null);
    setPapers([]);
    setSubmissions([]);
    setStudents([]);
    setStorageSummary(null);
    setExamCountdownConfig(DEFAULT_EXAM_COUNTDOWN);
    setActiveView('courses');
    setSelectedSection('ALL');
    showToast(t.toasts.loggedOut, 'info');
  };

  const currentPaper = papers.find(p => p.id === selectedPaperId) || papers[0] || null;
  const userSubmission = (currentUser?.role === 'student' && currentPaper)
    ? submissions.find(s => s.paperId === currentPaper.id && s.studentIndex === currentUser.indexNo)
    : null;

  // Student Starts Exam (Paper unlocks and countdown begins simultaneously)
  const handleStartExam = async () => {
    try {
      const backendSession = await api.startExamSession(currentPaper.id, currentUser.indexNo);
      const sessionData = {
        backendSessionId: backendSession.id,
        paperId: backendSession.paperId,
        studentIndex: backendSession.studentIndex,
        startedAt: backendSession.startedAt,
        writingEndsAt: backendSession.writingEndsAt,
        hardCutoffAt: backendSession.hardCutoffAt,
        durationMinutes: backendSession.durationMinutes,
        gracePeriodMinutes: backendSession.gracePeriodMinutes,
        tabSwitches: backendSession.tabSwitches || 0
      };
      setActiveSession(sessionData);
      setShowConfirmStartModal(false);
      showToast(t.toasts.examStarted, 'warning');
    } catch (err) {
      showToast(translateBackendError(err.message, lang, err.message), 'error');
    }
  };

  // Submit Answer Script (supports both Timed Exam Papers and Open Submission Links)
  const handleSubmitAnswer = async (payload) => {
    const isSubLink = Boolean(payload?.isSubmissionLink);
    if (!isSubLink && !activeSession) return;

    const targetPaperId = isSubLink ? payload.paperId : activeSession.paperId;
    const subPayload = {
      paperId: targetPaperId,
      studentIndex: currentUser.indexNo,
      studentName: currentUser.name,
      studentEmail: currentUser.email,
      fileName: payload.fileName,
      filePath: payload.filePath,
      fileSizeMb: payload.fileSizeMb,
      filesCount: payload.filesCount,
      tabSwitches: isSubLink ? 0 : (activeSession.tabSwitches || 0)
    };

    try {
      const savedSub = await api.submitAnswer(subPayload);

      setSubmissions(prev => {
        const exists = prev.some(s => s.id === savedSub.id || (s.paperId === targetPaperId && s.studentIndex === currentUser.indexNo));
        if (exists) {
          return prev.map(s =>
            s.id === savedSub.id || (s.paperId === targetPaperId && s.studentIndex === currentUser.indexNo)
              ? savedSub
              : s
          );
        }
        return [savedSub, ...prev];
      });

      if (!isSubLink) {
        setActiveSession(null);
      }

      if (savedSub.status === 'ON_TIME') {
        showToast(t.toasts.submittedOnTime, 'success');
      } else if (savedSub.status === 'LATE') {
        showToast(t.toasts.submittedLate, 'warning');
      } else {
        showToast(t.toasts.submittedDisqualified, 'error');
      }
    } catch (err) {
      showToast(t.toasts.uploadFailed(translateBackendError(err.message, lang, err.message)), 'error');
      throw err;
    }
  };

  // Teacher Adds New Paper or Opens a Submission Link
  const handleCreatePaper = async (newPaperData) => {
    const isSubLink = newPaperData.paperMode === 'SUBMISSION_LINK';
    const targetSection = newPaperData.section || (isSubLink ? 'Home Work Assignment' : 'Full Papers');
    try {
      const savedPaper = await api.createPaper({
        title: newPaperData.title,
        subject: newPaperData.subject,
        section: targetSection,
        paperMode: isSubLink ? 'SUBMISSION_LINK' : 'TIMED_EXAM',
        durationMinutes: isSubLink ? 0 : Number(newPaperData.durationMinutes),
        gracePeriodMinutes: isSubLink ? 0 : Number(newPaperData.gracePeriodMinutes || 15),
        dueDate: newPaperData.dueDate,
        dueDateUtc: newPaperData.dueDateUtc || null,
        pdfUrl: isSubLink ? '' : newPaperData.pdfUrl,
        pdfFileName: isSubLink ? '' : newPaperData.pdfFileName,
        instructions: newPaperData.instructions,
        totalMarks: Number(newPaperData.totalMarks || 100),
        visibility: newPaperData.visibility || 'ALL',
        assignedStudentIds: newPaperData.visibility === 'SELECTED' ? (newPaperData.assignedStudentIds || []) : []
      });

      const createdSection = getPaperSection(savedPaper);
      setPapers(prev => [savedPaper, ...prev]);
      if (selectedSection !== 'ALL' && selectedSection !== createdSection) {
        setSelectedSection(createdSection);
      }
      setShowAddPaperModal(false);
      refreshStorageSummary();
      showToast(isSubLink ? t.toasts.submissionLinkCreated : t.toasts.paperCreated, 'success');
    } catch (err) {
      showToast(t.toasts.paperCreateFailed(translateBackendError(err.message, lang, err.message)), 'error');
      throw err;
    }
  };

  const handleUpdatePaperVisibility = async (paperId, visibility, assignedStudentIds, dueDate = null, dueDateUtc = null) => {
    const updated = await api.updatePaperVisibility(paperId, visibility, assignedStudentIds, dueDate, dueDateUtc);
    setPapers(prev => prev.map(p => (p.id === updated.id ? updated : p)));
    setAccessPaper(null);
    showToast(t.toasts.visibilityUpdated, 'success');
  };

  const handleSaveExamCountdown = async (targetYear, examDate) => {
    const updated = await api.updateExamCountdownSetting(targetYear, examDate);
    setExamCountdownConfig({
      targetYear: Number(updated.targetYear) || DEFAULT_EXAM_COUNTDOWN.targetYear,
      examDate: updated.examDate || DEFAULT_EXAM_COUNTDOWN.examDate,
    });
    setShowEditExamDateModal(false);
    showToast(t.toasts.examDateUpdated, 'success');
  };

  // If not logged in, show clean login & student registration page
  if (!currentUser) {
    return (
      <MoodleLoginPage
        onLogin={handleLogin}
        lang={lang}
        setLang={setLang}
        theme={theme}
        toggleTheme={toggleTheme}
        t={t}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7fb] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-indigo-600 selection:text-white transition-colors">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50">
          <div className={`px-4 py-3 rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.08)] flex items-center space-x-2.5 border text-xs font-bold backdrop-blur-md ${
            toastMessage.type === 'error'
              ? 'bg-red-50/95 border-red-200 text-red-700'
              : toastMessage.type === 'warning'
              ? 'bg-amber-50/95 border-amber-200 text-amber-800'
              : toastMessage.type === 'success'
              ? 'bg-emerald-50/95 border-emerald-200 text-emerald-800'
              : 'bg-white/95 border-indigo-200 dark:border-indigo-800 text-slate-800 dark:text-slate-100'
          }`}>
            {toastMessage.type === 'error' && <XCircle className="w-4 h-4 shrink-0 text-red-500" />}
            {toastMessage.type === 'warning' && <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />}
            {toastMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />}
            {toastMessage.type === 'info' && <CheckCircle2 className="w-4 h-4 shrink-0 text-[#4f46e5] dark:text-indigo-400" />}
            <span>{toastMessage.message}</span>
          </div>
        </div>
      )}

      {/* Anti-Cheat Tab Switch Alert Modal */}
      {tabSwitchAlert && activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-red-200 max-w-md w-full p-7 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-red-600 mx-auto flex items-center justify-center">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">{t.tabSwitchModal.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                {t.tabSwitchModal.beforeCount}
                <b className="text-red-600 font-black font-mono">
                  {t.tabSwitchModal.countText(activeSession.tabSwitches || 1)}
                </b>
                {t.tabSwitchModal.afterCount}
              </p>
            </div>
            <button
              onClick={() => setTabSwitchAlert(false)}
              className="w-full py-3 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition cursor-pointer"
            >
              {t.tabSwitchModal.dismiss}
            </button>
          </div>
        </div>
      )}

      {/* Floating Pill Navbar (Academic Indigo & Dark Mode) */}
      <div className="sticky top-0 z-40 pt-3 sm:pt-4 px-3 sm:px-6 pointer-events-none">
        <header className="max-w-6xl mx-auto flex items-center justify-between gap-2 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl px-4 sm:px-6 py-2.5 rounded-full shadow-[0_8px_32px_0_rgba(15,23,42,0.08)] dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.45)] border border-slate-200/80 dark:border-slate-800 pointer-events-auto transition-all">
          <div className="flex items-center space-x-3 md:space-x-4 min-w-0">
            <div
              onClick={() => setActiveView('courses')}
              className="flex items-center space-x-2.5 cursor-pointer group min-w-0"
            >
              <img
                src={BRAND_INFO.heroPhoto}
                alt={BRAND_INFO.lecturerName}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover object-top ring-2 ring-indigo-500/50 shadow-sm shrink-0 group-hover:scale-105 transition"
              />
              <div className="min-w-0 hidden sm:block">
                <span className="font-black text-sm sm:text-base text-slate-900 dark:text-white block leading-tight tracking-tight truncate">
                  {t.common.courseTitle}<span className="text-indigo-600 dark:text-indigo-400">.</span>
                </span>
                <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-semibold block truncate">
                  {t.common.portalSubtitle}
                </span>
              </div>
              <span className="sm:hidden font-black text-sm text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
                Hasitha<span className="text-indigo-600 dark:text-indigo-400">.</span>
              </span>
            </div>

            <div className="hidden sm:flex items-center space-x-1.5 pl-3 border-l border-slate-200/80 dark:border-slate-700/80 shrink-0">
              <button
                onClick={() => setActiveView('courses')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  activeView === 'courses'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800'
                }`}
              >
                {t.nav.papers}
              </button>
              {currentUser.role === 'student' && (
                <button
                  onClick={() => setActiveView('student_progress')}
                  className={`inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    activeView === 'student_progress'
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                      : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{t.nav.progress}</span>
                </button>
              )}
              {currentUser.role === 'teacher' && (
                <>
                  <button
                    onClick={() => setActiveView('teacher_grading')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                      activeView === 'teacher_grading'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                        : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {t.nav.grading}
                  </button>
                  <button
                    onClick={() => setActiveView('teacher_students')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                      activeView === 'teacher_students'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                        : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {t.nav.students}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            {currentUser.role === 'teacher' && (
              <div className="hidden lg:inline-flex items-center space-x-1.5">
                <button
                  onClick={() => openAddPaperModal('SUBMISSION_LINK')}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs whitespace-nowrap transition shadow-sm cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.nav.openSubmissionLink}</span>
                </button>
                <button
                  onClick={() => openAddPaperModal('TIMED_EXAM')}
                  className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs whitespace-nowrap transition shadow-sm cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.nav.addModelPaper}</span>
                </button>
              </div>
            )}

            {/* Dark / Light Mode Toggle */}
            <ThemeToggle theme={theme} toggleTheme={toggleTheme} t={t} />

            {/* Language Switcher */}
            <LanguageToggle
              lang={lang}
              setLang={setLang}
              title={t.nav.selectLanguage}
            />

            {/* Change Password Button */}
            <button
              onClick={() => setShowChangePasswordModal(true)}
              className="p-2 rounded-full bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 text-xs font-bold transition flex items-center cursor-pointer"
              title={t.nav.changePasswordTitle}
              aria-label={t.nav.changePasswordTitle}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* User Badge */}
            <div className="flex items-center space-x-2 px-1.5 lg:px-3 py-1 bg-indigo-50/80 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/70 rounded-full text-xs">
              <div className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center shrink-0 shadow-xs">
                {currentUser.initials || 'ST'}
              </div>
              <div className="text-left hidden lg:block">
                <span className="font-bold text-slate-900 dark:text-white block leading-none max-w-[110px] truncate">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold font-mono">
                  {currentUser.role === 'student' ? (currentUser.indexNo || t.common.studentRole) : t.common.teacherRole}
                </span>
              </div>
            </div>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="p-2 md:px-3.5 md:py-1.5 rounded-full bg-white dark:bg-slate-800 hover:bg-indigo-600 text-slate-600 dark:text-slate-300 hover:text-white border border-slate-200 dark:border-slate-700 hover:border-indigo-600 text-xs font-bold whitespace-nowrap transition flex items-center space-x-1 cursor-pointer"
              title={t.nav.logoutTitle}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">{t.nav.logout}</span>
            </button>
          </div>
        </header>

        {/* Mobile Quick Nav Bar (Teacher & Student on Small Screens) */}
        <div className="sm:hidden max-w-6xl mx-auto mt-2 flex items-center justify-center gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl px-3 py-1.5 rounded-full shadow-sm border border-slate-200/80 dark:border-slate-800 pointer-events-auto">
          <button
            onClick={() => setActiveView('courses')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
              activeView === 'courses' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.nav.papers}
          </button>
          {currentUser.role === 'student' ? (
            <button
              onClick={() => setActiveView('student_progress')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                activeView === 'student_progress' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.nav.progress}
            </button>
          ) : (
            <>
              <button
                onClick={() => setActiveView('teacher_grading')}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  activeView === 'teacher_grading' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.nav.grading}
              </button>
              <button
                onClick={() => setActiveView('teacher_students')}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  activeView === 'teacher_students' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.nav.students}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Body */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 md:py-7">
        {activeView === 'courses' ? (
          <MoodleCoursesView 
            papers={papers}
            currentUser={currentUser}
            submissions={submissions}
            students={students}
            storageSummary={storageSummary}
            onRefreshStorage={refreshStorageSummary}
            examCountdownConfig={examCountdownConfig}
            onOpenEditExamDate={() => setShowEditExamDateModal(true)}
            selectedSection={selectedSection}
            onSelectSection={setSelectedSection}
            lang={lang}
            t={t}
            onSelectPaper={(paperId) => {
              setSelectedPaperId(paperId);
              setActiveView('assignment');
            }}
            onDeletePaper={handleDeletePaper}
            onManageAccess={openAccessModal}
            onOpenGrading={(paperId) => {
              setSelectedPaperId(paperId);
              setActiveView('teacher_grading');
            }}
            onOpenProgress={() => setActiveView('student_progress')}
            onOpenAddPaperModal={openAddPaperModal}
          />
        ) : activeView === 'student_progress' && currentUser.role === 'student' ? (
          <StudentProgressView
            papers={papers}
            submissions={submissions}
            currentUser={currentUser}
            t={t}
            onSelectPaper={(paperId) => {
              setSelectedPaperId(paperId);
              setActiveView('assignment');
            }}
            onBack={() => setActiveView('courses')}
          />
        ) : activeView === 'assignment' && currentPaper ? (
          <MoodleExamAssignmentView 
            paper={currentPaper}
            currentUser={currentUser}
            submission={userSubmission}
            students={students}
            activeSession={activeSession && activeSession.paperId === currentPaper.id ? activeSession : null}
            t={t}
            lang={lang}
            onNotify={showToast}
            onRequestStartExam={() => setShowConfirmStartModal(true)}
            onManageAccess={openAccessModal}
            onSubmitAnswer={handleSubmitAnswer}
            onCancelExam={() => {
              if (confirm(t.confirms.abandonExam)) {
                setActiveSession(null);
                showToast(t.toasts.examCancelled, 'info');
              }
            }}
            onViewAllSubmissions={() => setActiveView('teacher_grading')}
            onBack={() => setActiveView('courses')}
          />
        ) : activeView === 'teacher_grading' && currentPaper ? (
          <MoodleTeacherGradingView 
            paper={currentPaper}
            papers={papers}
            submissions={submissions.filter(s => s.paperId === currentPaper.id)}
            t={t}
            onSelectPaper={(id) => setSelectedPaperId(id)}
            onGradeSubmission={(sub) => setGradingSubmission(sub)}
            onBack={() => setActiveView('assignment')}
          />
        ) : activeView === 'teacher_students' && currentUser.role === 'teacher' ? (
          <MoodleStudentsView
            students={students}
            t={t}
            lang={lang}
            onResetPassword={handleResetStudentPassword}
            onDeleteStudent={handleDeleteStudent}
            onBack={() => setActiveView('courses')}
          />
        ) : (
          <MoodleCoursesView 
            papers={papers}
            currentUser={currentUser}
            submissions={submissions}
            students={students}
            storageSummary={storageSummary}
            onRefreshStorage={refreshStorageSummary}
            examCountdownConfig={examCountdownConfig}
            onOpenEditExamDate={() => setShowEditExamDateModal(true)}
            selectedSection={selectedSection}
            onSelectSection={setSelectedSection}
            lang={lang}
            t={t}
            onSelectPaper={(paperId) => {
              setSelectedPaperId(paperId);
              setActiveView('assignment');
            }}
            onDeletePaper={handleDeletePaper}
            onManageAccess={openAccessModal}
            onOpenGrading={(paperId) => {
              setSelectedPaperId(paperId);
              setActiveView('teacher_grading');
            }}
            onOpenProgress={() => setActiveView('student_progress')}
            onOpenAddPaperModal={openAddPaperModal}
          />
        )}
      </main>

      {/* Start Exam Confirmation Modal (Anti-Leak Protection) */}
      {showConfirmStartModal && currentPaper && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 max-w-md w-full p-7 space-y-5 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 text-[#4f46e5] dark:text-indigo-400 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>

            <div>
              <span className="text-[11px] font-black text-[#4f46e5] dark:text-indigo-400 uppercase tracking-wider">{currentPaper.subject}</span>
              <h3 className="text-lg font-black text-slate-900 dark:text-white mt-0.5 tracking-tight">{currentPaper.title}</h3>
            </div>

            {/* Strict Exam Start Notice */}
            <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-slate-700 dark:text-slate-300 text-xs space-y-2 leading-relaxed">
              <div className="font-black flex items-center space-x-1.5 text-[#4f46e5] dark:text-indigo-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t.startExamModal.heading}</span>
              </div>
              <p>
                {t.startExamModal.para1Before}
                <b className="text-slate-900 dark:text-white">{t.startExamModal.para1ButtonName}</b>
                {t.startExamModal.para1Middle}
                <b className="font-mono text-[#4f46e5] dark:text-indigo-400">{t.startExamModal.para1Duration(currentPaper.durationMinutes)}</b>
                {t.startExamModal.para1After}
              </p>
              <p>
                {t.startExamModal.para2(currentPaper.durationMinutes, currentPaper.gracePeriodMinutes)}
              </p>
            </div>

            <div className="flex items-center justify-end space-x-2.5 pt-2">
              <button
                onClick={() => setShowConfirmStartModal(false)}
                className="px-5 py-2.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                {t.startExamModal.cancel}
              </button>
              <button
                onClick={handleStartExam}
                className="px-5 py-2.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold text-xs shadow-md shadow-indigo-500/25 flex items-center space-x-1.5 transition cursor-pointer"
              >
                <span>{t.startExamModal.confirm}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Paper / Submission Link Modal (Teacher) */}
      {showAddPaperModal && (
        <MoodleCreatePaperModal 
          t={t}
          lang={lang}
          students={students}
          onRefreshStudents={refreshStudents}
          initialMode={addModalInitialMode}
          defaultSection={
            selectedSection === 'ALL'
              ? (addModalInitialMode === 'SUBMISSION_LINK' ? 'Home Work Assignment' : 'Full Papers')
              : selectedSection
          }
          onSave={handleCreatePaper}
          onClose={() => setShowAddPaperModal(false)}
        />
      )}

      {/* Manage Paper Student Visibility Modal (Teacher) */}
      {accessPaper && (
        <ManagePaperAccessModal
          paper={accessPaper}
          students={students}
          onRefreshStudents={refreshStudents}
          t={t}
          lang={lang}
          onSave={handleUpdatePaperVisibility}
          onClose={() => setAccessPaper(null)}
        />
      )}

      {/* Change Password Modal */}
      {showChangePasswordModal && (
        <ChangePasswordModal
          t={t}
          lang={lang}
          onSuccess={() => {
            setShowChangePasswordModal(false);
            showToast(t.toasts.passwordChanged, 'success');
          }}
          onClose={() => setShowChangePasswordModal(false)}
        />
      )}

      {/* Edit A/L Exam Countdown Date Modal (Teacher) */}
      {showEditExamDateModal && currentUser.role === 'teacher' && (
        <EditExamDateModal
          config={examCountdownConfig}
          t={t}
          lang={lang}
          onSave={handleSaveExamCountdown}
          onClose={() => setShowEditExamDateModal(false)}
        />
      )}

      {/* Grade Submission Modal (Teacher) */}
      {gradingSubmission && currentPaper && (
        <MoodleGradeModal 
          submission={gradingSubmission}
          paper={currentPaper}
          t={t}
          onSave={async (updatedSub) => {
            try {
              if (updatedSub.marks !== null) {
                const saved = await api.gradeSubmission(updatedSub.id, Number(updatedSub.marks), updatedSub.feedback || '');
                setSubmissions(prev => prev.map(s => s.id === saved.id ? saved : s));
              }
              setGradingSubmission(null);
              showToast(t.toasts.gradeSaved, 'success');
            } catch (err) {
              showToast(translateBackendError(err.message, lang, err.message), 'error');
            }
          }}
          onClose={() => setGradingSubmission(null)}
        />
      )}

      {/* Branded Footer with Official Social & WhatsApp Contact */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200/70 dark:border-slate-800 py-5 mt-auto text-xs text-slate-500 dark:text-slate-400 transition-colors">
        <div className="max-w-6xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-3.5">
          <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left">
            <div className="inline-flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="font-bold text-slate-800 dark:text-slate-200">{t.footer.portalInfo}</span>
            </div>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">&bull;</span>
            <span>
              {t.footer.loggedInAs} <b className="text-slate-900 dark:text-white">{currentUser.name}</b>{' '}
              {currentUser.indexNo ? <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">({currentUser.indexNo})</span> : ''}
            </span>
          </div>

          <BrandSocialLinks t={t} variant={theme === 'dark' ? 'dark' : 'light'} compact />
        </div>
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 1. MOODLE LOGIN & REGISTRATION PAGE (With Animated Maths Photo Slideshow)
// ---------------------------------------------------------------------------------
function MoodleLoginPage({ onLogin, lang, setLang, theme, toggleTheme, t }) {
  const [activeTab, setActiveTab] = useState('login'); // 'login' | 'register'
  const [activeSlide, setActiveSlide] = useState(0);

  // Auto-advance maths hero slideshow every 5.5s
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % LOGIN_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);
  
  // Login Form State
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Register Form State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regIndexNo, setRegIndexNo] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regError, setRegError] = useState(null);
  const [isRegistering, setIsRegistering] = useState(false);

  const resolveError = (errObj, fallback) => {
    if (!errObj) return null;
    if (errObj.type === 'key') return t.login[errObj.key];
    return translateBackendError(errObj.message, lang, fallback);
  };

  // Handle Real Login (server-verified only — no client-side admin bypass)
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const user = await api.loginWithCredentials(identifier, password);
      onLogin(user);
    } catch (err) {
      setLoginError({ type: 'raw', message: err.message });
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Handle Real Registration
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegError(null);

    if (regPassword !== regConfirmPassword) {
      setRegError({ type: 'key', key: 'passwordMismatch' });
      return;
    }

    if (regPassword.length < 4) {
      setRegError({ type: 'key', key: 'passwordTooShort' });
      return;
    }

    setIsRegistering(true);
    try {
      const newUser = await api.registerStudent({
        name: regName,
        email: regEmail,
        phoneNumber: regPhone,
        indexNo: regIndexNo,
        password: regPassword
      });
      onLogin(newUser);
    } catch (err) {
      setRegError({ type: 'raw', message: err.message });
    } finally {
      setIsRegistering(false);
    }
  };

  const displayLoginError = resolveError(loginError, t.login.loginFallbackError);
  const displayRegError = resolveError(regError, t.login.registerFallbackError);
  const activeSlideMeta = (t.slides && t.slides[activeSlide]) || { tag: 'Combined Mathematics', caption: '' };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#eef2ff] via-[#f8fafc] to-[#ecfeff] dark:from-[#070b18] dark:via-[#0b1120] dark:to-[#0f172a] flex flex-col justify-center items-center p-4 sm:p-6 selection:bg-indigo-600 selection:text-white relative overflow-hidden transition-colors">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch relative z-10">
        {/* LEFT COLUMN: Animated Combined Maths Photo Slideshow & Brand Showcase */}
        <div className="hidden lg:flex lg:col-span-6 bg-[#0b1120] text-white rounded-3xl p-8 shadow-2xl border border-slate-800/80 flex-col justify-between relative overflow-hidden">
          {/* Animated Crossfade + Ken Burns Photo Background */}
          <div className="absolute inset-0 z-0 overflow-hidden">
            {LOGIN_SLIDES.map((src, idx) => {
              const isCurrent = idx === activeSlide;
              return (
                <img
                  key={src}
                  src={src}
                  alt={t.slides?.[idx]?.tag || 'Combined Mathematics'}
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ease-in-out ${
                    isCurrent ? 'opacity-100 animate-ken-burns' : 'opacity-0'
                  }`}
                />
              );
            })}
            {/* Rich Academic Indigo Scrim so foreground stays razor-sharp */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#090f24]/88 via-[#0f172a]/72 to-[#090f24]/95" />
          </div>

          <div className="relative z-10 space-y-6">
            {/* Top Brand Badge */}
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md">
              <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
              <span className="text-[11px] font-extrabold tracking-wide uppercase text-sky-200">
                {t.brand.badge}
              </span>
            </div>

            {/* Lecturer Portrait + Identity Card */}
            <div className="flex items-center gap-5 bg-slate-950/45 border border-white/15 rounded-3xl p-4 backdrop-blur-md shadow-lg">
              <div className="w-28 h-32 rounded-2xl overflow-hidden border-2 border-indigo-400/70 shadow-lg shrink-0 bg-slate-800">
                <img
                  src={BRAND_INFO.heroPhoto}
                  alt={BRAND_INFO.lecturerName}
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-widest text-sky-300">
                  {t.brand.conductedBy}
                </span>
                <h2 className="text-2xl font-black text-white tracking-tight leading-tight">
                  {BRAND_INFO.lecturerName}
                </h2>
                <div className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-100 bg-white/10 px-2.5 py-1 rounded-lg border border-white/15">
                  <GraduationCap className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span>{BRAND_INFO.qualification}</span>
                </div>
              </div>
            </div>

            {/* Brand Title & Tagline */}
            <div className="space-y-2.5">
              <h1 className="text-3xl font-black tracking-tight text-white leading-tight drop-shadow-sm">
                {BRAND_INFO.brandName}<span className="text-sky-400">.</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {t.brand.tagline}
              </p>
            </div>

            {/* Key Portal Highlights */}
            <ul className="space-y-2.5 text-xs text-slate-100">
              {[t.brand.highlight1, t.brand.highlight2, t.brand.highlight3].map((item, idx) => (
                <li key={idx} className="flex items-center space-x-2.5">
                  <span className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                  <span className="font-semibold">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Slide Caption + Controls + Official Social Strip */}
          <div className="relative z-10 pt-5 mt-6 border-t border-white/15 space-y-4">
            {/* Active Slide Pill & Clickable Dots */}
            <div className="flex items-center justify-between gap-3 bg-slate-950/50 border border-white/15 backdrop-blur-md rounded-2xl px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-300 block">
                  {activeSlideMeta.tag}
                </span>
                <p className="text-[11px] text-slate-200 font-medium truncate">
                  {activeSlideMeta.caption}
                </p>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                {LOGIN_SLIDES.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === activeSlide
                        ? 'w-6 bg-sky-400'
                        : 'w-2 bg-white/35 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                  {t.brand.connectHeading}
                </span>
                <span className="text-[11px] text-slate-300">{t.brand.whatsappHint}</span>
              </div>
              <BrandSocialLinks t={t} variant="dark" />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Auth Card (Login / New Student Registration) */}
        <div className="lg:col-span-6 w-full max-w-md lg:max-w-none mx-auto bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xl p-6 sm:p-8 space-y-5 flex flex-col justify-center transition-colors">
          <div className="flex items-center justify-between gap-2 -mt-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800 px-3 py-1 rounded-full">
              {BRAND_INFO.shortBrand}
            </span>
            <div className="flex items-center space-x-2">
              <ThemeToggle theme={theme} toggleTheme={toggleTheme} t={t} />
              <LanguageToggle
                lang={lang}
                setLang={setLang}
                fullLabels
                title={t.nav.selectLanguage}
              />
            </div>
          </div>

          {/* Mobile-only Animated Maths Slideshow Banner + Lecturer Identity */}
          <div className="lg:hidden relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 p-4 text-white min-h-[120px] flex items-center gap-3.5">
            {LOGIN_SLIDES.map((src, idx) => (
              <img
                key={src}
                src={src}
                alt="Combined Maths"
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
                  idx === activeSlide ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-r from-[#090f24]/90 via-[#0f172a]/80 to-[#090f24]/75" />
            <img
              src={BRAND_INFO.heroPhoto}
              alt={BRAND_INFO.lecturerName}
              className="relative z-10 w-14 h-14 rounded-2xl object-cover object-top ring-2 ring-sky-400/60 shrink-0"
            />
            <div className="relative z-10 min-w-0">
              <span className="text-[10px] font-black uppercase tracking-wider text-sky-300 block">
                {t.brand.conductedBy}
              </span>
              <h2 className="text-base font-black text-white leading-tight truncate">
                {BRAND_INFO.lecturerName}
              </h2>
              <p className="text-[11px] text-slate-200 font-semibold leading-snug mt-0.5">
                {BRAND_INFO.qualification}
              </p>
            </div>
          </div>

          <div className="text-center lg:text-left space-y-1">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {t.login.title}<span className="text-[#4f46e5] dark:text-indigo-400">.</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t.login.subtitle}
            </p>
          </div>

          {/* Segmented Tab Switcher */}
          <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('login')}
              className={`py-2 text-xs font-bold text-center rounded-lg transition cursor-pointer ${
                activeTab === 'login'
                  ? 'bg-white dark:bg-slate-900 text-[#4f46e5] dark:text-indigo-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              {t.login.loginTab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('register')}
              className={`py-2 text-xs font-bold text-center rounded-lg transition cursor-pointer ${
                activeTab === 'register'
                  ? 'bg-white dark:bg-slate-900 text-[#4f46e5] dark:text-indigo-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              {t.login.registerTab}
            </button>
          </div>

          {/* LOGIN FORM */}
          {activeTab === 'login' && (
            <div className="space-y-4">
              {displayLoginError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium">
                  {displayLoginError}
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.login.identifierLabel}</label>
                  <input
                    type="text"
                    required
                    placeholder={t.login.identifierPlaceholder}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.login.passwordLabel}</label>
                  <input
                    type="password"
                    required
                    placeholder={t.login.passwordPlaceholder}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-3 px-4 rounded-full bg-[#111827] hover:bg-[#4f46e5] text-white font-bold text-xs sm:text-sm transition shadow-md hover:-translate-y-0.5 flex items-center justify-center space-x-2 cursor-pointer"
                >
                  {isLoggingIn ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{t.login.signingIn}</span>
                    </>
                  ) : (
                    <span>{t.login.loginButton}</span>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* REGISTRATION FORM */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-xs">
              {displayRegError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium">
                  {displayRegError}
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.login.fullNameLabel}</label>
                <input
                  type="text"
                  required
                  placeholder={t.login.fullNamePlaceholder}
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.login.indexNoLabel}</label>
                  <input
                    type="text"
                    required
                    placeholder={t.login.indexNoPlaceholder}
                    value={regIndexNo}
                    onChange={(e) => setRegIndexNo(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 transition"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.login.phoneLabel}</label>
                  <input
                    type="tel"
                    required
                    placeholder={t.login.phonePlaceholder}
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.login.emailLabel}</label>
                <input
                  type="email"
                  required
                  placeholder={t.login.emailPlaceholder}
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.login.regPasswordLabel}</label>
                  <input
                    type="password"
                    required
                    placeholder={t.login.regPasswordPlaceholder}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.login.confirmPasswordLabel}</label>
                  <input
                    type="password"
                    required
                    placeholder={t.login.confirmPasswordPlaceholder}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isRegistering}
                className="w-full py-3 px-4 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold text-xs sm:text-sm transition shadow-md shadow-indigo-500/25 hover:-translate-y-0.5 flex items-center justify-center space-x-2 cursor-pointer"
              >
                {isRegistering ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{t.login.registering}</span>
                  </>
                ) : (
                  <span>{t.login.registerButton}</span>
                )}
              </button>
            </form>
          )}

          {/* Mobile-only Official Social & WhatsApp Links */}
          <div className="lg:hidden pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{t.brand.whatsappHint}</p>
            <BrandSocialLinks t={t} variant="light" compact />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 2. PERSONAL ACADEMIC DASHBOARD & PAPERS LIST VIEW (Package A Redesign)
// ---------------------------------------------------------------------------------
function MoodleCoursesView({
  papers,
  currentUser,
  submissions,
  students = [],
  storageSummary = null,
  onRefreshStorage,
  examCountdownConfig = DEFAULT_EXAM_COUNTDOWN,
  onOpenEditExamDate,
  selectedSection,
  onSelectSection,
  lang = 'en',
  t,
  onSelectPaper,
  onDeletePaper,
  onManageAccess,
  onOpenGrading,
  onOpenProgress,
  onOpenAddPaperModal,
}) {
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'TODO' | 'SUBMITTED' | 'GRADED'

  const isStudent = currentUser.role === 'student';
  const firstName = (currentUser.name || '').trim().split(/\s+/)[0] || currentUser.name;
  const alCountdown = getAlExamCountdown(examCountdownConfig);
  const formattedExamStart = formatExamStartDate(alCountdown.examDate, lang);

  // Compute student personal KPI metrics
  const mySubmissions = isStudent
    ? submissions.filter((s) => s.studentIndex === currentUser.indexNo)
    : [];
  const subByPaperId = new Map(mySubmissions.map((s) => [s.paperId, s]));

  const pendingPapers = isStudent
    ? papers.filter((p) => !subByPaperId.has(p.id) && !(isSubmissionLinkPaper(p) && isDeadlinePassed(p)))
    : [];
  const completedCount = isStudent ? papers.filter((p) => subByPaperId.has(p.id)).length : 0;
  const gradedSubs = mySubmissions.filter((s) => s.marks !== null && s.marks !== undefined);
  const gradedPcts = gradedSubs.map((s) => {
    const p = papers.find((item) => item.id === s.paperId);
    const total = p?.totalMarks || 100;
    return Math.min(100, Math.max(0, Math.round((Number(s.marks) / total) * 100)));
  });
  const avgPct =
    gradedPcts.length > 0
      ? Math.round(gradedPcts.reduce((a, b) => a + b, 0) / gradedPcts.length)
      : null;
  const bestPct = gradedPcts.length > 0 ? Math.max(...gradedPcts) : null;

  // Find nearest upcoming pending paper/submission link for Student Spotlight
  const nextUpPaper = isStudent && pendingPapers.length > 0
    ? [...pendingPapers].sort((a, b) => {
        const aTime = a.dueDateUtc ? new Date(a.dueDateUtc).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.dueDateUtc ? new Date(b.dueDateUtc).getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      })[0]
    : null;

  // Teacher KPI metrics
  const teacherNeedsGrading = !isStudent
    ? submissions.filter((s) => s.marks === null || s.marks === undefined).length
    : 0;
  const teacherGradedCount = !isStudent
    ? submissions.filter((s) => s.marks !== null && s.marks !== undefined).length
    : 0;

  const sectionPapers =
    selectedSection === 'ALL'
      ? papers
      : papers.filter((p) => getPaperSection(p) === selectedSection);

  const filteredPapers = isStudent
    ? sectionPapers.filter((p) => {
        const sub = subByPaperId.get(p.id);
        if (statusFilter === 'TODO') return !sub;
        if (statusFilter === 'SUBMITTED') return Boolean(sub);
        if (statusFilter === 'GRADED') return Boolean(sub && sub.marks !== null && sub.marks !== undefined);
        return true;
      })
    : sectionPapers;

  const activeSectionLabel =
    selectedSection === 'ALL'
      ? t.courses.allSectionTitle
      : t.sections.items[selectedSection] || selectedSection;

  const ActiveHeaderIcon =
    selectedSection === 'ALL'
      ? LayoutGrid
      : SECTION_STYLES[selectedSection]?.Icon || BookOpen;

  return (
    <div className="space-y-6">
      {/* Personal Academic Hero Banner (Deep Royal Indigo -> Cobalt -> Teal Gradient) */}
      <div className="relative rounded-3xl bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#0f766e] p-6 sm:p-7 text-white overflow-hidden shadow-xl shadow-indigo-950/15 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
        <div className="absolute -right-14 -top-14 w-64 h-64 rounded-full bg-sky-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -bottom-16 w-56 h-56 rounded-full bg-indigo-400/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex-1 min-w-0 space-y-2">
          <div className="inline-flex items-center space-x-2 text-[10px] font-black uppercase tracking-widest bg-white/12 backdrop-blur-sm border border-white/15 text-sky-200 px-3 py-1 rounded-full">
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span>{t.common.courseFullTitle}</span>
          </div>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight leading-tight">
            {isStudent ? t.dashboard.welcomeBack(firstName) : t.dashboard.teacherWelcome(firstName)}
          </h2>
          <p className="text-xs sm:text-sm text-blue-100/90 max-w-2xl leading-relaxed font-normal">
            {isStudent ? t.dashboard.studentSubtitle : t.dashboard.teacherSubtitle}
          </p>
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full lg:w-auto">
          {isStudent ? (
            /* A/L Exam Countdown Card */
            <div className="flex items-center justify-between sm:justify-start gap-4 bg-white/12 backdrop-blur-md border border-white/20 rounded-2xl px-4 py-3 shadow-sm">
              <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div className="text-left">
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-200 block">
                  {t.dashboard.examCountdownLabel(alCountdown.targetYear)}
                </span>
                <span className="text-xl font-black font-mono text-white leading-tight block">
                  {t.dashboard.daysLeft(alCountdown.daysLeft)}
                </span>
                <span className="text-[10px] text-blue-100/80 block">{t.dashboard.startsOn(formattedExamStart)}</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onOpenAddPaperModal('SUBMISSION_LINK')}
                className="flex items-center justify-center space-x-2 px-4 py-2.5 rounded-full bg-teal-500 hover:bg-teal-400 text-white font-black text-xs sm:text-sm transition shrink-0 shadow-md cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                <span>{t.courses.openSubmissionLinkBtn}</span>
              </button>
              <button
                onClick={() => onOpenAddPaperModal('TIMED_EXAM')}
                className="flex items-center justify-center space-x-2 px-5 py-2.5 rounded-full bg-white hover:bg-indigo-50 text-indigo-700 font-black text-xs sm:text-sm transition shrink-0 shadow-md cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{t.courses.addExamPaperBtn}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4 KPI Stat Cards */}
      {isStudent ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-2 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{t.dashboard.statPending}</span>
              <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">{pendingPapers.length}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{t.dashboard.statPendingSub(pendingPapers.length)}</div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-2 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{t.dashboard.statCompleted}</span>
              <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckSquare className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">{completedCount}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{t.dashboard.statCompletedSub(completedCount, papers.length)}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenProgress?.()}
            className="text-left bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-600 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-2 transition cursor-pointer group"
          >
            <div className="flex items-center justify-between w-full">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">{t.dashboard.statAverage}</span>
              <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400">{avgPct !== null ? `${avgPct}%` : '-'}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{t.dashboard.statAverageSub(gradedPcts.length)}</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenProgress?.()}
            className="text-left bg-white dark:bg-slate-900 hover:border-teal-400 dark:hover:border-teal-600 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-2 transition cursor-pointer group"
          >
            <div className="flex items-center justify-between w-full">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition">{t.dashboard.statBest}</span>
              <span className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Award className="w-4 h-4" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-black font-mono text-teal-600 dark:text-teal-400">{bestPct !== null ? `${bestPct}%` : '-'}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{t.dashboard.statBestSub}</div>
            </div>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{t.dashboard.teacherStatPapers}</div>
              <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-0.5">{papers.length}</div>
            </div>
            <span className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{t.dashboard.teacherStatStudents}</div>
              <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-0.5">{students.length}</div>
            </div>
            <span className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{t.dashboard.teacherStatNeedsGrade}</div>
              <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-0.5">{teacherNeedsGrading}</div>
            </div>
            <span className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{t.dashboard.teacherStatGraded}</div>
              <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">{teacherGradedCount}</div>
            </div>
            <span className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </span>
          </div>
        </div>
      )}

      {/* Student Next Deadline Spotlight Strip */}
      {isStudent && nextUpPaper && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-indigo-200/80 dark:border-indigo-800/70 p-4 sm:px-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-3.5 min-w-0">
            <span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isSubmissionLinkPaper(nextUpPaper)
                ? 'bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 border border-teal-200 dark:border-teal-800'
                : 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800'
            }`}>
              {isSubmissionLinkPaper(nextUpPaper) ? <UploadCloud className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
            </span>
            <div className="min-w-0">
              <div className="flex items-center space-x-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  {t.dashboard.nextUpBadge}
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {t.courses.dueLabel} {nextUpPaper.dueDate}
                </span>
              </div>
              <div className="font-extrabold text-sm text-slate-900 dark:text-white truncate mt-1">
                {nextUpPaper.title}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectPaper(nextUpPaper.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold text-white transition shadow-sm flex items-center space-x-1.5 shrink-0 cursor-pointer ${
              isSubmissionLinkPaper(nextUpPaper)
                ? 'bg-teal-600 hover:bg-teal-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            <span>{isSubmissionLinkPaper(nextUpPaper) ? t.dashboard.nextUpCtaUpload : t.dashboard.nextUpCtaExam}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sidebar + Papers Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Class Sections + Teacher Storage Indicator */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
        <aside className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
          <div className="p-4 sm:px-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between">
            <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center space-x-2.5">
              <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </span>
              <span>{t.sections.sidebarTitle}</span>
            </h3>
            <span className="text-[11px] font-black font-mono px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-[#4f46e5] dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-800/70">
              {PAPER_SECTIONS.length}
            </span>
          </div>

          <nav
            className="p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5"
            aria-label={t.sections.sidebarTitle}
          >
            {/* All Sections */}
            <button
              type="button"
              onClick={() => onSelectSection('ALL')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-bold transition border text-left col-span-2 sm:col-span-3 lg:col-span-1 cursor-pointer ${
                selectedSection === 'ALL'
                  ? 'bg-[#4f46e5] text-white border-transparent shadow-md shadow-indigo-500/20'
                  : 'text-slate-600 dark:text-slate-300 border-transparent hover:bg-indigo-50/60 dark:bg-indigo-950/40 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center space-x-2.5 min-w-0">
                <LayoutGrid
                  className={`w-4 h-4 shrink-0 ${
                    selectedSection === 'ALL' ? 'text-white' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{t.sections.allSections}</span>
              </span>
              <span
                className={`ml-2 px-2 py-0.5 rounded-full font-mono text-[11px] shrink-0 ${
                  selectedSection === 'ALL'
                    ? 'bg-white/25 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {papers.length}
              </span>
            </button>

            <div className="hidden lg:block my-1.5 border-t border-slate-100 dark:border-slate-800" />

            {/* 6 Individual Sections */}
            {PAPER_SECTIONS.map((sec) => {
              const count = papers.filter((p) => getPaperSection(p) === sec).length;
              const isSelected = selectedSection === sec;
              const IconComp = SECTION_STYLES[sec]?.Icon || FileText;
              const label = t.sections.items[sec] || sec;

              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onSelectSection(sec)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-bold transition border text-left cursor-pointer ${
                    isSelected
                      ? 'bg-[#4f46e5] text-white border-transparent shadow-md shadow-indigo-500/20'
                      : 'text-slate-600 dark:text-slate-300 border-transparent hover:bg-indigo-50/60 dark:bg-indigo-950/40 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center space-x-2.5 min-w-0">
                    <IconComp
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-white' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{label}</span>
                  </span>
                  <span
                    className={`ml-2 px-2 py-0.5 rounded-full font-mono text-[11px] shrink-0 ${
                      isSelected
                        ? 'bg-white/25 text-white'
                        : count > 0
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-[#4f46e5] dark:text-indigo-400'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Teacher-only A/L Exam Countdown Management Card */}
        {currentUser.role === 'teacher' && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
            <div className="p-4 sm:px-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 flex items-center justify-between gap-2">
              <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center space-x-2.5">
                <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </span>
                <span>{t.examDateModal.cardTitle}</span>
              </h3>
              <button
                type="button"
                onClick={() => onOpenEditExamDate?.()}
                className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-600 text-indigo-700 dark:text-indigo-300 hover:text-white border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold transition cursor-pointer shrink-0"
              >
                {t.examDateModal.editBtn}
              </button>
            </div>
            <div className="p-4 sm:px-5 space-y-2 text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {t.dashboard.examCountdownLabel(alCountdown.targetYear)}
                </span>
                <span className="font-black font-mono text-base text-slate-900 dark:text-white">
                  {t.dashboard.daysLeft(alCountdown.daysLeft)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                {t.dashboard.startsOn(formattedExamStart)}
              </div>
            </div>
          </div>
        )}

        {/* Teacher-only Database Storage Usage Card */}
        {currentUser.role === 'teacher' && storageSummary && (() => {
          const pct = Number(storageSummary.usedPercent || 0);
          const barClass =
            pct >= 90
              ? 'bg-red-500'
              : pct >= 70
              ? 'bg-amber-500'
              : 'bg-emerald-500';
          const badgeClass =
            pct >= 90
              ? 'bg-red-50 text-red-700 border-red-200'
              : pct >= 70
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200';

          return (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.03)] overflow-hidden">
              <div className="p-4 sm:px-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 flex items-center justify-between gap-2">
                <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center space-x-2.5">
                  <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 text-[#4f46e5] dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <HardDrive className="w-4 h-4" />
                  </span>
                  <span>{t.storage.title}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onRefreshStorage?.()}
                  title={t.storage.refreshTitle}
                  className="p-1.5 rounded-full hover:bg-indigo-100/70 dark:bg-indigo-900/50 text-slate-500 dark:text-slate-400 hover:text-[#4f46e5] transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-4 sm:px-5 space-y-3 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-black font-mono text-slate-900 dark:text-white text-sm">
                    {t.storage.usedOf(storageSummary.usedMb, storageSummary.limitMb)}
                  </span>
                  <span className={`text-[11px] font-black font-mono px-2.5 py-0.5 rounded-full border ${badgeClass}`}>
                    {pct}%
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                    style={{ width: `${Math.min(100, Math.max(pct, storageSummary.totalFiles > 0 ? 2 : 0))}%` }}
                  />
                </div>

                {/* Breakdown: Papers vs Student Answers */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800">
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{t.storage.papersLabel}</div>
                    <div className="font-black font-mono text-slate-900 dark:text-white mt-0.5">{storageSummary.papersMb} MB</div>
                    <div className="text-[10px] text-slate-400">{t.storage.filesCount(storageSummary.papersCount)}</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800">
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{t.storage.answersLabel}</div>
                    <div className="font-black font-mono text-slate-900 dark:text-white mt-0.5">{storageSummary.submissionsMb} MB</div>
                    <div className="text-[10px] text-slate-400">{t.storage.filesCount(storageSummary.submissionsCount)}</div>
                  </div>
                </div>

                {pct >= 85 ? (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-700 font-semibold leading-snug">
                    {t.storage.warningNearFull}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {t.storage.hintDeleteFrees}
                  </p>
                )}
              </div>
            </div>
          );
        })()}
        </div>

        {/* Right Content: Filtered Papers Table */}
        <section className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-colors">
          <div className="p-4 sm:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white flex items-center space-x-2.5">
                <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <ActiveHeaderIcon className="w-4 h-4" />
                </span>
                <span>{activeSectionLabel}</span>
              </h3>
              <span className="text-xs text-indigo-600 dark:text-indigo-400 font-black font-mono px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800">
                {t.courses.papersActive(filteredPapers.length)}
              </span>
            </div>

            {/* Student Status Filter Pills (All | To Do | Submitted | Graded) */}
            {isStudent && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { key: 'ALL', label: t.dashboard.filterAll },
                  { key: 'TODO', label: t.dashboard.filterTodo },
                  { key: 'SUBMITTED', label: t.dashboard.filterSubmitted },
                  { key: 'GRADED', label: t.dashboard.filterGraded },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                      statusFilter === tab.key
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredPapers.length === 0 ? (
            <div className="p-12 md:p-16 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 text-[#4f46e5] dark:text-indigo-400 mx-auto flex items-center justify-center shadow-xs">
                <ActiveHeaderIcon className="w-7 h-7" />
              </div>
              <div>
                <h4 className="font-black text-base text-slate-900 dark:text-white">
                  {selectedSection === 'ALL'
                    ? t.courses.emptyTitle
                    : t.courses.emptyInSectionTitle(activeSectionLabel)}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
                  {selectedSection === 'ALL'
                    ? currentUser.role === 'teacher'
                      ? t.courses.emptyTeacherDesc
                      : t.courses.emptyStudentDesc
                    : currentUser.role === 'teacher'
                    ? t.courses.emptyInSectionTeacherDesc(activeSectionLabel)
                    : t.courses.emptyInSectionStudentDesc(activeSectionLabel)}
                </p>
              </div>
              {currentUser.role === 'teacher' && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 mt-2">
                  <button
                    onClick={() => onOpenAddPaperModal('SUBMISSION_LINK')}
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition shadow-md shadow-teal-500/20 cursor-pointer"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>{t.courses.openSubmissionLinkBtn}</span>
                  </button>
                  <button
                    onClick={() => onOpenAddPaperModal('TIMED_EXAM')}
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold text-xs transition shadow-md shadow-indigo-500/25 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>{t.courses.addModelPaperBtn}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredPapers.map((paper) => {
                const studentSub = submissions.find(
                  (s) => s.paperId === paper.id && s.studentIndex === currentUser.indexNo
                );
                const secKey = getPaperSection(paper);
                const secBadgeStyle =
                  SECTION_STYLES[secKey]?.badgeClass ||
                  'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
                const secLabel = t.sections.items[secKey] || secKey;
                const visInfo = currentUser.role === 'teacher' ? getVisibilityDisplay(paper, students, t) : null;
                const isSubLink = isSubmissionLinkPaper(paper);
                const linkClosed = isSubLink && isDeadlinePassed(paper);

                return (
                  <div
                    key={paper.id}
                    className="p-5 md:px-6 hover:bg-indigo-50/40 dark:bg-slate-800/50 transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4 group"
                  >
                    <div
                      className="flex items-start space-x-3.5 cursor-pointer flex-1 min-w-0"
                      onClick={() => onSelectPaper(paper.id)}
                    >
                      <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-all ${
                        isSubLink
                          ? 'bg-teal-50 border-teal-200/80 text-teal-600 group-hover:bg-teal-600 group-hover:text-white'
                          : 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200/80 dark:border-indigo-800/70 text-[#4f46e5] dark:text-indigo-400 group-hover:bg-[#4f46e5] group-hover:text-white'
                      }`}>
                        {isSubLink ? <UploadCloud className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-[#4f46e5] transition-colors flex items-center gap-2 flex-wrap">
                          <span>{paper.title}</span>
                          <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {paper.code}
                          </span>
                          {isSubLink && (
                            <span className="inline-flex items-center space-x-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                              <UploadCloud className="w-3 h-3 shrink-0" />
                              <span>{t.courses.submissionLinkBadge}</span>
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${secBadgeStyle}`}
                          >
                            {secLabel}
                          </span>
                          {visInfo && (
                            <span
                              title={visInfo.fullNames.length > 0 ? visInfo.fullNames.join(', ') : visInfo.label}
                              onClick={(e) => {
                                e.stopPropagation();
                                onManageAccess?.(paper);
                              }}
                              className={`inline-flex items-center space-x-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full border transition ${
                                visInfo.isSelected
                                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-[#4f46e5] dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:bg-indigo-900/50'
                                  : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {visInfo.isSelected ? (
                                <UserCheck className="w-3 h-3 shrink-0" />
                              ) : (
                                <Users className="w-3 h-3 shrink-0" />
                              )}
                              <span>{visInfo.label}</span>
                            </span>
                          )}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                          {paper.instructions}
                        </p>
                        <div className="flex items-center space-x-3 text-[11px] text-slate-500 dark:text-slate-400 mt-2 flex-wrap gap-y-1">
                          {!isSubLink && (
                            <>
                              <span>
                                {t.courses.durationLabel}{' '}
                                <b className="text-slate-900 dark:text-white font-mono">
                                  {t.common.minsUnit(paper.durationMinutes)}
                                </b>
                              </span>
                              <span className="text-slate-300">&bull;</span>
                              <span>
                                {t.courses.graceLabel}{' '}
                                <b className="text-slate-900 dark:text-white font-mono">
                                  +{t.common.minsUnit(paper.gracePeriodMinutes)}
                                </b>
                              </span>
                              <span className="text-slate-300">&bull;</span>
                            </>
                          )}
                          <span>
                            {t.courses.dueLabel} <b className={linkClosed ? 'text-red-600' : 'text-slate-800 dark:text-slate-100'}>{paper.dueDate}</b>
                          </span>
                          {linkClosed && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                              {t.courses.deadlineClosedBadge}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2.5 self-end md:self-center shrink-0">
                      {currentUser.role === 'student' ? (
                        studentSub ? (
                          <button
                            onClick={() => onSelectPaper(paper.id)}
                            className="text-xs font-bold px-4 py-2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition font-mono cursor-pointer"
                          >
                            {studentSub.marks !== null
                              ? t.courses.gradedBadge(studentSub.marks, paper.totalMarks)
                              : t.courses.submittedBadge}
                          </button>
                        ) : isSubLink ? (
                          <button
                            onClick={() => onSelectPaper(paper.id)}
                            className={`text-xs font-bold px-4 py-2 rounded-full transition flex items-center space-x-1.5 cursor-pointer ${
                              linkClosed
                                ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                                : 'bg-teal-600 hover:bg-teal-700 text-white shadow-md shadow-teal-500/20'
                            }`}
                          >
                            <UploadCloud className="w-3.5 h-3.5" />
                            <span>{linkClosed ? t.courses.deadlineClosedBadge : t.courses.uploadAnswersBtn}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            onClick={() => onSelectPaper(paper.id)}
                            className="text-xs font-bold px-4 py-2 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white transition shadow-md shadow-indigo-500/20 flex items-center space-x-1.5 cursor-pointer"
                          >
                            <span>{t.courses.startExamBtn}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )
                      ) : (
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onManageAccess?.(paper);
                            }}
                            title={t.courses.manageAccessTitle}
                            className="inline-flex items-center space-x-1 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-2 rounded-full border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5 text-[#4f46e5] dark:text-indigo-400" />
                            <span>{t.courses.manageAccessBtn}</span>
                          </button>
                          <button
                            onClick={() => onOpenGrading(paper.id)}
                            className="text-xs font-bold text-[#4f46e5] dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-[#4f46e5] hover:text-white px-4 py-2 rounded-full border border-indigo-200 dark:border-indigo-800 transition cursor-pointer"
                          >
                            {t.courses.submissionsAndGradeBtn}
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeletePaper(paper.id);
                            }}
                            title={t.courses.deletePaperTitle}
                            className="p-2 rounded-full text-rose-500 hover:bg-rose-50 transition border border-transparent hover:border-rose-200 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 3. MOODLE EXAM ASSIGNMENT VIEW (Strict Anti-Leak Timer + Unlocked Paper & Upload)
// ---------------------------------------------------------------------------------
function MoodleExamAssignmentView({ 
  paper, 
  currentUser, 
  submission, 
  students = [],
  activeSession, 
  t,
  lang,
  onNotify,
  onRequestStartExam, 
  onManageAccess,
  onSubmitAnswer, 
  onCancelExam,
  onViewAllSubmissions, 
  onBack 
}) {
  const isSubLink = isSubmissionLinkPaper(paper);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const deadlinePassed = isSubLink && isDeadlinePassed(paper, nowMs);
  const deadlineCountdownText = isSubLink ? formatDeadlineCountdown(paper.dueDateUtc, nowMs, t) : null;

  // Live Timer States (for Timed Exam Papers)
  const [writingSecondsLeft, setWritingSecondsLeft] = useState(0);
  const [hardSecondsLeft, setHardSecondsLeft] = useState(0);
  const [isWritingOver, setIsWritingOver] = useState(false);
  const [isHardExpired, setIsHardExpired] = useState(false);

  // File Upload state (Single PDF/Doc vs Multi Photos)
  const [uploadMode, setUploadMode] = useState('PDF');
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedImages, setSelectedImages] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');

  // Keep deadline countdown fresh for Submission Links
  useEffect(() => {
    if (!isSubLink) return;
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, [isSubLink, paper.dueDateUtc]);

  // Countdown Interval
  useEffect(() => {
    if (!activeSession) return;

    const tick = () => {
      const now = new Date().getTime();
      const writingDeadline = new Date(activeSession.writingEndsAt).getTime();
      const hardDeadline = new Date(activeSession.hardCutoffAt).getTime();

      const writeDiff = Math.max(0, Math.floor((writingDeadline - now) / 1000));
      const hardDiff = Math.max(0, Math.floor((hardDeadline - now) / 1000));

      setWritingSecondsLeft(writeDiff);
      setHardSecondsLeft(hardDiff);

      if (writeDiff <= 0) {
        setIsWritingOver(true);
      }
      if (hardDiff <= 0) {
        setIsHardExpired(true);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [activeSession]);

  const formatTime = (totalSeconds) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // Upload Handlers (with 35 MB file size validation)
  const handlePdfChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      onNotify(t.toasts.fileTooLarge, 'error');
      e.target.value = '';
      return;
    }
    setSelectedFile({
      rawFile: file,
      name: file.name,
      size: (file.size / (1024 * 1024)).toFixed(2) + ' MB'
    });
  };

  const handleImagesChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const oversized = files.find(f => f.size > MAX_UPLOAD_BYTES);
    if (oversized) {
      onNotify(t.toasts.fileTooLarge, 'error');
      e.target.value = '';
      return;
    }
    const formatted = files.map((f, idx) => ({
      id: 'img-' + Date.now() + '-' + idx,
      rawFile: f,
      name: f.name,
      sizeMb: (f.size / (1024 * 1024)).toFixed(2)
    }));
    setSelectedImages(prev => [...prev, ...formatted]);
    e.target.value = '';
  };

  const removeImage = (id) => {
    setSelectedImages(prev => prev.filter(img => img.id !== id));
  };

  const triggerSubmit = async () => {
    setIsSubmitting(true);
    setUploadProgressText(t.assignment.uploadingAnswer);
    try {
      if (uploadMode === 'PDF') {
        if (!selectedFile?.rawFile) {
          throw new Error('No PDF selected');
        }
        const uploadRes = await api.uploadFile(selectedFile.rawFile, 'submissions');
        await onSubmitAnswer({
          paperId: paper.id,
          isSubmissionLink: isSubLink,
          fileName: uploadRes.fileName || selectedFile.name,
          filePath: uploadRes.fileUrl,
          fileSizeMb: uploadRes.fileSizeMb || selectedFile.size,
          filesCount: 1
        });
      } else {
        if (selectedImages.length === 0) {
          throw new Error('No photos selected');
        }
        const uploadedIds = [];
        for (let i = 0; i < selectedImages.length; i++) {
          setUploadProgressText(t.assignment.uploadingPageProgress(i + 1, selectedImages.length));
          const img = selectedImages[i];
          const uploadRes = await api.uploadFile(img.rawFile, 'submissions');
          const fileId = (uploadRes.fileUrl || '').split('/api/files/')[1]?.split('?')[0];
          if (!fileId) {
            throw new Error('Could not save uploaded page image');
          }
          uploadedIds.push(fileId);
        }
        const totalMb = selectedImages.reduce((sum, img) => sum + parseFloat(img.sizeMb), 0).toFixed(2);
        const galleryUrl = `/api/files/gallery?ids=${uploadedIds.map(encodeURIComponent).join(',')}`;
        await onSubmitAnswer({
          paperId: paper.id,
          isSubmissionLink: isSubLink,
          fileName: `Answer_Sheets (${selectedImages.length} Pages)`,
          filePath: galleryUrl,
          fileSizeMb: `${totalMb} MB`,
          filesCount: selectedImages.length
        });
      }
      setSelectedFile(null);
      setSelectedImages([]);
    } catch (err) {
      onNotify(t.toasts.uploadFailed(translateBackendError(err.message, lang, err.message)), 'error');
    } finally {
      setIsSubmitting(false);
      setUploadProgressText('');
    }
  };

  const canSubmit = uploadMode === 'PDF' ? !!selectedFile : selectedImages.length > 0;

  return (
    <div className="space-y-5">
      {/* Breadcrumbs */}
      <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
        <div className="flex items-center space-x-2 flex-wrap">
          <button onClick={onBack} className="hover:text-[#4f46e5] transition cursor-pointer">{t.common.courseFullTitle}</button>
          <span className="text-slate-300">&gt;</span>
          <button onClick={onBack} className="hover:text-[#4f46e5] transition font-mono">{paper.code}</button>
          <span className="text-slate-300">&gt;</span>
          <span className="text-slate-900 dark:text-white font-extrabold">{paper.title}</span>
        </div>

        <button onClick={onBack} className="text-[#4f46e5] dark:text-indigo-400 hover:underline flex items-center space-x-1 cursor-pointer">
          <span>&larr; {t.assignment.backToPapers}</span>
        </button>
      </div>

      {/* Header */}
      <div className="flex items-center space-x-3 pt-1">
        <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
          isSubLink
            ? 'bg-teal-50 border-teal-200/80 text-teal-600'
            : 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200/80 dark:border-indigo-800/70 text-[#4f46e5] dark:text-indigo-400'
        }`}>
          {isSubLink ? <UploadCloud className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
        </div>
        <div className="min-w-0">
          {isSubLink && (
            <span className="inline-flex items-center space-x-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 mb-1">
              <span>{t.courses.submissionLinkBadge}</span>
            </span>
          )}
          <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {paper.title}
          </h1>
        </div>
      </div>

      {/* ACTIVE EXAM RUNNING: Sticky Countdown Header */}
      {activeSession && (
        <div className={`p-4 md:p-5 rounded-3xl border transition-all shadow-lg ${
          isHardExpired
            ? 'bg-red-50 border-red-200 text-red-900'
            : isWritingOver
            ? 'bg-amber-50 border-amber-300 text-amber-950 animate-pulse shadow-amber-500/15'
            : 'bg-gradient-to-r from-[#111827] to-[#1e293b] border-[#4f46e5]/60 text-white shadow-indigo-500/10'
        }`}>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-3.5 w-full sm:w-auto">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                isHardExpired 
                  ? 'bg-red-100 border-red-200 text-red-600' 
                  : isWritingOver 
                  ? 'bg-amber-100 border-amber-300 text-amber-700' 
                  : 'bg-[#4f46e5] border-[#4f46e5] text-white shadow-md shadow-indigo-500/30'
              }`}>
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <span className={`text-[11px] font-bold uppercase tracking-wider block ${
                  isHardExpired ? 'text-red-600' : isWritingOver ? 'text-amber-700' : 'text-slate-300'
                }`}>
                  {isHardExpired 
                    ? t.assignment.statusTerminated
                    : isWritingOver 
                    ? t.assignment.statusGrace
                    : t.assignment.statusWriting}
                </span>
                <span className={`text-2xl md:text-3xl font-black font-mono tracking-tight ${
                  isHardExpired ? 'text-red-700' : isWritingOver ? 'text-amber-900' : 'text-white'
                }`}>
                  {isWritingOver ? formatTime(hardSecondsLeft) : formatTime(writingSecondsLeft)}
                </span>
              </div>
            </div>

            <div className="flex items-center space-x-3 text-xs">
              <span className={`px-3 py-1 rounded-full font-mono font-bold text-xs ${
                activeSession.tabSwitches > 0 
                  ? 'bg-red-100 border border-red-200 text-red-700' 
                  : isHardExpired || isWritingOver
                  ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  : 'bg-white/10 border border-white/15 text-slate-200'
              }`}>
                {t.assignment.tabSwitches(activeSession.tabSwitches || 0)}
              </span>

              <button
                onClick={onCancelExam}
                className={`hover:underline text-xs font-bold cursor-pointer ${
                  isHardExpired || isWritingOver ? 'text-red-600' : 'text-sky-300 hover:text-sky-200'
                }`}
              >
                {t.assignment.abandonExam}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-6 md:p-8 space-y-6">
        
        {/* Meta Info */}
        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-2 pb-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <b className="text-slate-700 dark:text-slate-300">{t.sections.sectionLabel}</b>{' '}
            <span className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
              SECTION_STYLES[getPaperSection(paper)]?.badgeClass || 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}>
              {t.sections.items[getPaperSection(paper)] || getPaperSection(paper)}
            </span>
          </div>
          <div><b className="text-slate-700 dark:text-slate-300">{t.assignment.openedLabel}</b> <span className="text-slate-900 dark:text-white font-medium">{paper.openedDate}</span></div>
          <div><b className="text-slate-700 dark:text-slate-300">{t.assignment.dueLabel}</b> <span className={`font-medium ${deadlinePassed ? 'text-red-600 font-bold' : 'text-slate-900 dark:text-white'}`}>{paper.dueDate}</span></div>
          {!isSubLink && (
            <div className="text-[#4f46e5] dark:text-indigo-400">
              <b>{t.assignment.strictTimeLabel}</b> <span className="font-mono font-bold text-slate-900 dark:text-white">{t.assignment.strictTimeValue(paper.durationMinutes, paper.gracePeriodMinutes)}</span>
            </div>
          )}
        </div>

        {/* Instructions */}
        <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/70 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700/80">
          {paper.instructions}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* CASE 1: TEACHER VIEW -> Shows Grading Summary Block           */}
        {/* ------------------------------------------------------------- */}
        {currentUser.role === 'teacher' ? (
          (() => {
            const visInfo = getVisibilityDisplay(paper, students, t);
            return (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <h3 className="font-black text-base text-slate-900 dark:text-white tracking-tight">{t.assignment.gradingSummaryTitle}</h3>
                
                <div className="border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden text-xs">
                  <div className="grid grid-cols-2 p-3.5 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 items-start gap-2">
                    <span className="font-bold text-slate-500 dark:text-slate-400">{t.visibility.assignedLabel}</span>
                    <div className="space-y-1.5">
                      <span className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        visInfo.isSelected
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-[#4f46e5] dark:text-indigo-400 border-indigo-200 dark:border-indigo-800'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}>
                        {visInfo.isSelected ? <UserCheck className="w-3 h-3" /> : <Users className="w-3 h-3" />}
                        <span>{visInfo.isSelected ? t.visibility.badgeSelectedCount(visInfo.count) : t.visibility.badgeAll}</span>
                      </span>
                      {visInfo.isSelected && visInfo.fullNames.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {visInfo.fullNames.map((n, idx) => (
                            <span key={idx} className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                              {n}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 p-3.5 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-slate-500 dark:text-slate-400">
                      {isSubLink ? t.submissionLink.typeRowLabel : t.assignment.submittedLabel}
                    </span>
                    <span className={`font-bold ${isSubLink ? 'text-teal-700' : 'text-emerald-600 font-mono'}`}>
                      {isSubLink ? t.submissionLink.typeRowValue : t.assignment.submittedValue}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 p-3.5 bg-slate-50/80 dark:bg-slate-800/60">
                    <span className="font-bold text-slate-500 dark:text-slate-400">
                      {isSubLink ? t.submissionLink.deadlineRowLabel : t.assignment.questionPaperPdfLabel}
                    </span>
                    {isSubLink ? (
                      <span className={`font-bold ${deadlinePassed ? 'text-red-600' : 'text-slate-900 dark:text-white'}`}>
                        {paper.dueDate}
                        {deadlineCountdownText && (
                          <span className="ml-2 text-[11px] font-mono px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                            {deadlineCountdownText}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="font-bold text-[#4f46e5] dark:text-indigo-400 font-mono">{paper.pdfFileName}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center flex-wrap gap-2.5 pt-2">
                  <button
                    onClick={onViewAllSubmissions}
                    className="px-5 py-2.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold text-xs transition shadow-md shadow-indigo-500/20 cursor-pointer"
                  >
                    {t.assignment.viewAllSubmissionsBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onManageAccess?.(paper)}
                    className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-[#4f46e5] dark:text-indigo-400" />
                    <span>{isSubLink ? t.visibility.editAccessAndDeadlineBtn : t.visibility.editAccessBtn}</span>
                  </button>
                </div>
              </div>
            );
          })()
        ) : (
          /* ------------------------------------------------------------- */
          /* CASE 2: STUDENT VIEW                                          */
          /* ------------------------------------------------------------- */
          <div className="space-y-6 pt-2">
            
            {/* 2-SUBMISSION-LINK: DIRECT HOMEWORK / TASK UPLOAD (No Teacher PDF, No Timed Lock) */}
            {isSubLink && (
              <div className="space-y-5">
                {/* Deadline Banner */}
                <div className={`p-5 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  deadlinePassed
                    ? 'bg-red-50/80 border-red-200 text-red-900'
                    : 'bg-gradient-to-r from-teal-50/80 to-emerald-50/60 border-teal-200 text-slate-900 dark:text-white'
                }`}>
                  <div className="flex items-start space-x-3.5">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
                      deadlinePassed ? 'bg-red-600 text-white' : 'bg-teal-600 text-white'
                    }`}>
                      {deadlinePassed ? <Lock className="w-5 h-5" /> : <UploadCloud className="w-5 h-5" />}
                    </div>
                    <div className="space-y-1">
                      <h3 className={`font-black text-base ${deadlinePassed ? 'text-red-800' : 'text-slate-900 dark:text-white'}`}>
                        {deadlinePassed ? t.submissionLink.bannerClosedTitle : t.submissionLink.bannerOpenTitle}
                      </h3>
                      <p className={`text-xs leading-relaxed ${deadlinePassed ? 'text-red-700' : 'text-slate-600 dark:text-slate-300'}`}>
                        {deadlinePassed ? t.submissionLink.bannerClosedDesc : t.submissionLink.bannerOpenDesc}
                      </p>
                    </div>
                  </div>

                  {!deadlinePassed && deadlineCountdownText && (
                    <span className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-teal-200 text-teal-700 font-black font-mono text-xs shrink-0 self-start sm:self-center shadow-xs">
                      <Clock className="w-3.5 h-3.5 text-teal-600" />
                      <span>{deadlineCountdownText}</span>
                    </span>
                  )}
                </div>

                {/* Upload Form (Open before deadline & not yet graded) */}
                {!deadlinePassed && !(submission && submission.marks !== null) ? (
                  <div className="border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 md:p-6 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                        <UploadCloud className="w-4 h-4 text-teal-600" />
                        <span>{t.assignment.answerSubmissionTitle}</span>
                      </h3>
                      {submission && (
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                          {t.submissionLink.alreadySubmittedNote}
                        </span>
                      )}
                    </div>

                    {/* Mode Selector */}
                    <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 gap-1">
                      <button
                        type="button"
                        onClick={() => setUploadMode('PDF')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          uploadMode === 'PDF'
                            ? 'bg-white dark:bg-slate-900 text-teal-700 shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        {t.submissionLink.modeSingleDoc}
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadMode('IMAGES')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          uploadMode === 'IMAGES'
                            ? 'bg-white dark:bg-slate-900 text-teal-700 shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        {t.assignment.modeMultiplePhotos}
                      </button>
                    </div>

                    {uploadMode === 'PDF' ? (
                      <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 rounded-2xl p-6 bg-white dark:bg-slate-900 text-center transition">
                        <input
                          type="file"
                          id="student-sublink-doc"
                          accept=".pdf,.doc,.docx,image/*"
                          onChange={handlePdfChange}
                          className="hidden"
                        />
                        <label htmlFor="student-sublink-doc" className="cursor-pointer flex flex-col items-center justify-center space-y-2.5">
                          <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200/80 text-teal-600 flex items-center justify-center shadow-xs">
                            <ArrowDown className="w-5 h-5 stroke-[2.5]" />
                          </div>
                          {selectedFile ? (
                            <div className="text-xs">
                              <span className="font-bold text-emerald-600 block font-mono">{selectedFile.name}</span>
                              <span className="text-slate-500 dark:text-slate-400">{selectedFile.size} &bull; {t.assignment.readyToSubmit}</span>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-600 dark:text-slate-300">
                              <span className="font-bold block text-slate-900 dark:text-white">{t.submissionLink.selectSingleDocTitle}</span>
                              <span className="text-[11px] text-slate-400">{t.submissionLink.selectSingleDocHint}</span>
                            </div>
                          )}
                        </label>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 rounded-2xl p-6 bg-white dark:bg-slate-900 text-center transition">
                          <input
                            type="file"
                            id="student-sublink-images"
                            multiple
                            accept="image/*"
                            onChange={handleImagesChange}
                            className="hidden"
                          />
                          <label htmlFor="student-sublink-images" className="cursor-pointer flex flex-col items-center justify-center space-y-2 text-xs">
                            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-200/80 text-teal-600 flex items-center justify-center">
                              <ArrowDown className="w-5 h-5" />
                            </div>
                            <span className="font-bold text-slate-900 dark:text-white">{t.assignment.selectMultiPhotosTitle}</span>
                            <span className="text-[11px] text-slate-400">{t.assignment.selectMultiPhotosHint}</span>
                          </label>
                        </div>

                        {selectedImages.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            {selectedImages.map((img, idx) => (
                              <div key={img.id} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                                <span className="truncate max-w-[100px] text-slate-700 dark:text-slate-300 font-mono">{t.assignment.pagePrefix(idx + 1)} {img.name}</span>
                                <button onClick={() => removeImage(img.id)} className="text-rose-500 p-1 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="pt-2">
                      <button
                        onClick={triggerSubmit}
                        disabled={!canSubmit || isSubmitting}
                        className={`px-6 py-2.5 rounded-full font-bold text-xs transition flex items-center space-x-2 ${
                          !canSubmit
                            ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                            : isSubmitting
                            ? 'bg-teal-700 text-white'
                            : 'bg-teal-600 hover:bg-teal-700 text-white shadow-md shadow-teal-500/25 cursor-pointer'
                        }`}
                      >
                        {isSubmitting ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>{uploadProgressText || t.assignment.uploadingAnswer}</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{submission ? t.submissionLink.replaceBtn : t.submissionLink.uploadBtn}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : submission && submission.marks !== null ? (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
                    {t.submissionLink.gradedLockedNote}
                  </div>
                ) : null}
              </div>
            )}

            {/* 2A: STUDENT HAS NOT STARTED EXAM YET (Timed Paper is LOCKED!) */}
            {!isSubLink && !activeSession && !submission && (
              <div className="p-6 rounded-3xl border border-indigo-200/90 dark:border-indigo-800/70 bg-gradient-to-b from-[#f8fafc] to-orange-50/50 space-y-4">
                <div className="flex items-start space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/25">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-black text-base text-slate-900 dark:text-white">
                      {t.assignment.lockedTitle}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {t.assignment.lockedDescBefore}
                      <b className="text-slate-900 dark:text-white">{t.assignment.lockedDescBtnName}</b>
                      {t.assignment.lockedDescMiddle}
                      <b className="font-mono text-[#4f46e5] dark:text-indigo-400">{t.assignment.lockedDescDuration(paper.durationMinutes)}</b>
                      {t.assignment.lockedDescAfter}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-between flex-wrap gap-3">
                  <span className="text-xs font-bold text-[#4f46e5] dark:text-indigo-400 font-mono bg-white dark:bg-slate-900 px-3 py-1 rounded-full border border-indigo-200/80 dark:border-indigo-800/70">
                    {t.assignment.lockedDurationSummary(paper.durationMinutes, paper.gracePeriodMinutes)}
                  </span>

                  <button
                    onClick={onRequestStartExam}
                    className="px-6 py-2.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold text-xs shadow-md shadow-indigo-500/25 flex items-center space-x-2 transition cursor-pointer"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>{t.assignment.startExamViewPaperBtn}</span>
                  </button>
                </div>
              </div>
            )}

            {/* 2B: STUDENT IS ACTIVELY WRITING EXAM (Timed Paper is UNLOCKED & Timer is Running) */}
            {!isSubLink && activeSession && (
              <div className="space-y-6 border-t border-slate-100 dark:border-slate-800 pt-5">
                {/* Unlocked Paper Viewer Header */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-indigo-200/70 dark:border-indigo-800/60 text-xs flex-wrap gap-2">
                  <div className="flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-[#4f46e5] dark:text-indigo-400" />
                    <span className="font-bold text-slate-900 dark:text-white">
                      {t.assignment.unlockedPdfTitle}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => window.open(paper.pdfUrl, '_blank')}
                      className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t.assignment.openInNewTab}</span>
                    </button>
                    <a
                      href={`${paper.pdfUrl}${paper.pdfUrl?.includes('/api/files/') ? '?download=true' : ''}`}
                      download={paper.pdfFileName || 'question-paper.pdf'}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:bg-indigo-950/60 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-[#4f46e5] text-xs font-bold transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.common.download}</span>
                    </a>
                  </div>
                </div>

                {/* Embedded PDF Viewer */}
                <div className="w-full h-[580px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden shadow-inner">
                  <iframe
                    src={`${paper.pdfUrl}#toolbar=1`}
                    title="Question Paper PDF"
                    className="w-full h-full border-0"
                  />
                </div>

                {/* Answer Upload Box */}
                <div className="border border-slate-100 dark:border-slate-800 rounded-3xl p-5 md:p-6 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                      <UploadCloud className="w-4 h-4 text-[#4f46e5] dark:text-indigo-400" />
                      <span>{t.assignment.answerSubmissionTitle}</span>
                    </h3>
                  </div>

                  {/* Mode Selector */}
                  <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 gap-1">
                    <button
                      type="button"
                      onClick={() => setUploadMode('PDF')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        uploadMode === 'PDF' 
                          ? 'bg-white dark:bg-slate-900 text-[#4f46e5] dark:text-indigo-400 shadow-sm' 
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                    >
                      {t.assignment.modeSinglePdf}
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadMode('IMAGES')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        uploadMode === 'IMAGES' 
                          ? 'bg-white dark:bg-slate-900 text-[#4f46e5] dark:text-indigo-400 shadow-sm' 
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                    >
                      {t.assignment.modeMultiplePhotos}
                    </button>
                  </div>

                  {uploadMode === 'PDF' ? (
                    /* PDF Dropzone */
                    <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#4f46e5] rounded-2xl p-6 bg-white dark:bg-slate-900 text-center transition">
                      <input
                        type="file"
                        id="student-answer-pdf"
                        accept=".pdf"
                        onChange={handlePdfChange}
                        className="hidden"
                      />
                      <label htmlFor="student-answer-pdf" className="cursor-pointer flex flex-col items-center justify-center space-y-2.5">
                        <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 text-[#4f46e5] dark:text-indigo-400 flex items-center justify-center shadow-xs">
                          <ArrowDown className="w-5 h-5 stroke-[2.5]" />
                        </div>
                        {selectedFile ? (
                          <div className="text-xs">
                            <span className="font-bold text-emerald-600 block font-mono">{selectedFile.name}</span>
                            <span className="text-slate-500 dark:text-slate-400">{selectedFile.size} &bull; {t.assignment.readyToSubmit}</span>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-600 dark:text-slate-300">
                            <span className="font-bold block text-slate-900 dark:text-white">{t.assignment.selectSinglePdfTitle}</span>
                            <span className="text-[11px] text-slate-400">{t.assignment.selectSinglePdfHint}</span>
                          </div>
                        )}
                      </label>
                    </div>
                  ) : (
                    /* Multi Photos Dropzone */
                    <div className="space-y-3">
                      <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#4f46e5] rounded-2xl p-6 bg-white dark:bg-slate-900 text-center transition">
                        <input
                          type="file"
                          id="student-answer-images"
                          multiple
                          accept="image/*"
                          onChange={handleImagesChange}
                          className="hidden"
                        />
                        <label htmlFor="student-answer-images" className="cursor-pointer flex flex-col items-center justify-center space-y-2 text-xs">
                          <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 text-[#4f46e5] dark:text-indigo-400 flex items-center justify-center">
                            <ArrowDown className="w-5 h-5" />
                          </div>
                          <span className="font-bold text-slate-900 dark:text-white">{t.assignment.selectMultiPhotosTitle}</span>
                          <span className="text-[11px] text-slate-400">{t.assignment.selectMultiPhotosHint}</span>
                        </label>
                      </div>

                      {selectedImages.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          {selectedImages.map((img, idx) => (
                            <div key={img.id} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                              <span className="truncate max-w-[100px] text-slate-700 dark:text-slate-300 font-mono">{t.assignment.pagePrefix(idx + 1)} {img.name}</span>
                              <button onClick={() => removeImage(img.id)} className="text-rose-500 p-1 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      onClick={triggerSubmit}
                      disabled={!canSubmit || isHardExpired || isSubmitting}
                      className={`px-6 py-2.5 rounded-full font-bold text-xs transition flex items-center space-x-2 ${
                        !canSubmit || isHardExpired
                          ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                          : isSubmitting
                          ? 'bg-[#4338ca] text-white'
                          : 'bg-[#4f46e5] hover:bg-[#4338ca] text-white shadow-md shadow-indigo-500/25 cursor-pointer'
                      }`}
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>{uploadProgressText || t.assignment.uploadingAnswer}</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t.assignment.submitAnswerBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2C: SUBMISSION STATUS TABLE */}
            <div className="space-y-3.5 pt-3">
              <h3 className="font-black text-lg text-slate-900 dark:text-white tracking-tight">
                {t.assignment.submissionStatusTitle}
              </h3>

              <div className="border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden text-xs">
                <table className="w-full text-left border-collapse">
                  <tbody>
                    <tr className="border-b border-slate-100 dark:border-slate-800">
                      <td className="w-1/3 p-3.5 font-bold text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-800/60 border-r border-slate-100 dark:border-slate-800">
                        {t.assignment.rowSubmissionStatus}
                      </td>
                      <td className={`p-3.5 ${submission ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>
                        {submission ? t.assignment.submittedForGrading : t.assignment.noSubmissionsYet}
                      </td>
                    </tr>

                    <tr className="border-b border-slate-100 dark:border-slate-800">
                      <td className="w-1/3 p-3.5 font-bold text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-800/60 border-r border-slate-100 dark:border-slate-800">
                        {t.assignment.rowGradingStatus}
                      </td>
                      <td className="p-3.5 text-slate-700 dark:text-slate-300">
                        {submission && submission.marks !== null ? (
                          <span className="font-black text-emerald-600 font-mono">
                            {t.assignment.gradedValue(submission.marks, paper.totalMarks)}
                          </span>
                        ) : (
                          <span className="text-slate-400">{t.assignment.notGraded}</span>
                        )}
                      </td>
                    </tr>

                    <tr className="border-b border-slate-100 dark:border-slate-800">
                      <td className="w-1/3 p-3.5 font-bold text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-800/60 border-r border-slate-100 dark:border-slate-800">
                        {t.assignment.rowTimeRemaining}
                      </td>
                      <td className="p-3.5 text-slate-700 dark:text-slate-300 font-mono">
                        {submission ? (
                          <span className="text-emerald-600 font-bold">{t.assignment.assignmentSubmitted}</span>
                        ) : isSubLink ? (
                          deadlinePassed ? (
                            <span className="text-red-600 font-bold">{t.courses.deadlineClosedBadge}</span>
                          ) : deadlineCountdownText ? (
                            <span className="text-teal-700 font-bold">{deadlineCountdownText}</span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">{t.assignment.availableByDueDate}</span>
                          )
                        ) : activeSession ? (
                          <span className="text-[#4f46e5] dark:text-indigo-400 font-bold">{t.assignment.timeLeftSuffix(formatTime(hardSecondsLeft))}</span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">{t.assignment.availableByDueDate}</span>
                        )}
                      </td>
                    </tr>

                    <tr className="border-b border-slate-100 dark:border-slate-800">
                      <td className="w-1/3 p-3.5 font-bold text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-800/60 border-r border-slate-100 dark:border-slate-800">
                        {t.assignment.rowLastModified}
                      </td>
                      <td className="p-3.5 text-slate-700 dark:text-slate-300 font-mono">
                        {submission ? submission.submittedAt : '-'}
                      </td>
                    </tr>

                    {submission && (
                      <tr className="border-b border-slate-100 dark:border-slate-800">
                        <td className="w-1/3 p-3.5 font-bold text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-800/60 border-r border-slate-100 dark:border-slate-800">
                          {t.assignment.rowFileSubmissions}
                        </td>
                        <td className="p-3.5 text-slate-800 dark:text-slate-100">
                          {submission.filePath ? (
                            <a
                              href={submission.filePath}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center space-x-2 text-[#4f46e5] dark:text-indigo-400 hover:underline font-mono"
                            >
                              <FileText className="w-4 h-4 text-[#4f46e5] dark:text-indigo-400 shrink-0" />
                              <span className="font-bold">{submission.fileName}</span>
                              <span className="text-xs text-slate-400">({submission.fileSizeMb})</span>
                              <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </a>
                          ) : (
                            <div className="flex items-center space-x-2 text-[#4f46e5] dark:text-indigo-400 font-mono">
                              <FileText className="w-4 h-4 text-[#4f46e5] dark:text-indigo-400" />
                              <span className="font-bold">{submission.fileName}</span>
                              <span className="text-xs text-slate-400">({submission.fileSizeMb})</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}

                    <tr>
                      <td className="w-1/3 p-3.5 font-bold text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-800/60 border-r border-slate-100 dark:border-slate-800">
                        {t.assignment.rowSubmissionComments}
                      </td>
                      <td className="p-3.5 text-slate-700 dark:text-slate-300">
                        <details className="cursor-pointer">
                          <summary className="text-[#4f46e5] dark:text-indigo-400 hover:underline font-bold">
                            {t.assignment.commentsCount(submission && submission.feedback ? '1' : '0')}
                          </summary>
                          {submission && submission.feedback && (
                            <div className="p-3 mt-2 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 text-slate-700 dark:text-slate-300">
                              <b className="text-[#4f46e5] dark:text-indigo-400">{t.assignment.teacherFeedbackPrefix}</b> {submission.feedback}
                            </div>
                          )}
                        </details>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 4. TEACHER SUBMISSIONS WORKSHEET (Grading Table & CSV Export)
// ---------------------------------------------------------------------------------
function MoodleTeacherGradingView({ paper, papers, submissions, t, onSelectPaper, onGradeSubmission, onBack }) {
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = submissions.filter(s => {
    const matchesSearch = s.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          s.studentIndex.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === 'ALL' || s.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const handleExportCSV = () => {
    const headers = ['Student ID', 'Full Name', 'Status', 'Grade', 'Duration (Mins)', 'Tab Switches', 'Submission File', 'Submitted At', 'Feedback'];
    const rows = filtered.map(s => [
      s.studentIndex,
      `"${s.studentName}"`,
      s.status,
      s.marks !== null ? s.marks : 'Not graded',
      s.durationTakenMins,
      s.tabSwitches || 0,
      `"${s.fileName}"`,
      `"${s.submittedAt}"`,
      `"${(s.feedback || '').replace(/"/g, '""')}"`
    ].join(','));

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Grading_Sheet_${paper.code}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
        <div className="flex items-center space-x-2 flex-wrap">
          <button onClick={onBack} className="hover:text-[#4f46e5] transition cursor-pointer">{t.common.courseFullTitle}</button>
          <span className="text-slate-300">&gt;</span>
          <button onClick={onBack} className="hover:text-[#4f46e5] transition font-mono">{paper.code}</button>
          <span className="text-slate-300">&gt;</span>
          <span className="text-slate-900 dark:text-white font-extrabold">{t.grading.breadcrumbTitle}</span>
        </div>

        <button onClick={onBack} className="text-[#4f46e5] dark:text-indigo-400 hover:underline flex items-center space-x-1 cursor-pointer">
          <span>&larr; {t.grading.backToAssignment}</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center space-x-2.5 tracking-tight">
            <span className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 text-[#4f46e5] dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </span>
            <span className="truncate">{t.grading.headingPrefix} {paper.title}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            {t.grading.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {papers.length > 1 && (
            <div className="flex items-center space-x-1.5 text-xs">
              <span className="font-bold text-slate-500 dark:text-slate-400">{t.grading.selectPaperLabel}</span>
              <select
                value={paper.id}
                onChange={(e) => onSelectPaper(e.target.value)}
                className="px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#4f46e5] cursor-pointer max-w-[220px]"
              >
                {papers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={handleExportCSV}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow-md shadow-emerald-500/20 cursor-pointer shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{t.grading.exportCsv}</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-2.5 w-full sm:w-auto flex-wrap sm:flex-nowrap gap-y-2">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              placeholder={t.grading.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-200/70 dark:border-slate-700/80 rounded-full focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-indigo-100 dark:ring-indigo-900/40 text-xs bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white placeholder:text-slate-400 shadow-inner transition"
            />
          </div>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 focus:outline-none focus:border-[#4f46e5] cursor-pointer"
          >
            <option value="ALL">{t.grading.filterAll}</option>
            <option value="ON_TIME">{t.grading.filterOnTime}</option>
            <option value="LATE">{t.grading.filterLate}</option>
          </select>
        </div>

        <span className="text-xs text-[#4f46e5] dark:text-indigo-400 font-black font-mono px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70">
          {t.grading.showingCount(filtered.length)}
        </span>
      </div>

      {/* Submissions Table */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-4">{t.grading.colStudentDetails}</th>
                <th className="p-4">{t.grading.colStatus}</th>
                <th className="p-4">{t.grading.colDuration}</th>
                <th className="p-4">{t.grading.colTabSwitches}</th>
                <th className="p-4">{t.grading.colGrade}</th>
                <th className="p-4">{t.grading.colSubmittedAt}</th>
                <th className="p-4">{t.grading.colAnswerScript}</th>
                <th className="p-4 text-right">{t.grading.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400 font-medium">
                    {t.grading.noSubmissions}
                  </td>
                </tr>
              ) : filtered.map((sub) => (
                <tr key={sub.id} className="hover:bg-indigo-50/30 dark:bg-slate-800/40 transition-colors">
                  <td className="p-4">
                    <div className="font-extrabold text-slate-900 dark:text-white">{sub.studentName}</div>
                    <div className="text-[11px] font-mono text-slate-400">{sub.studentIndex}</div>
                  </td>
                  <td className="p-4">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                      sub.status === 'ON_TIME'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : sub.status === 'DISQUALIFIED'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      {sub.status === 'ON_TIME'
                        ? t.grading.statusOnTime
                        : sub.status === 'DISQUALIFIED'
                        ? t.grading.statusDisqualified
                        : t.grading.statusLate}
                    </span>
                  </td>
                  <td className="p-4 font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {isSubmissionLinkPaper(paper) ? '-' : t.common.minsUnit(sub.durationTakenMins)}
                  </td>
                  <td className="p-4 font-mono">
                    {isSubmissionLinkPaper(paper) ? (
                      <span className="text-slate-400">-</span>
                    ) : (
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        (sub.tabSwitches || 0) > 0
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}>
                        {sub.tabSwitches || 0}
                      </span>
                    )}
                  </td>
                  <td className="p-4 font-bold font-mono">
                    {sub.marks !== null ? (
                      <span className="text-emerald-600 font-black">{sub.marks} / {paper.totalMarks}</span>
                    ) : (
                      <span className="text-slate-400 italic font-normal">{t.grading.notGraded}</span>
                    )}
                  </td>
                  <td className="p-4 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                    {sub.submittedAt}
                  </td>
                  <td className="p-4 font-bold text-[#4f46e5] dark:text-indigo-400 max-w-xs truncate font-mono">
                    {sub.filePath ? (
                      <a 
                        href={sub.filePath} 
                        target="_blank" 
                        rel="noreferrer"
                        className="flex items-center space-x-1.5 hover:underline text-[#4f46e5] dark:text-indigo-400"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#4f46e5] dark:text-indigo-400 shrink-0" />
                        <span className="truncate">{sub.fileName}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                      </a>
                    ) : (
                      <div className="flex items-center space-x-1.5 text-slate-700 dark:text-slate-300">
                        <FileText className="w-3.5 h-3.5 text-[#4f46e5] dark:text-indigo-400" />
                        <span>{sub.fileName}</span>
                      </div>
                    )}
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => onGradeSubmission(sub)}
                      className="px-4 py-1.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold text-xs transition shadow-sm shadow-indigo-500/20 cursor-pointer"
                    >
                      {t.grading.gradeBtn}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// REUSABLE STUDENT VISIBILITY SELECTOR (All Students vs Selected Students Only)
// ---------------------------------------------------------------------------------
function PaperVisibilitySelector({
  visibility,
  onChangeVisibility,
  selectedStudentIds,
  onChangeSelectedStudentIds,
  students = [],
  onRefreshStudents,
  t,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredStudents = students.filter((st) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (st.name || '').toLowerCase().includes(q) ||
      (st.indexNo || '').toLowerCase().includes(q) ||
      (st.email || '').toLowerCase().includes(q) ||
      (st.phoneNumber || '').toLowerCase().includes(q)
    );
  });

  const toggleStudent = (studentId) => {
    if (selectedStudentIds.includes(studentId)) {
      onChangeSelectedStudentIds(selectedStudentIds.filter((id) => id !== studentId));
    } else {
      onChangeSelectedStudentIds([...selectedStudentIds, studentId]);
    }
  };

  const handleSelectAllFiltered = () => {
    const merged = new Set(selectedStudentIds);
    filteredStudents.forEach((st) => merged.add(st.id));
    onChangeSelectedStudentIds(Array.from(merged));
  };

  const handleClearAll = () => {
    onChangeSelectedStudentIds([]);
  };

  return (
    <div className="p-3.5 bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-slate-900 dark:text-white font-bold flex items-center space-x-1.5">
          <UserCheck className="w-4 h-4 text-[#4f46e5] dark:text-indigo-400" />
          <span>{t.visibility.sectionLabel}</span>
        </label>
        {onRefreshStudents && (
          <button
            type="button"
            onClick={onRefreshStudents}
            className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700/70 text-slate-500 dark:text-slate-400 hover:text-[#4f46e5] transition cursor-pointer"
            title="Refresh student list"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Mode Radio Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChangeVisibility('ALL')}
          className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-start space-x-2.5 ${
            visibility === 'ALL'
              ? 'bg-white dark:bg-slate-900 border-[#4f46e5] ring-2 ring-[#4f46e5]/15 shadow-xs'
              : 'bg-white/70 border-slate-200 dark:border-slate-700 hover:border-slate-300'
          }`}
        >
          <span className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
            visibility === 'ALL' ? 'border-[#4f46e5] bg-[#4f46e5]' : 'border-slate-300 dark:border-slate-700'
          }`}>
            {visibility === 'ALL' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </span>
          <div className="min-w-0">
            <div className="font-bold text-slate-900 dark:text-white leading-tight">{t.visibility.allStudents}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{t.visibility.allStudentsDesc}</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChangeVisibility('SELECTED')}
          className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-start space-x-2.5 ${
            visibility === 'SELECTED'
              ? 'bg-white dark:bg-slate-900 border-[#4f46e5] ring-2 ring-[#4f46e5]/15 shadow-xs'
              : 'bg-white/70 border-slate-200 dark:border-slate-700 hover:border-slate-300'
          }`}
        >
          <span className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
            visibility === 'SELECTED' ? 'border-[#4f46e5] bg-[#4f46e5]' : 'border-slate-300 dark:border-slate-700'
          }`}>
            {visibility === 'SELECTED' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </span>
          <div className="min-w-0">
            <div className="font-bold text-slate-900 dark:text-white leading-tight">{t.visibility.selectedStudents}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{t.visibility.selectedStudentsDesc}</div>
          </div>
        </button>
      </div>

      {/* Student Checklist (only when SELECTED) */}
      {visibility === 'SELECTED' && (
        <div className="space-y-2.5 pt-1">
          {students.length === 0 ? (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-medium">
              {t.visibility.noStudentsRegistered}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder={t.visibility.searchPlaceholder}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                </div>
                <div className="flex items-center space-x-1.5 shrink-0">
                  <span className="text-[11px] font-black font-mono px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-[#4f46e5] dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                    {t.visibility.selectedCount(selectedStudentIds.length)}
                  </span>
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:text-[#4f46e5] px-2 py-1 rounded-lg hover:bg-indigo-50 dark:bg-indigo-950/60 transition cursor-pointer"
                  >
                    {t.visibility.selectAll}
                  </button>
                  {selectedStudentIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="text-[11px] font-bold text-rose-600 hover:bg-rose-50 px-2 py-1 rounded-lg transition cursor-pointer"
                    >
                      {t.visibility.clearAll}
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {filteredStudents.length === 0 ? (
                  <div className="p-4 text-center text-[11px] text-slate-400">
                    {t.visibility.noMatchingStudents}
                  </div>
                ) : (
                  filteredStudents.map((st) => {
                    const checked = selectedStudentIds.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className={`flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer transition ${
                          checked ? 'bg-indigo-50/70 dark:bg-indigo-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleStudent(st.id)}
                            className="sr-only"
                          />
                          <span className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${
                            checked
                              ? 'bg-[#4f46e5] border-[#4f46e5] text-white'
                              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                          }`}>
                            {checked && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-white truncate">{st.name}</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {st.phoneNumber || st.email}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                          {st.indexNo || '-'}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 5. CREATE PAPER / OPEN SUBMISSION LINK MODAL
// ---------------------------------------------------------------------------------
function MoodleCreatePaperModal({
  t,
  lang,
  students = [],
  onRefreshStudents,
  initialMode = 'TIMED_EXAM',
  defaultSection = 'Full Papers',
  onSave,
  onClose,
}) {
  const [paperMode, setPaperMode] = useState(
    initialMode === 'SUBMISSION_LINK' ? 'SUBMISSION_LINK' : 'TIMED_EXAM'
  );
  const isSubLink = paperMode === 'SUBMISSION_LINK';

  const [title, setTitle] = useState('');
  const [section, setSection] = useState(
    PAPER_SECTIONS.includes(defaultSection)
      ? defaultSection
      : (initialMode === 'SUBMISSION_LINK' ? 'Home Work Assignment' : 'Full Papers')
  );
  const [subject, setSubject] = useState('Pure Mathematics');
  const [durationMinutes, setDurationMinutes] = useState('180');
  const [gracePeriodMinutes, setGracePeriodMinutes] = useState('15');
  const [totalMarks, setTotalMarks] = useState('100');
  const [dueDateInput, setDueDateInput] = useState(getDefaultDueDateInput);
  const [instructions, setInstructions] = useState(
    initialMode === 'SUBMISSION_LINK'
      ? t.submissionLink.defaultInstructions
      : t.createPaperModal.defaultInstructions
  );
  const [visibility, setVisibility] = useState('ALL');
  const [assignedStudentIds, setAssignedStudentIds] = useState([]);
  const [pdfFile, setPdfFile] = useState(null);
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleModeSwitch = (nextMode) => {
    setFormError(null);
    setPaperMode(nextMode);
    if (nextMode === 'SUBMISSION_LINK') {
      if (section === 'Full Papers') setSection('Home Work Assignment');
      if (instructions === t.createPaperModal.defaultInstructions) {
        setInstructions(t.submissionLink.defaultInstructions);
      }
    } else {
      if (instructions === t.submissionLink.defaultInstructions) {
        setInstructions(t.createPaperModal.defaultInstructions);
      }
    }
  };

  const handlePdfUpload = (e) => {
    setFormError(null);
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setFormError(t.toasts.fileTooLarge);
      e.target.value = '';
      return;
    }
    setPdfFile({
      rawFile: file,
      name: file.name,
      size: (file.size / (1024 * 1024)).toFixed(2) + ' MB'
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) return;

    if (!isSubLink && !pdfFile?.rawFile) {
      setFormError(t.createPaperModal.pdfRequiredError);
      return;
    }

    if (visibility === 'SELECTED' && assignedStudentIds.length === 0) {
      setFormError(t.visibility.selectAtLeastOneError);
      return;
    }

    const dueDateUtc = dueDateInput ? new Date(dueDateInput).toISOString() : null;

    setIsSaving(true);
    try {
      let pdfUrl = '';
      let pdfFileName = '';
      if (!isSubLink) {
        const uploadRes = await api.uploadFile(pdfFile.rawFile, 'papers');
        pdfUrl = uploadRes.fileUrl;
        pdfFileName = uploadRes.fileName || pdfFile.name;
      }
      await onSave({
        title: title.trim(),
        paperMode,
        section,
        subject,
        durationMinutes: isSubLink ? 0 : durationMinutes,
        gracePeriodMinutes: isSubLink ? 0 : gracePeriodMinutes,
        totalMarks: Number(totalMarks || 100),
        dueDate: formatDueDateDisplay(dueDateInput),
        dueDateUtc,
        instructions,
        pdfUrl,
        pdfFileName,
        visibility,
        assignedStudentIds: visibility === 'SELECTED' ? assignedStudentIds : []
      });
    } catch (err) {
      setFormError(translateBackendError(err.message, lang, err.message));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 max-w-lg w-full p-6 md:p-7 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
            {isSubLink ? t.submissionLink.modalHeading : t.createPaperModal.heading}
          </h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 flex items-center justify-center transition cursor-pointer">✕</button>
        </div>

        {/* Mode Switcher Tabs: Timed Exam Paper (PDF) vs Submission Link (No PDF) */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl text-xs">
          <button
            type="button"
            onClick={() => handleModeSwitch('TIMED_EXAM')}
            className={`py-2 px-3 rounded-xl font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer ${
              !isSubLink
                ? 'bg-white dark:bg-slate-900 text-[#4f46e5] dark:text-indigo-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>{t.submissionLink.modeTabTimed}</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('SUBMISSION_LINK')}
            className={`py-2 px-3 rounded-xl font-bold flex items-center justify-center space-x-1.5 transition cursor-pointer ${
              isSubLink
                ? 'bg-white dark:bg-slate-900 text-teal-700 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5 shrink-0" />
            <span>{t.submissionLink.modeTabLink}</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold">
              {formError}
            </div>
          )}

          {isSubLink && (
            <div className="p-3 rounded-2xl bg-teal-50/70 border border-teal-200/80 text-[11px] text-teal-900 font-medium leading-relaxed">
              {t.submissionLink.noTeacherPdfNote}
            </div>
          )}

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
              {isSubLink ? t.submissionLink.titleLabel : t.createPaperModal.paperTitleLabel}
            </label>
            <input
              type="text"
              required
              placeholder={isSubLink ? t.submissionLink.titlePlaceholder : t.createPaperModal.paperTitlePlaceholder}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 transition"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.createPaperModal.sectionLabel}</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold transition"
              >
                {PAPER_SECTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {t.sections.items[sec] || sec}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.createPaperModal.subjectStreamLabel}</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 transition"
              >
                <option value="Pure Mathematics">{t.createPaperModal.streamPure}</option>
                <option value="Applied Mathematics">{t.createPaperModal.streamApplied}</option>
                <option value="Combined Mathematics (Full)">{t.createPaperModal.streamCombined}</option>
              </select>
            </div>
          </div>

          {!isSubLink ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.createPaperModal.durationLabel}</label>
                  <input
                    type="number"
                    required
                    min="10"
                    max="360"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white transition"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.createPaperModal.graceBufferLabel}</label>
                  <input
                    type="number"
                    required
                    min="2"
                    max="60"
                    value={gracePeriodMinutes}
                    onChange={(e) => setGracePeriodMinutes(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.createPaperModal.dueDateLabel}</label>
                  <input
                    type="datetime-local"
                    required
                    value={dueDateInput}
                    onChange={(e) => setDueDateInput(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white transition"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.submissionLink.totalMarksLabel}</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="1000"
                    value={totalMarks}
                    onChange={(e) => setTotalMarks(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white transition"
                  />
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-indigo-200/80 dark:border-indigo-800/70 rounded-2xl space-y-2">
                <label className="block text-slate-900 dark:text-white font-bold">{t.createPaperModal.uploadPdfLabel}</label>
                <input
                  type="file"
                  accept=".pdf"
                  id="teacher-new-pdf"
                  onChange={handlePdfUpload}
                  className="hidden"
                />
                <label
                  htmlFor="teacher-new-pdf"
                  className="border border-dashed border-indigo-300 dark:border-indigo-700 rounded-xl p-3 flex items-center justify-between cursor-pointer hover:border-[#4f46e5] bg-white dark:bg-slate-900 transition"
                >
                  <span className="text-xs text-slate-700 dark:text-slate-300 truncate font-medium">
                    {pdfFile ? `${pdfFile.name} (${pdfFile.size})` : t.createPaperModal.selectPdfPrompt}
                  </span>
                  <UploadCloud className="w-4 h-4 text-[#4f46e5] dark:text-indigo-400 shrink-0" />
                </label>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.submissionLink.deadlineLabel}</label>
                <input
                  type="datetime-local"
                  required
                  value={dueDateInput}
                  onChange={(e) => setDueDateInput(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white transition"
                />
              </div>
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.submissionLink.totalMarksLabel}</label>
                <input
                  type="number"
                  required
                  min="1"
                  max="1000"
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white transition"
                />
              </div>
            </div>
          )}

          <PaperVisibilitySelector
            visibility={visibility}
            onChangeVisibility={(val) => {
              setFormError(null);
              setVisibility(val);
            }}
            selectedStudentIds={assignedStudentIds}
            onChangeSelectedStudentIds={(ids) => {
              setFormError(null);
              setAssignedStudentIds(ids);
            }}
            students={students}
            onRefreshStudents={onRefreshStudents}
            t={t}
          />

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
              {isSubLink ? t.submissionLink.instructionsLabel : t.createPaperModal.instructionsLabel}
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 transition"
            />
          </div>

          <div className="flex justify-end space-x-2.5 pt-3.5 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-5 py-2.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className={`px-5 py-2.5 rounded-full disabled:opacity-60 text-white font-bold text-xs shadow-md transition cursor-pointer flex items-center space-x-2 ${
                isSubLink
                  ? 'bg-teal-600 hover:bg-teal-700 shadow-teal-500/25'
                  : 'bg-[#4f46e5] hover:bg-[#4338ca] shadow-indigo-500/25'
              }`}
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{isSubLink ? t.submissionLink.creatingBtn : t.createPaperModal.uploadingPaper}</span>
                </>
              ) : (
                <span>{isSubLink ? t.submissionLink.createBtn : t.createPaperModal.saveAndPublish}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 5B. MANAGE PAPER STUDENT ACCESS & DEADLINE MODAL
// ---------------------------------------------------------------------------------
function ManagePaperAccessModal({ paper, students = [], onRefreshStudents, t, lang, onSave, onClose }) {
  const isSubLink = isSubmissionLinkPaper(paper);
  const [visibility, setVisibility] = useState(
    (paper?.visibility || 'ALL').toUpperCase() === 'SELECTED' ? 'SELECTED' : 'ALL'
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState(
    Array.isArray(paper?.assignedStudentIds) ? [...paper.assignedStudentIds] : []
  );
  const [dueDateInput, setDueDateInput] = useState(() => toDatetimeLocalInput(paper?.dueDateUtc));
  const [formError, setFormError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (visibility === 'SELECTED' && selectedStudentIds.length === 0) {
      setFormError(t.visibility.selectAtLeastOneError);
      return;
    }
    setIsSaving(true);
    try {
      const updatedDueDate = isSubLink && dueDateInput ? formatDueDateDisplay(dueDateInput) : null;
      const updatedDueDateUtc = isSubLink && dueDateInput ? new Date(dueDateInput).toISOString() : null;
      await onSave(
        paper.id,
        visibility,
        visibility === 'SELECTED' ? selectedStudentIds : [],
        updatedDueDate,
        updatedDueDateUtc
      );
    } catch (err) {
      setFormError(translateBackendError(err.message, lang, err.message));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 max-w-lg w-full p-6 md:p-7 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="min-w-0 pr-3">
            <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">{t.visibility.modalHeading}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              <span className="font-mono font-bold text-[#4f46e5] dark:text-indigo-400">{paper.code}</span> &bull; {paper.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold">
              {formError}
            </div>
          )}

          {isSubLink && (
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.visibility.deadlineUpdateLabel}</label>
              <input
                type="datetime-local"
                required
                value={dueDateInput}
                onChange={(e) => setDueDateInput(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-white transition"
              />
            </div>
          )}

          <PaperVisibilitySelector
            visibility={visibility}
            onChangeVisibility={(val) => {
              setFormError(null);
              setVisibility(val);
            }}
            selectedStudentIds={selectedStudentIds}
            onChangeSelectedStudentIds={(ids) => {
              setFormError(null);
              setSelectedStudentIds(ids);
            }}
            students={students}
            onRefreshStudents={onRefreshStudents}
            t={t}
          />

          <div className="flex justify-end space-x-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-5 py-2.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-60 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition cursor-pointer flex items-center space-x-2"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{t.visibility.saving}</span>
                </>
              ) : (
                <span>{t.visibility.saveAccess}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 6. GRADE MODAL
// ---------------------------------------------------------------------------------
function MoodleGradeModal({ submission, paper, t, onSave, onClose }) {
  const [marks, setMarks] = useState(submission.marks !== null ? submission.marks : '');
  const [feedback, setFeedback] = useState(submission.feedback || '');

  const handleSave = (e) => {
    e.preventDefault();
    onSave({
      ...submission,
      marks: marks === '' ? null : Number(marks),
      feedback: feedback
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 max-w-lg w-full p-6 md:p-7 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">{t.gradeModal.heading}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.gradeModal.studentLabel} <b className="text-[#4f46e5] dark:text-indigo-400">{submission.studentName}</b> (<span className="font-mono text-slate-700 dark:text-slate-300">{submission.studentIndex}</span>)</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 flex items-center justify-center transition cursor-pointer">✕</button>
        </div>

        <div className="p-4 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-indigo-200/70 dark:border-indigo-800/60 text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-500 dark:text-slate-400 font-medium">{t.gradeModal.fileScriptLabel}</span>
            <span className="font-bold text-[#4f46e5] dark:text-indigo-400 font-mono">{submission.fileName}</span>
          </div>
          {!isSubmissionLinkPaper(paper) && (
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400 font-medium">{t.gradeModal.durationTakenLabel}</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{t.common.minsUnit(submission.durationTakenMins)}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.gradeModal.gradeOutOfLabel(paper.totalMarks)}</label>
            <input
              type="number"
              min="0"
              max={paper.totalMarks}
              required
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 font-mono text-base font-black bg-white dark:bg-slate-900 text-emerald-600 transition"
            />
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.gradeModal.feedbackLabel}</label>
            <textarea
              rows={3}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={t.gradeModal.feedbackPlaceholder}
              className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 transition"
            />
          </div>

          <div className="flex justify-end space-x-2.5 pt-3.5 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition cursor-pointer"
            >
              {t.gradeModal.saveChanges}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 7. TEACHER REGISTERED STUDENTS MANAGEMENT VIEW
// ---------------------------------------------------------------------------------
function MoodleStudentsView({ students, t, lang, onResetPassword, onDeleteStudent, onBack }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [resetTarget, setResetTarget] = useState(null);
  const [newPass, setNewPass] = useState('');
  const [resetError, setResetError] = useState(null);
  const [isResetting, setIsResetting] = useState(false);

  const filtered = students.filter((st) => {
    const q = searchQuery.toLowerCase();
    return (
      (st.name || '').toLowerCase().includes(q) ||
      (st.indexNo || '').toLowerCase().includes(q) ||
      (st.email || '').toLowerCase().includes(q) ||
      (st.phoneNumber || '').toLowerCase().includes(q)
    );
  });

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setResetError(null);
    if (newPass.length < 4) {
      setResetError(t.login.passwordTooShort);
      return;
    }
    setIsResetting(true);
    try {
      await onResetPassword(resetTarget, newPass);
      setResetTarget(null);
      setNewPass('');
    } catch (err) {
      setResetError(translateBackendError(err.message, lang, err.message));
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
        <span className="text-slate-900 dark:text-white font-extrabold">{t.students.heading}</span>
        <button onClick={onBack} className="text-[#4f46e5] dark:text-indigo-400 hover:underline cursor-pointer">
          &larr; {t.assignment.backToPapers}
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-5 md:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.03)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center space-x-2.5 tracking-tight">
            <span className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 text-[#4f46e5] dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </span>
            <span>{t.students.heading}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{t.students.subtitle}</p>
        </div>

        <span className="text-xs text-[#4f46e5] dark:text-indigo-400 font-black font-mono px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 shrink-0">
          {t.students.totalCount(students.length)}
        </span>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-4 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder={t.students.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200/70 dark:border-slate-700/80 rounded-full focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-indigo-100 dark:ring-indigo-900/40 text-xs bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white placeholder:text-slate-400 shadow-inner transition"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-4">{t.students.colName}</th>
                <th className="p-4">{t.students.colIndex}</th>
                <th className="p-4">{t.students.colPhone}</th>
                <th className="p-4">{t.students.colEmail}</th>
                <th className="p-4 text-right">{t.students.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-400 font-medium">
                    {t.students.empty}
                  </td>
                </tr>
              ) : filtered.map((st) => (
                <tr key={st.id} className="hover:bg-indigo-50/30 dark:bg-slate-800/40 transition-colors">
                  <td className="p-4 font-extrabold text-slate-900 dark:text-white">{st.name}</td>
                  <td className="p-4 font-mono font-bold text-[#4f46e5] dark:text-indigo-400">{st.indexNo || '-'}</td>
                  <td className="p-4 font-mono text-slate-600 dark:text-slate-300">{st.phoneNumber || '-'}</td>
                  <td className="p-4 text-slate-600 dark:text-slate-300">{st.email}</td>
                  <td className="p-4 text-right">
                    <div className="inline-flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(st);
                          setNewPass('');
                          setResetError(null);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 hover:bg-[#4f46e5] text-[#4f46e5] dark:text-indigo-400 hover:text-white border border-indigo-200 dark:border-indigo-800 font-bold text-xs transition cursor-pointer"
                      >
                        {t.students.resetPasswordBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStudent(st)}
                        className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition cursor-pointer"
                        title={t.students.deleteBtn}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reset Student Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">{t.students.resetModalTitle}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  <b className="text-[#4f46e5] dark:text-indigo-400">{resetTarget.name}</b> ({resetTarget.indexNo})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleResetSubmit} className="space-y-4 text-xs">
              {resetError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 font-semibold">
                  {resetError}
                </div>
              )}
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.students.newPasswordLabel}</label>
                <input
                  type="text"
                  required
                  placeholder={t.students.newPasswordPlaceholder}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isResetting}
                  className="px-5 py-2 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold shadow-md shadow-indigo-500/20 cursor-pointer"
                >
                  {t.students.savePasswordBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 8. CHANGE PASSWORD MODAL (Teacher & Students)
// ---------------------------------------------------------------------------------
function ChangePasswordModal({ t, lang, onSuccess, onClose }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword !== confirmPassword) {
      setErrorMsg(t.passwordModal.mismatch);
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg(t.passwordModal.tooShort);
      return;
    }
    setIsSaving(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      onSuccess();
    } catch (err) {
      setErrorMsg(translateBackendError(err.message, lang, err.message));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 max-w-md w-full p-6 md:p-7 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">{t.passwordModal.heading}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.passwordModal.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 font-semibold">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.passwordModal.currentLabel}</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.passwordModal.newLabel}</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">{t.passwordModal.confirmLabel}</label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end space-x-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold shadow-md shadow-indigo-500/25 cursor-pointer"
            >
              {isSaving ? t.passwordModal.saving : t.passwordModal.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------
// 9. EDIT A/L EXAM COUNTDOWN DATE MODAL (Teacher Admin)
// ---------------------------------------------------------------------------------
function EditExamDateModal({ config, t, lang, onSave, onClose }) {
  const [targetYear, setTargetYear] = useState(
    String(config?.targetYear || DEFAULT_EXAM_COUNTDOWN.targetYear)
  );
  const [examDate, setExamDate] = useState(
    config?.examDate || DEFAULT_EXAM_COUNTDOWN.examDate
  );
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleDateChange = (nextDate) => {
    const prevDateYear = /^\d{4}/.test(examDate) ? examDate.slice(0, 4) : '';
    const nextDateYear = /^\d{4}/.test(nextDate) ? nextDate.slice(0, 4) : '';
    setExamDate(nextDate);
    if (nextDateYear && (!targetYear || targetYear === prevDateYear)) {
      setTargetYear(nextDateYear);
    }
  };

  const previewCountdown = getAlExamCountdown({
    targetYear: Number(targetYear) || DEFAULT_EXAM_COUNTDOWN.targetYear,
    examDate: examDate || DEFAULT_EXAM_COUNTDOWN.examDate,
  });
  const previewFormatted = formatExamStartDate(previewCountdown.examDate, lang);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    const parsedYear = Number(targetYear);
    if (!Number.isInteger(parsedYear) || parsedYear < 2024 || parsedYear > 2045) {
      setErrorMsg(translateBackendError('Please enter a valid A/L exam year.', lang, 'Please enter a valid A/L exam year.'));
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
      setErrorMsg(translateBackendError('Please select a valid exam start date (YYYY-MM-DD).', lang, 'Please select a valid exam start date (YYYY-MM-DD).'));
      return;
    }

    setIsSaving(true);
    try {
      await onSave(parsedYear, examDate);
    } catch (err) {
      setErrorMsg(translateBackendError(err.message, lang, err.message));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 max-w-md w-full p-6 md:p-7 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
              {t.examDateModal.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {t.examDateModal.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 font-semibold">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
                {t.examDateModal.yearLabel}
              </label>
              <input
                type="number"
                required
                min={2024}
                max={2045}
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1.5">
                {t.examDateModal.dateLabel}
              </label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20 text-xs sm:text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Live Student Countdown Preview */}
          <div className="rounded-2xl bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#0f766e] p-4 text-white space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-200/90 block">
              {t.examDateModal.previewLabel}
            </span>
            <div className="flex items-center space-x-3 pt-1">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-200 block">
                  {t.dashboard.examCountdownLabel(previewCountdown.targetYear)}
                </span>
                <span className="text-lg font-black font-mono text-white leading-tight block">
                  {t.dashboard.daysLeft(previewCountdown.daysLeft)}
                </span>
                <span className="text-[10px] text-blue-100/85 block">
                  {t.dashboard.startsOn(previewFormatted)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-full bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold shadow-md shadow-indigo-500/25 cursor-pointer"
            >
              {isSaving ? t.examDateModal.saving : t.examDateModal.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
