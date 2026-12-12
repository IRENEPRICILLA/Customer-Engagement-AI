import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, hasAtLeast } from '@/lib/auth';
import AppLayout, { AccessDenied, NotFound } from '@/components/AppLayout';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import Dashboard from '@/pages/Dashboard';
import Leads from '@/pages/Leads';
import LeadDetail from '@/pages/LeadDetail';
import Customers from '@/pages/Customers';
import CustomerDetail from '@/pages/CustomerDetail';
import CallAnalytics from '@/pages/CallAnalytics';
import WhatsAppAnalytics from '@/pages/WhatsAppAnalytics';
import Workflows from '@/pages/Workflows';
import FollowUps from '@/pages/FollowUps';
import AiIntelligence from '@/pages/AiIntelligence';
import SentimentAnalysis from '@/pages/SentimentAnalysis';
import ConversionInsights from '@/pages/ConversionInsights';
import DropOffAnalysis from '@/pages/DropOffAnalysis';
import BusinessAdvisor from '@/pages/BusinessAdvisor';
import NlAnalytics from '@/pages/NlAnalytics';
import Reports from '@/pages/Reports';
import AuditLogs from '@/pages/AuditLogs';
import Users from '@/pages/Users';
import Organization from '@/pages/Organization';
import Integrations from '@/pages/Integrations';
import Settings from '@/pages/Settings';
import type { ReactNode } from 'react';

function Protected({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-neutral-300 border-t-neutral-600 rounded-full animate-spin" />
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RoleRoute({ min, children }: { min: 'manager' | 'admin'; children: ReactNode }) {
  const { profile } = useAuth();
  if (!hasAtLeast(profile?.role ?? null, min)) return <AccessDenied />;
  return <>{children}</>;
}

function Shell() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route element={<Protected><AppLayout /></Protected>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/leads" element={<Leads />} />
        <Route path="/leads/:id" element={<LeadDetail />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/customers/:id" element={<CustomerDetail />} />
        <Route path="/calls" element={<CallAnalytics />} />
        <Route path="/whatsapp" element={<WhatsAppAnalytics />} />
        <Route path="/workflows" element={<Workflows />} />
        <Route path="/follow-ups" element={<FollowUps />} />
        <Route path="/ai-intelligence" element={<RoleRoute min="manager"><AiIntelligence /></RoleRoute>} />
        <Route path="/sentiment" element={<RoleRoute min="manager"><SentimentAnalysis /></RoleRoute>} />
        <Route path="/conversion-insights" element={<RoleRoute min="manager"><ConversionInsights /></RoleRoute>} />
        <Route path="/drop-off" element={<RoleRoute min="manager"><DropOffAnalysis /></RoleRoute>} />
        <Route path="/advisor" element={<RoleRoute min="manager"><BusinessAdvisor /></RoleRoute>} />
        <Route path="/nl-analytics" element={<RoleRoute min="manager"><NlAnalytics /></RoleRoute>} />
        <Route path="/reports" element={<RoleRoute min="manager"><Reports /></RoleRoute>} />
        <Route path="/audit-logs" element={<RoleRoute min="manager"><AuditLogs /></RoleRoute>} />
        <Route path="/users" element={<RoleRoute min="admin"><Users /></RoleRoute>} />
        <Route path="/organization" element={<RoleRoute min="admin"><Organization /></RoleRoute>} />
        <Route path="/integrations" element={<RoleRoute min="admin"><Integrations /></RoleRoute>} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/access-denied" element={<AccessDenied />} />
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </AuthProvider>
  );
}
