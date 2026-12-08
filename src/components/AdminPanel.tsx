import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  FileDown,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  UserRound,
} from 'lucide-react';
import { downloadAdmitCardPdf } from '../lib/admitCardPdf';
import {
  APPLYING_CLASS,
  CurrentClassOption,
  EXAM_FORMAT,
  EXAM_FULL_NAME,
  EXAM_SHORT_NAME,
  ExamModeOption,
  SCHOOL_NAME,
} from '../lib/validation';

interface AdminRegistrationItem {
  docId: string;
  referenceId: string;
  studentName: string;
  parentName: string;
  email: string;
  phone: string;
  currentSchool: string;
  currentClass: string;
  applyingClass: string;
  examMode: string;
  examFormat: string;
  subjects: string[];
  photoDataUrl: string;
  createdAt: string;
}

interface AdminStats {
  total: number;
  offlineCount: number;
  onlineCount: number;
}

interface AdminPanelProps {
  onBack: () => void;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function AdminPanel({ onBack }: AdminPanelProps) {
  // Bearer token kept strictly in React memory (never localStorage or sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [signedInId, setSignedInId] = useState<string>('');

  const [statusLoading, setStatusLoading] = useState(true);
  const [isConfigured, setIsConfigured] = useState<boolean>(true);

  // Auth form fields
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Registrations dashboard state
  const [registrations, setRegistrations] = useState<AdminRegistrationItem[]>([]);
  const [stats, setStats] = useState<AdminStats>({
    total: 0,
    offlineCount: 0,
    onlineCount: 0,
  });
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [modeFilter, setModeFilter] = useState<'All' | 'Offline' | 'Online'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    async function loadStatus() {
      try {
        const res = await fetch('/api/admin/status');
        if (!res.ok) throw new Error('Unable to reach server.');
        const data = (await res.json()) as { configured: boolean };
        if (active) {
          setIsConfigured(Boolean(data.configured));
        }
      } catch {
        if (active) {
          setAuthError('Unable to check admin login status. Please refresh and try again.');
        }
      } finally {
        if (active) setStatusLoading(false);
      }
    }
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const fetchRegistrations = useCallback(
    async (authToken: string) => {
      setListLoading(true);
      setListError(null);
      try {
        const params = new URLSearchParams();
        if (modeFilter !== 'All') params.set('mode', modeFilter);
        if (searchQuery.trim()) params.set('search', searchQuery.trim());

        const res = await fetch(`/api/admin/registrations?${params.toString()}`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });

        if (res.status === 401) {
          setToken(null);
          setSignedInId('');
          setAuthError('Your session expired. Please sign in again.');
          return;
        }

        if (!res.ok) {
          throw new Error('Could not load student registrations.');
        }

        const data = (await res.json()) as {
          stats: AdminStats;
          registrations: AdminRegistrationItem[];
        };
        setStats(data.stats);
        setRegistrations(data.registrations);
      } catch (err) {
        setListError(err instanceof Error ? err.message : 'Failed to load registrations.');
      } finally {
        setListLoading(false);
      }
    },
    [modeFilter, searchQuery],
  );

