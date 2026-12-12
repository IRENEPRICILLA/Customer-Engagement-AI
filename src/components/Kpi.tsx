import { motion } from 'framer-motion';
import {
  Users, UserPlus, UserCheck, TrendingUp, Timer, CheckCircle2, Activity,
  RefreshCw, Phone, MessageCircle, ArrowUpRight, ArrowDownRight, Minus,
} from 'lucide-react';
import { type ReactNode } from 'react';
import { AnimatedNumber } from './ui';
import { useFilters } from '@/lib/filters';
import type { DateRange } from '@/lib/types';
import type { Kpis } from '@/lib/analytics';

interface TrendProps {
  value: number | null | undefined;
  prev: number | null | undefined;
  invert?: boolean;
}

function Trend({ value, prev, invert = false }: TrendProps) {
  if (value == null || prev == null || prev === 0) {
    return <span className="text-xs text-neutral-400">No prior data</span>;
  }
  const delta = ((value - prev) / prev) * 100;
  const positive = invert ? delta < 0 : delta > 0;
  const Icon = Math.abs(delta) < 0.05 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${Math.abs(delta) < 0.05 ? 'text-neutral-500' : positive ? 'text-emerald-600' : 'text-red-500'}`}>
      <Icon className="w-3.5 h-3.5" />
      {Math.abs(delta).toFixed(1)}% vs previous
    </span>
  );
}

interface KpiCardProps {
  icon: ReactNode;
  label: string;
  value: number;
  format?: (n: number) => string;
  suffix?: string;
  trend?: { value: number | null; prev: number | null; invert?: boolean };
  delay?: number;
  hint?: string;
}

export function KpiCard({ icon, label, value, format, suffix, trend, delay = 0, hint }: KpiCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      className="bg-white rounded-[22px] border border-neutral-200/70 p-5 hover:shadow-[0_4px_16px_rgba(0,0,0,0.06)] transition-shadow"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">{icon}</div>
      </div>
      <p className="text-2xl font-semibold text-neutral-900 tracking-tight">
        <AnimatedNumber value={value} format={format} />
        {suffix && <span className="text-base font-medium text-neutral-500 ml-0.5">{suffix}</span>}
      </p>
      <p className="text-sm text-neutral-500 mt-0.5">{label}</p>
      <div className="mt-2">
        {trend ? <Trend {...trend} /> : hint ? <span className="text-xs text-neutral-400">{hint}</span> : null}
      </div>
    </motion.div>
  );
}

export function RangePicker() {
  const range = useFilters((s) => s.range);
  const setRange = useFilters((s) => s.setRange);
  const options: Array<{ v: DateRange; label: string }> = [
    { v: '7d', label: '7 days' },
    { v: '30d', label: '30 days' },
    { v: '90d', label: '90 days' },
  ];
  return (
    <div className="inline-flex bg-neutral-100 rounded-xl p-0.5" role="tablist" aria-label="Date range">
      {options.map((o) => (
        <button
          key={o.v}
          role="tab"
          aria-selected={range === o.v}
          onClick={() => setRange(o.v)}
          className={`px-3.5 py-1.5 text-sm rounded-[10px] transition-all font-medium ${
            range === o.v ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500 hover:text-neutral-800'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function kpiCards(k: Kpis) {
  return [
    { icon: <Users className="w-[18px] h-[18px]" />, label: 'Total leads', value: k.totalLeads },
    { icon: <UserCheck className="w-[18px] h-[18px]" />, label: 'Total customers', value: k.totalCustomers },
    { icon: <UserPlus className="w-[18px] h-[18px]" />, label: 'New leads', value: k.newLeads, trend: { value: k.newLeads, prev: k.prev?.newLeads ?? null } },
    { icon: <TrendingUp className="w-[18px] h-[18px]" />, label: 'Converted leads', value: k.converted, trend: { value: k.converted, prev: k.prev?.converted ?? null } },
    { icon: <TrendingUp className="w-[18px] h-[18px]" />, label: 'Conversion rate', value: k.conversionRate ?? 0, format: (n: number) => n.toFixed(1), suffix: '%', trend: { value: k.conversionRate, prev: k.prev?.conversionRate ?? null }, hint: k.conversionRate == null ? 'No eligible leads' : undefined },
    { icon: <Timer className="w-[18px] h-[18px]" />, label: 'Avg response time', value: k.avgResponseHours ?? 0, format: (n: number) => n.toFixed(1), suffix: 'h', hint: k.avgResponseHours == null ? 'No response data' : undefined },
    { icon: <CheckCircle2 className="w-[18px] h-[18px]" />, label: 'Follow-up completion', value: k.followUpCompletion ?? 0, format: (n: number) => n.toFixed(0), suffix: '%', trend: { value: k.followUpCompletion, prev: k.prev?.followUpCompletion ?? null }, hint: k.followUpCompletion == null ? 'No due follow-ups' : undefined },
    { icon: <Activity className="w-[18px] h-[18px]" />, label: 'Customer engagement', value: k.engagementScore, format: (n: number) => Math.round(n).toString(), suffix: '/100' },
    { icon: <RefreshCw className="w-[18px] h-[18px]" />, label: 'Reactivation rate', value: k.reactivationRate ?? 0, format: (n: number) => n.toFixed(0), suffix: '%', hint: k.reactivationRate == null ? 'No inactive customers' : undefined },
    { icon: <Phone className="w-[18px] h-[18px]" />, label: 'Calls in period', value: k.callsTotal, trend: { value: k.callsTotal, prev: k.prev?.callsTotal ?? null } },
    { icon: <MessageCircle className="w-[18px] h-[18px]" />, label: 'WhatsApp messages', value: k.whatsappTotal, trend: { value: k.whatsappTotal, prev: k.prev?.whatsappTotal ?? null } },
  ];
}
