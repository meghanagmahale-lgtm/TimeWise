import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Building2,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Cpu,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useTimeWise } from '../../context/TimeWiseContext.tsx';
import { ChatInterface } from '../chatbot/ChatInterface.tsx';

interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Institutional Data', path: '/institutional-data', icon: Building2 },
  { label: 'Subject Management', path: '/subjects', icon: BookOpen },
  { label: 'Faculty Availability', path: '/faculty-availability', icon: CalendarClock },
  { label: 'Timetable Generator', path: '/generator', icon: Cpu },
  { label: 'Timetable Viewer', path: '/timetable-viewer', icon: CalendarDays },
  { label: 'Conflict Resolution', path: '/conflicts', icon: AlertTriangle },
  { label: 'TimeWise AI Assistant', path: '/assistant', icon: Bot },
  { label: 'Reports & Export', path: '/reports', icon: BarChart3 },
  { label: 'Settings', path: '/settings', icon: Settings },
];

export function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    settings,
    notifications,
    markAllNotificationsRead,
    toasts,
    dismissToast,
    isChatDrawerOpen,
    setIsChatDrawerOpen,
    theme,
    toggleTheme,
    batches,
    faculty,
    subjects,
    rooms,
    globalSearch,
    setGlobalSearch,
  } = useTimeWise();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const currentNav = NAV_ITEMS.find((item) => item.path === location.pathname) ?? NAV_ITEMS[0];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const items: { label: string; kind: string; path: string }[] = [];
    batches.forEach((b) => {
      if (b.name.toLowerCase().includes(q)) {
        items.push({ label: `${b.name} (Sem ${b.semester})`, kind: 'Batch', path: '/timetable-viewer' });
      }
    });
    faculty.forEach((f) => {
      if (f.name.toLowerCase().includes(q) || f.facultyCode.toLowerCase().includes(q)) {
        items.push({ label: f.name, kind: 'Faculty', path: '/faculty-availability' });
      }
    });
    subjects.forEach((s) => {
      if (s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)) {
        items.push({ label: `${s.code} · ${s.name}`, kind: 'Subject', path: '/subjects' });
      }
    });
    rooms.forEach((r) => {
      if (r.name.toLowerCase().includes(q)) {
        items.push({ label: `${r.name} (${r.type})`, kind: 'Room', path: '/institutional-data' });
      }
    });
    return items.slice(0, 6);
  }, [globalSearch, batches, faculty, subjects, rooms]);

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] dark:bg-[#070E1A] text-[#0A1628] dark:text-slate-100 transition-colors duration-200">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Persistent Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-white dark:bg-[#0B1526] border-r border-slate-200/80 dark:border-slate-800/80 shadow-xs transition-all duration-200 lg:static ${
          collapsed ? 'w-[78px]' : 'w-[260px]'
        } ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand lockup */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-3 text-left min-w-0"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0A1628] via-[#1E3A8A] to-[#2563EB] text-white shadow-sm shadow-blue-900/20">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="4" width="18" height="17" rx="3" className="stroke-sky-300" />
                <path d="M8 2v4M16 2v4M3 10h18" />
                <path d="M9 14l2 2 4-4" className="stroke-white" />
              </svg>
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-base font-bold tracking-tight text-[#0A1628] dark:text-white truncate">
                  TimeWise
                </div>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setMobileMenuOpen(false)}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-[#1D4ED8]/10 via-[#2563EB]/10 to-[#0EA5E9]/10 text-[#1D4ED8] dark:from-blue-500/20 dark:to-sky-500/10 dark:text-sky-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-[#0A1628] dark:hover:text-slate-100'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#2563EB] dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* User profile section at bottom */}
        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="w-full flex items-center gap-3 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-left"
          >
            {!avatarError ? (
              <img
                src="/src/assets/images/avatar_academic_admin_1797097107870.jpg"
                alt="Dr. Eleanor Vance"
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="h-9 w-9 shrink-0 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1D4ED8] to-[#0EA5E9] text-white text-xs font-semibold">
                EV
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0A1628] dark:text-white truncate">
                  Dr. Eleanor Vance
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">Academic Dean</div>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Header */}
        <header className="h-16 bg-white/90 dark:bg-[#0B1526]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          {/* Left: Mobile toggle + Breadcrumb & Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span>TimeWise</span>
                <span aria-hidden="true">/</span>
                <span className="text-[#1D4ED8] dark:text-sky-400 font-medium truncate">
                  {currentNav.label}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-[#0A1628] dark:text-white truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          {/* Right: Global Search + Academic Year + Theme Toggle + Notifications */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            {/* Global Search */}
            <div className="relative hidden md:block w-60 lg:w-72">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search batches, faculty, rooms..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 pl-9 pr-3 py-1.5 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              {searchFocused && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 z-40">
                  {searchResults.map((res, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onMouseDown={() => {
                        navigate(res.path);
                        setGlobalSearch('');
                      }}
                      className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800 text-xs"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                        {res.label}
                      </span>
                      <span className="text-slate-400 ml-2 shrink-0">{res.kind}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Academic Year */}
            <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0">
              <span className="text-slate-400 dark:text-slate-500">Academic Year</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-medium text-[#0A1628] dark:text-slate-200 tabular-nums">
                {settings.academicYear}
              </span>
            </div>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-sky-400" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#0EA5E9] px-1 text-[10px] font-semibold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl z-40 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs font-medium text-[#1D4ED8] dark:text-sky-400 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500 text-center">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={`w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                            !n.read ? 'bg-blue-50/40 dark:bg-blue-950/30' : ''
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {n.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                            {n.message}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                            {new Date(n.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Floating TimeWise AI Assistant button */}
      {location.pathname !== '/assistant' && (
        <button
          type="button"
          onClick={() => setIsChatDrawerOpen(true)}
          className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0A1628] via-[#1E3A8A] to-[#2563EB] hover:from-[#1E3A8A] hover:to-[#0EA5E9] text-white px-4 py-3 text-sm font-medium shadow-lg shadow-blue-900/25 transition-all"
          aria-label="Open TimeWise AI Assistant"
        >
          <Bot className="h-4 w-4 text-sky-300" />
          <span className="hidden sm:inline">Ask TimeWise AI</span>
        </button>
      )}

      {/* Slide-Over AI Chat Drawer */}
      {isChatDrawerOpen && location.pathname !== '/assistant' && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[2px]">
          <div className="w-full max-w-md h-full bg-white dark:bg-[#0B1526] shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                Quick Assistant
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsChatDrawerOpen(false);
                    navigate('/assistant');
                  }}
                  className="text-xs font-medium text-[#1D4ED8] dark:text-sky-400 hover:underline"
                >
                  Open full view
                </button>
                <button
                  type="button"
                  onClick={() => setIsChatDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label="Close AI drawer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 p-3">
              <ChatInterface compact onNavigate={() => setIsChatDrawerOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="no-print fixed bottom-5 left-5 z-50 space-y-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start gap-3 rounded-2xl border bg-white dark:bg-slate-900 p-3.5 shadow-xl ${
              t.type === 'error'
                ? 'border-red-200 dark:border-red-900/60'
                : t.type === 'warning'
                ? 'border-amber-200 dark:border-amber-900/60'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div
                className={`text-xs font-semibold ${
                  t.type === 'error'
                    ? 'text-red-700 dark:text-red-400'
                    : t.type === 'warning'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {t.title}
              </div>
              {t.message && (
                <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{t.message}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
