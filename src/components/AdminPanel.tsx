import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckSquare,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { downloadAdmitCardPdf } from '../lib/admitCardPdf';
import { auth } from '../lib/firebase';
import {
  AdminRegistrationRecord,
  checkIsAuthorizedAdmin,
  deleteAdminRegistration,
  deleteMultipleAdminRegistrations,
  fetchAdminRegistrations,
} from '../lib/registrations';
import {
  APPLYING_CLASS,
  CurrentClassOption,
  EXAM_FORMAT,
  EXAM_FULL_NAME,
  EXAM_SHORT_NAME,
  ExamModeOption,
  SCHOOL_NAME,
} from '../lib/validation';

const ADMIN_LOGIN_DOMAIN = 'gest.gurukul.edu';

interface AdminPanelProps {
  onBack: () => void;
}

function resolveLoginEmail(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  return `${trimmed}@${ADMIN_LOGIN_DOMAIN}`;
}

function displayLoginLabel(email: string | null): string {
  if (!email) return 'Admin';
  if (email.endsWith(`@${ADMIN_LOGIN_DOMAIN}`)) {
    return email.slice(0, -(`@${ADMIN_LOGIN_DOMAIN}`).length);
  }
  return email;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable "Email/Password" in Firebase Console → Authentication → Sign-in method, then add your admin user.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid Login ID or Password. Make sure the user exists in Firebase Console → Authentication → Users (as <loginId>@gest.gurukul.edu) with Email/Password enabled.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Please wait a few minutes and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error contacting Firebase Authentication. Please check your connection and try again.';
  }
  return 'Sign-in failed. Please verify your Login ID and Password.';
}

