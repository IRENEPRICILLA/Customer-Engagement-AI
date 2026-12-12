import { useEffect, useState } from 'react';
import { NavLink, useLocation, Outlet, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Users, UserCircle, Phone, MessageCircle, Workflow, CheckSquare,
  Sparkles, Smile, TrendingDown, GitBranch, GraduationCap, MessageSquareText,
  FileBarChart, ShieldCheck, UserCog, Building2, Plug, Bell, LogOut, Menu, X,
  Ban, HelpCircle,
} from 'lucide-react';
import { useAuth, hasAtLeast } from '@/lib/auth';
import type { Role } from '@/lib/supabase';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  minRole?: 'manager' | 'admin';
  group: string;
}

const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, group: 'Engagement' },
  { to: '/leads', label: 'Leads', icon: Users, group: 'Engagement' },
  { to: '/customers', label: 'Customers', icon: UserCircle, group: 'Engagement' },
  { to: '/calls', label: 'Call Analytics', icon: Phone, group: 'Engagement' },
  { to: '/whatsapp', label: 'WhatsApp Analytics', icon: MessageCircle, group: 'Engagement' },
  { to: '/workflows', label: 'Workflows', icon: Workflow, group: 'Engagement' },
  { to: '/follow-ups', label: 'Follow-ups', icon: CheckSquare, group: 'Engagement' },
  { to: '/ai-intelligence', label: 'AI Intelligence', icon: Sparkles, group: 'Intelligence', minRole: 'manager' },
  { to: '/sentiment', label: 'Sentiment Analysis', icon: Smile, group: 'Intelligence', minRole: 'manager' },
  { to: '/conversion-insights', label: 'Conversion Insights', icon: TrendingDown, group: 'Intelligence', minRole: 'manager' },
  { to: '/drop-off', label: 'Drop-off Analysis', icon: GitBranch, group: 'Intelligence', minRole: 'manager' },
  { to: '/advisor', label: 'Business Advisor', icon: GraduationCap, group: 'Intelligence', minRole: 'manager' },
  { to: '/nl-analytics', label: 'Ask Analytics', icon: MessageSquareText, group: 'Intelligence', minRole: 'manager' },
  { to: '/reports', label: 'Reports', icon: FileBarChart, group: 'Administration', minRole: 'manager' },
  { to: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck, group: 'Administration', minRole: 'manager' },
  { to: '/users', label: 'User Management', icon: UserCog, group: 'Administration', minRole: 'admin' },
  { to: '/organization', label: 'Organization', icon: Building2, group: 'Administration', minRole: 'admin' },
  { to: '/integrations', label: 'Integrations', icon: Plug, group: 'Administration', minRole: 'admin' },
  { to: '/settings', label: 'Profile Settings', icon: Bell, group: 'Administration' },
];

const ROLE_ORDER: Record<Role, number> = { employee: 0, manager: 1, admin: 2 };

export default function AppLayout() {
  const { profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const role = profile?.role ?? 'employee';
  const visible = NAV.filter((item) => !item.minRole || ROLE_ORDER[role] >= ROLE_ORDER[item.minRole]);
  const groups = ['Engagement', 'Intelligence', 'Administration'];

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2.5 px-5 h-16 border-b border-neutral-200/60">
        <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center">
          <Bar />
        </div>
        <span className="font-semibold text-neutral-900">Pulse Intelligence</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {groups.map((g) => {
          const items = visible.filter((i) => i.group === g);
          if (!items.length) return null;
          return (
            <div key={g}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">{g}</p>
              <div className="space-y-0.5">
                {items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-colors ${
                        isActive
                          ? 'bg-blue-50 text-blue-700 font-medium'
                          : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                      }`
                    }
                  >
                    <item.icon className="w-[18px] h-[18px] shrink-0" />
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-neutral-200/60 p-3">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center text-sm font-medium text-neutral-600">
            {(profile?.full_name || profile?.email || '?').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-neutral-900 truncate">{profile?.full_name || 'User'}</p>
            <p className="text-xs text-neutral-500 capitalize">{role}</p>
          </div>
          <button
            onClick={async () => { await signOut(); navigate('/login'); }}
            title="Sign out"
            className="p-2 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F5F7]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:w-60 lg:block bg-white border-r border-neutral-200/60 z-30">
        {sidebar}
      </aside>

      {/* Mobile top bar */}
      <div className="lg:hidden sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-neutral-200/60 h-14 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center"><Bar /></div>
          <span className="font-semibold text-neutral-900 text-sm">Pulse Intelligence</span>
        </div>
        <button onClick={() => setMobileOpen(true)} className="p-2 text-neutral-600" aria-label="Open menu">
          <Menu className="w-5 h-5" />
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="fixed inset-0 bg-black/30 z-40 lg:hidden"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 w-64 bg-white z-50 lg:hidden"
              initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            >
              <button onClick={() => setMobileOpen(false)} className="absolute top-4 right-4 p-1.5 text-neutral-400" aria-label="Close menu">
                <X className="w-5 h-5" />
              </button>
              {sidebar}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main className="lg:pl-60">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function Bar() {
  return <LayoutDashboard className="w-4 h-4 text-white" />;
}

export function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-14 h-14 rounded-full bg-red-50 text-red-500 flex items-center justify-center mb-4">
        <Ban className="w-7 h-7" />
      </div>
      <h1 className="text-xl font-semibold text-neutral-900">Access denied</h1>
      <p className="text-sm text-neutral-500 mt-2 max-w-sm">
        Your role does not have permission to view this page. Contact your administrator if you believe this is a mistake.
      </p>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-14 h-14 rounded-full bg-neutral-100 text-neutral-400 flex items-center justify-center mb-4">
        <HelpCircle className="w-7 h-7" />
      </div>
      <h1 className="text-xl font-semibold text-neutral-900">Page not found</h1>
      <p className="text-sm text-neutral-500 mt-2">The page you're looking for doesn't exist or has moved.</p>
    </div>
  );
}