  useEffect(() => {
    if (!token) return;
    const timer = window.setTimeout(() => {
      void fetchRegistrations(token);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [token, fetchRegistrations]);

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (loginId.trim().length < 3) {
      setAuthError('Login ID must be at least 3 characters.');
      return;
    }
    if (password.length < 8) {
      setAuthError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: loginId.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        loginId?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Could not complete admin setup.');
        return;
      }
      setIsConfigured(true);
      setToken(data.token);
      setSignedInId(data.loginId || loginId.trim());
      setPassword('');
      setConfirmPassword('');
    } catch {
      setAuthError('Network error while setting up admin credentials.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!loginId.trim() || !password) {
      setAuthError('Please enter both Login ID and Password.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: loginId.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        loginId?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Invalid Login ID or Password.');
        return;
      }
      setToken(data.token);
      setSignedInId(data.loginId || loginId.trim());
      setPassword('');
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    const activeToken = token;
    setToken(null);
    setSignedInId('');
    setRegistrations([]);
    if (activeToken) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeToken}` },
        });
      } catch {
        // Session already cleared in memory
      }
    }
  };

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

    const rows = registrations.map((item) => [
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
      new Date(item.createdAt).toLocaleString('en-IN'),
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

  const handleDownloadRowAdmitCard = (item: AdminRegistrationItem) => {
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
      submittedAtDisplay: new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(item.createdAt)),
    });
  };

  // Unauthenticated view: First-run Setup or Login Card
  if (!token) {
    return (
      <main className="w-full max-w-md bg-white border border-[#E2DDD2] rounded-xl overflow-hidden shadow-[0_1px_3px_rgba(16,35,64,0.06)]">
        <div className="bg-[#102340] px-6 py-6 border-b-[3px] border-[#B5892E]">
          <p className="text-xs font-medium tracking-[0.14em] text-[#E5C985]">{SCHOOL_NAME}</p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-white">
            GEST Admin Panel
          </h1>
          <p className="mt-1.5 text-xs text-[#D6DFEC]">
            {statusLoading
              ? 'Checking admin configuration…'
              : isConfigured
                ? 'Authorized school staff sign-in'
                : 'One-time setup to claim your admin Login ID & Password'}
          </p>
        </div>

        <div className="p-6 sm:p-7">
          {statusLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#525E70]">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Loading…</span>
            </div>
          ) : (
            <>
              {authError && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-lg border border-red-200 bg-red-50 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs sm:text-sm text-red-900">{authError}</p>
                </div>
              )}

              {!isConfigured && (
                <div className="mb-5 p-3.5 rounded-lg bg-[#F8F6F1] border border-[#E2DDD2] text-xs text-[#525E70] leading-relaxed">
                  Set your school Admin Login ID and Password once below. Credentials are securely hashed on the server, and this setup screen locks automatically once saved.
                </div>
              )}

              <form
                onSubmit={isConfigured ? handleLoginSubmit : handleSetupSubmit}
                className="space-y-4"
              >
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
                      autoComplete={isConfigured ? 'current-password' : 'new-password'}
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

                {!isConfigured && (
                  <div>
                    <label
                      htmlFor="admin-confirm-password"
                      className="block text-sm font-medium text-[#1C2430]"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="admin-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="mt-1.5 w-full rounded-lg border border-[#D5CFC2] bg-white px-3.5 py-2.5 text-sm text-[#1C2430] placeholder:text-[#8A94A3] focus:outline-none focus:border-[#102340] focus:ring-2 focus:ring-[#B5892E]/25"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#102340] rounded-lg hover:bg-[#19345E] disabled:opacity-65 transition-colors cursor-pointer"
                >
                  {authSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>{isConfigured ? 'Signing In…' : 'Saving Credentials…'}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      <span>{isConfigured ? 'Sign In' : 'Save & Open Admin Panel'}</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}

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

  // Authenticated Admin Dashboard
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
            Signed in as <span className="font-mono text-white">{signedInId}</span>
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

          {/* Exam Mode Segmented Filter */}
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

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void fetchRegistrations(token)}
            disabled={listLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#102340] bg-[#F8F6F1] border border-[#D5CFC2] rounded-lg hover:bg-[#EFECE4] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${listLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={registrations.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#102340] rounded-lg hover:bg-[#19345E] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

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
        ) : registrations.length === 0 ? (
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
                  <th className="py-3 pr-4 whitespace-nowrap">Reference ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Student &amp; Parent</th>
                  <th className="py-3 px-4 whitespace-nowrap">Contact</th>
                  <th className="py-3 px-4 whitespace-nowrap">Current School &amp; Class</th>
                  <th className="py-3 px-4 whitespace-nowrap">Exam Mode</th>
                  <th className="py-3 px-4 whitespace-nowrap">Submitted</th>
                  <th className="py-3 pl-4 whitespace-nowrap text-right">Admit Card</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {registrations.map((item) => (
                  <tr key={item.docId} className="hover:bg-[#FAF8F4] transition-colors align-top">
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
                      {new Intl.DateTimeFormat('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(item.createdAt))}
                    </td>
                    <td className="py-3.5 pl-4 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => handleDownloadRowAdmitCard(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#102340] bg-[#F8F6F1] border border-[#D5CFC2] rounded-md hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