export function AdminPanel({ onBack }: AdminPanelProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  // Login form state
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Registrations dashboard state
  const [registrations, setRegistrations] = useState<AdminRegistrationRecord[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [modeFilter, setModeFilter] = useState<'All' | 'Offline' | 'Online'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Multi-select & delete state
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [pendingDeleteRecords, setPendingDeleteRecords] = useState<AdminRegistrationRecord[] | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setIsAuthorized(null);
        setRegistrations([]);
      }
    });
    return unsubscribe;
  }, []);

  const loadAuthorizedData = useCallback(async (uid: string) => {
    setListLoading(true);
    setListError(null);
    try {
      const rows = await fetchAdminRegistrations();
      setIsAuthorized(true);
      setRegistrations(rows);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied')) {
        const hasDoc = await checkIsAuthorizedAdmin(uid).catch(() => false);
        setIsAuthorized(hasDoc);
        setRegistrations([]);
      } else if (msg.includes('Quota exceeded')) {
        setIsAuthorized(true);
        setListError('Firestore daily quota reached. Please try again tomorrow.');
      } else {
        setIsAuthorized(true);
        setListError('Could not load student registrations. Please try refreshing.');
      }
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user?.uid) return;
    void loadAuthorizedData(user.uid);
  }, [authReady, user?.uid, loadAuthorizedData]);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!loginId.trim() || !password) {
      setAuthError('Please enter both Login ID and Password.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const resolvedEmail = resolveLoginEmail(loginId);
      await signInWithEmailAndPassword(auth, resolvedEmail, password);
      setPassword('');
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2400);
    } catch {
      setCopiedUid(false);
    }
  };

  const stats = useMemo(() => {
    let offlineCount = 0;
    let onlineCount = 0;
    for (const item of registrations) {
      if (item.examMode === 'Offline') offlineCount += 1;
      if (item.examMode === 'Online') onlineCount += 1;
    }
    return {
      total: registrations.length,
      offlineCount,
      onlineCount,
    };
  }, [registrations]);

  const filteredRegistrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registrations.filter((item) => {
      if (modeFilter !== 'All' && item.examMode !== modeFilter) return false;
      if (!q) return true;
      return (
        item.studentName.toLowerCase().includes(q) ||
        item.parentName.toLowerCase().includes(q) ||
        item.referenceId.toLowerCase().includes(q) ||
        item.currentSchool.toLowerCase().includes(q) ||
        item.phone.includes(q) ||
        item.email.toLowerCase().includes(q)
      );
    });
  }, [registrations, modeFilter, searchQuery]);

  const handleExportCsv = () => {
    const headers = [
      'Reference ID',
      'Student Name',
      'Parent / Guardian',
      'Phone',
      'Email',
      'Current School',
      'Current Class',
      'Applying Class',
      'Exam Mode',
      'Exam Format',
      'Submitted At',
    ];

    const rows = filteredRegistrations.map((item) => [
      item.referenceId,
      item.studentName,
      item.parentName,
      `+91 ${item.phone}`,
      item.email,
      item.currentSchool,
      item.currentClass,
      item.applyingClass,
      item.examMode,
      item.examFormat,
      item.createdAtDisplay,
    ]);

    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ];
    const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gest-class-ix-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadRowAdmitCard = (item: AdminRegistrationRecord) => {
    downloadAdmitCardPdf({
      docId: item.docId,
      referenceId: item.referenceId,
      studentName: item.studentName,
      parentName: item.parentName,
      email: item.email,
      phone: item.phone,
      currentSchool: item.currentSchool,
      currentClass: item.currentClass as CurrentClassOption,
      applyingClass: APPLYING_CLASS,
      examMode: item.examMode as ExamModeOption,
      examFormat: EXAM_FORMAT,
      subjects: item.subjects,
      photoDataUrl: item.photoDataUrl,
      submittedAtDisplay: item.createdAtDisplay,
    });
  };

  const toggleMultiSelectMode = () => {
    setMultiSelectMode((prev) => {
      if (prev) {
        setSelectedIds(new Set());
      }
      return !prev;
    });
  };

  const toggleRowSelection = (docId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(docId)) {
        next.delete(docId);
      } else {
        next.add(docId);
      }
      return next;
    });
  };

  const allFilteredSelected =
    filteredRegistrations.length > 0 &&
    filteredRegistrations.every((item) => selectedIds.has(item.docId));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const item of filteredRegistrations) {
          next.delete(item.docId);
        }
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const item of filteredRegistrations) {
          next.add(item.docId);
        }
        return next;
      });
    }
  };

  const handleRequestBulkDelete = () => {
    const targets = registrations.filter((item) => selectedIds.has(item.docId));
    if (targets.length === 0) return;
    setPendingDeleteRecords(targets);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteRecords || pendingDeleteRecords.length === 0) return;
    setDeleting(true);
    setListError(null);
    const idsToDelete = pendingDeleteRecords.map((r) => r.docId);
    try {
      if (idsToDelete.length === 1) {
        await deleteAdminRegistration(idsToDelete[0]);
      } else {
        await deleteMultipleAdminRegistrations(idsToDelete);
      }
      const deletedSet = new Set(idsToDelete);
      setRegistrations((prev) => prev.filter((item) => !deletedSet.has(item.docId)));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of idsToDelete) {
          next.delete(id);
        }
        return next;
      });
      if (idsToDelete.length > 1) {
        setMultiSelectMode(false);
      }
      setPendingDeleteRecords(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied')) {
        setListError('Delete permission denied. Please verify your admin authorization.');
      } else {
        setListError('Could not delete registration(s). Please try again.');
      }
      setPendingDeleteRecords(null);
    } finally {
      setDeleting(false);
    }
  };

  // Loading auth state
  if (!authReady) {
    return (
      <main className="w-full max-w-md bg-white border border-[#E2DDD2] rounded-xl p-10 flex items-center justify-center gap-2 text-sm text-[#525E70]">
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
        <span>Checking session…</span>
      </main>
    );
  }

  // Unauthenticated: Admin Sign-In Form
  if (!user) {
    return (
      <main className="w-full max-w-md bg-white border border-[#E2DDD2] rounded-xl overflow-hidden shadow-[0_1px_3px_rgba(16,35,64,0.06)]">
        <div className="bg-[#102340] px-6 py-6 border-b-[3px] border-[#B5892E]">
          <p className="text-xs font-medium tracking-[0.14em] text-[#E5C985]">{SCHOOL_NAME}</p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-white">
            GEST Admin Panel
          </h1>
          <p className="mt-1.5 text-xs text-[#D6DFEC]">Authorized school staff sign-in</p>
        </div>

        <div className="p-6 sm:p-7">
          {authError && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg border border-red-200 bg-red-50 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs sm:text-sm text-red-900 leading-relaxed">{authError}</p>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-login-id" className="block text-sm font-medium text-[#1C2430]">
                Login ID
              </label>
              <input
                id="admin-login-id"
                type="text"
                autoComplete="username"
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Enter admin login ID"
                className="mt-1.5 w-full rounded-lg border border-[#D5CFC2] bg-white px-3.5 py-2.5 text-sm text-[#1C2430] placeholder:text-[#8A94A3] focus:outline-none focus:border-[#102340] focus:ring-2 focus:ring-[#B5892E]/25"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium text-[#1C2430]">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-lg border border-[#D5CFC2] bg-white pl-3.5 pr-10 py-2.5 text-sm text-[#1C2430] placeholder:text-[#8A94A3] focus:outline-none focus:border-[#102340] focus:ring-2 focus:ring-[#B5892E]/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#525E70] hover:text-[#102340] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#102340] rounded-lg hover:bg-[#19345E] disabled:opacity-65 transition-colors cursor-pointer"
            >
              {authSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Signing In…</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[#EFECE4]">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525E70] hover:text-[#102340] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Registration Form</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Signed in via Firebase Auth, but UID not yet added to Firestore /admins/{uid}
  if (isAuthorized === false) {
    const firestoreConsoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data`;

    return (
      <main className="w-full max-w-lg bg-white border border-[#E2DDD2] rounded-xl overflow-hidden shadow-[0_1px_3px_rgba(16,35,64,0.06)]">
        <div className="bg-[#102340] px-6 py-6 border-b-[3px] border-[#B5892E]">
          <p className="text-xs font-medium tracking-[0.14em] text-[#E5C985]">{SCHOOL_NAME}</p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-white">
            Authorize Admin Access
          </h1>
          <p className="mt-1.5 text-xs text-[#D6DFEC]">
            Signed in as <span className="font-mono text-white">{displayLoginLabel(user.email)}</span>
          </p>
        </div>

        <div className="p-6 space-y-5 text-sm text-[#525E70]">
          <p className="leading-relaxed">
            Your sign-in succeeded, and student records are protected so only authorized admin accounts can view them. Complete this one-time step in your Firebase Console to activate access:
          </p>

          <div className="p-4 rounded-lg bg-[#F8F6F1] border border-[#E2DDD2] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#525E70]">Your Admin User UID</span>
              <button
                type="button"
                onClick={() => void handleCopyUid(user.uid)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#102340] hover:underline cursor-pointer"
              >
                {copiedUid ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy UID</span>
                  </>
                )}
              </button>
            </div>
            <p className="font-mono text-xs text-[#102340] break-all">{user.uid}</p>
          </div>

          <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm leading-relaxed">
            <li>
              Open{' '}
              <a
                href={firestoreConsoleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#102340] underline underline-offset-2 decoration-[#B5892E]"
              >
                Firestore Database Console
              </a>
              .
            </li>
            <li>
              Start a collection named <span className="font-mono text-[#102340]">admins</span>.
            </li>
            <li>
              Set Document ID to your UID above and add field{' '}
              <span className="font-mono text-[#102340]">role</span> ={' '}
              <span className="font-mono text-[#102340]">admin</span> (string), then click Save.
            </li>
          </ol>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void loadAuthorizedData(user.uid)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#102340] rounded-lg hover:bg-[#19345E] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Check Access Again</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#525E70] border border-[#D5CFC2] rounded-lg hover:text-[#102340] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-medium text-[#525E70] hover:text-[#102340] cursor-pointer ml-auto"
            >
              Back to Form
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Authenticated & Authorized Admin Dashboard
  return (
    <main className="w-full max-w-6xl bg-white border border-[#E2DDD2] rounded-xl overflow-hidden shadow-[0_1px_3px_rgba(16,35,64,0.06)]">
      {/* Header Bar */}
      <div className="bg-[#102340] px-6 py-5 sm:px-8 border-b-[3px] border-[#B5892E] flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-[0.14em] text-[#E5C985]">{SCHOOL_NAME}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-white">
            {EXAM_SHORT_NAME} Admin Panel — {EXAM_FULL_NAME}
          </h1>
          <p className="mt-1 text-xs text-[#D6DFEC]">
            Signed in as <span className="font-mono text-white">{displayLoginLabel(user.email)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E6ECF5] border border-white/20 rounded-lg hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Registration Form</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-white/15 rounded-lg hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-3 divide-x divide-[#E2DDD2] border-b border-[#E2DDD2] bg-[#FAF8F4]">
        <div className="px-6 py-4">
          <p className="text-xs text-[#525E70]">Total Registrations</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#102340] tabular-nums-strict">
            {stats.total}
          </p>
        </div>
        <div className="px-6 py-4">
          <p className="text-xs text-[#525E70]">Offline Mode</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#102340] tabular-nums-strict">
            {stats.offlineCount}
          </p>
        </div>
        <div className="px-6 py-4">
          <p className="text-xs text-[#525E70]">Online Mode</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#102340] tabular-nums-strict">
            {stats.onlineCount}
          </p>
        </div>
      </div>

      {/* Filters & Actions Toolbar */}
      <div className="px-6 py-4 border-b border-[#E2DDD2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] sm:w-72">
            <Search
              className="w-4 h-4 text-[#6B7686] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, ref ID, school, phone…"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#D5CFC2] bg-white text-[#1C2430] placeholder:text-[#8A94A3] focus:outline-none focus:border-[#102340] focus:ring-2 focus:ring-[#B5892E]/25"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-[#F3EFE6] border border-[#E2DDD2]">
            {(['All', 'Offline', 'Online'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setModeFilter(option)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  modeFilter === option
                    ? 'bg-white text-[#102340] shadow-xs'
                    : 'text-[#525E70] hover:text-[#102340]'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleMultiSelectMode}
            disabled={registrations.length === 0}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
              multiSelectMode
                ? 'bg-[#102340] text-white border-[#102340]'
                : 'text-[#102340] bg-[#F8F6F1] border-[#D5CFC2] hover:bg-[#EFECE4]'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{multiSelectMode ? 'Done Selecting' : 'Select Multiple'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadAuthorizedData(user.uid)}
            disabled={listLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#102340] bg-[#F8F6F1] border border-[#D5CFC2] rounded-lg hover:bg-[#EFECE4] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${listLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRegistrations.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#102340] rounded-lg hover:bg-[#19345E] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Multi-Select Bulk Action Bar */}
      {multiSelectMode && (
        <div className="px-6 py-3 bg-[#F8F6F1] border-b border-[#E2DDD2] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#102340]">
            <span className="font-semibold tabular-nums-strict">
              {selectedIds.size} selected
            </span>
            <button
              type="button"
              onClick={toggleSelectAllFiltered}
              disabled={filteredRegistrations.length === 0}
              className="text-xs font-medium text-[#102340] underline underline-offset-2 decoration-[#B5892E] hover:text-[#19345E] disabled:opacity-50 cursor-pointer"
            >
              {allFilteredSelected
                ? 'Unselect All'
                : `Select All (${filteredRegistrations.length})`}
            </button>
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-xs text-[#525E70] hover:text-[#102340] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleRequestBulkDelete}
              disabled={selectedIds.size === 0 || deleting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete Selected ({selectedIds.size})</span>
            </button>
            <button
              type="button"
              onClick={toggleMultiSelectMode}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#525E70] bg-white border border-[#D5CFC2] rounded-lg hover:text-[#102340] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {/* Table Area */}
      <div className="p-6">
        {listError && (
          <div
            role="alert"
            className="mb-4 p-4 rounded-lg border border-red-200 bg-red-50 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-red-900">{listError}</p>
          </div>
        )}

        {listLoading && registrations.length === 0 ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#525E70]">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Loading registrations…</span>
          </div>
        ) : filteredRegistrations.length === 0 ? (
          <div className="py-14 text-center">
            <p className="font-display text-lg font-medium text-[#102340]">
              No registrations found
            </p>
            <p className="mt-1.5 text-sm text-[#525E70]">
              Submitted GEST Class IX student registrations will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2DDD2] text-xs font-medium text-[#525E70]">
                  {multiSelectMode && (
                    <th className="py-3 pr-3 w-8">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAllFiltered}
                        aria-label="Select all visible registrations"
                        className="w-4 h-4 rounded border-[#B8B0A0] accent-[#102340] cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="py-3 pr-4 whitespace-nowrap">Reference ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Student &amp; Parent</th>
                  <th className="py-3 px-4 whitespace-nowrap">Contact</th>
                  <th className="py-3 px-4 whitespace-nowrap">Current School &amp; Class</th>
                  <th className="py-3 px-4 whitespace-nowrap">Exam Mode</th>
                  <th className="py-3 px-4 whitespace-nowrap">Submitted</th>
                  <th className="py-3 pl-4 whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {filteredRegistrations.map((item) => {
                  const isSelected = selectedIds.has(item.docId);
                  return (
                    <tr
                      key={item.docId}
                      onClick={multiSelectMode ? () => toggleRowSelection(item.docId) : undefined}
                      className={`transition-colors align-top ${
                        multiSelectMode ? 'cursor-pointer' : ''
                      } ${isSelected ? 'bg-[#F5F0E4]' : 'hover:bg-[#FAF8F4]'}`}
                    >
                      {multiSelectMode && (
                        <td className="py-3.5 pr-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRowSelection(item.docId)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Select ${item.studentName}`}
                            className="w-4 h-4 rounded border-[#B8B0A0] accent-[#102340] cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-3.5 pr-4 font-mono text-xs font-medium text-[#102340] whitespace-nowrap tabular-nums-strict">
                        {item.referenceId}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-11 rounded border border-[#D5CFC2] bg-[#F8F6F1] overflow-hidden flex items-center justify-center shrink-0">
                            {item.photoDataUrl ? (
                              <img
                                src={item.photoDataUrl}
                                alt={item.studentName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <UserRound className="w-4 h-4 text-[#9AA3B0]" aria-hidden="true" />
                            )}
                          </div>
                          <div>
                            <div className="font-medium text-[#102340]">{item.studentName}</div>
                            <div className="text-xs text-[#525E70] mt-0.5">
                              Parent: {item.parentName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-xs text-[#102340] whitespace-nowrap tabular-nums-strict">
                          +91 {item.phone}
                        </div>
                        <div className="text-xs text-[#525E70] mt-0.5 break-all">{item.email}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-[#102340]">{item.currentSchool}</div>
                        <div className="text-xs text-[#525E70] mt-0.5">
                          {item.currentClass} · Applying {item.applyingClass}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-medium text-[#936D20]">{item.examMode}</span>
                        <div className="text-xs text-[#525E70]">{item.examFormat}</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono text-xs text-[#525E70] tabular-nums-strict">
                        {item.createdAtDisplay}
                      </td>
                      <td
                        className="py-3.5 pl-4 whitespace-nowrap text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadRowAdmitCard(item)}
                            title="Download Admit Card PDF"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#102340] bg-[#F8F6F1] border border-[#D5CFC2] rounded-md hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteRecords([item])}
                            title={`Delete ${item.studentName}`}
                            aria-label={`Delete registration for ${item.studentName}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {pendingDeleteRecords && pendingDeleteRecords.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102340]/50 p-4"
        >
          <div className="w-full max-w-md bg-white border border-[#E2DDD2] rounded-xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#FAF8F4] border-b border-[#E2DDD2] flex items-center justify-between">
              <h2
                id="delete-confirm-title"
                className="font-display text-lg font-semibold text-[#102340]"
              >
                {pendingDeleteRecords.length === 1
                  ? 'Delete Registration?'
                  : `Delete ${pendingDeleteRecords.length} Registrations?`}
              </h2>
              <button
                type="button"
                onClick={() => !deleting && setPendingDeleteRecords(null)}
                disabled={deleting}
                aria-label="Close dialog"
                className="p-1 text-[#525E70] hover:text-[#102340] cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm text-[#525E70]">
              {pendingDeleteRecords.length === 1 ? (
                <p className="leading-relaxed">
                  This will permanently remove{' '}
                  <span className="font-semibold text-[#102340]">
                    {pendingDeleteRecords[0].studentName}
                  </span>{' '}
                  (
                  <span className="font-mono text-xs text-[#102340]">
                    {pendingDeleteRecords[0].referenceId}
                  </span>
                  ) from the database. This action cannot be undone.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <p className="leading-relaxed">
                    This will permanently delete{' '}
                    <span className="font-semibold text-[#102340]">
                      {pendingDeleteRecords.length} selected student registrations
                    </span>{' '}
                    from the database. This action cannot be undone.
                  </p>
                  <ul className="max-h-36 overflow-y-auto rounded-lg border border-[#E2DDD2] bg-[#FAF8F4] divide-y divide-[#EFECE4] text-xs">
                    {pendingDeleteRecords.slice(0, 6).map((rec) => (
                      <li
                        key={rec.docId}
                        className="px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="font-medium text-[#102340] truncate">
                          {rec.studentName}
                        </span>
                        <span className="font-mono text-[#525E70] shrink-0">
                          {rec.referenceId}
                        </span>
                      </li>
                    ))}
                    {pendingDeleteRecords.length > 6 && (
                      <li className="px-3 py-2 text-[#525E70]">
                        …and {pendingDeleteRecords.length - 6} more
                      </li>
                    )}
                  </ul>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingDeleteRecords(null)}
                  disabled={deleting}
                  className="px-4 py-2 text-xs sm:text-sm font-medium text-[#525E70] bg-white border border-[#D5CFC2] rounded-lg hover:text-[#102340] disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete()}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-65 cursor-pointer"
                >
                  {deleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Deleting…</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {pendingDeleteRecords.length === 1
                          ? 'Delete Registration'
                          : `Delete ${pendingDeleteRecords.length} Records`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
