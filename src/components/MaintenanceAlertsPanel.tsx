import React from 'react';
import { X, Bell, Check, Wrench, AlertTriangle, Info } from 'lucide-react';
import type { BikeState, MaintenanceAlert } from '../sim/physics';

interface MaintenanceAlertsPanelProps {
  alerts: MaintenanceAlert[];
  bikeState: BikeState;
  onMarkAllRead: () => void;
  onEnablePush: () => void;
  pushPermission: NotificationPermission | 'unsupported';
  onClose: () => void;
}

function formatAge(ts: number): string {
  const mins = Math.max(1, Math.round((Date.now() - ts) / 60000));
  if (mins < 60) return `${mins}m ago`;
  return `${Math.round(mins / 60)}h ago`;
}

export const MaintenanceAlertsPanel: React.FC<MaintenanceAlertsPanelProps> = ({
  alerts,
  bikeState,
  onMarkAllRead,
  onEnablePush,
  pushPermission,
  onClose,
}) => {
  return (
    <section
      role="dialog"
      aria-label="Maintenance Alerts and Diagnostics"
      className="fixed top-16 right-4 z-30 w-[min(360px,calc(100vw-2rem))] rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0f151e] shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-sky-500" aria-hidden="true" />
          <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
            Maintenance Alerts
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close maintenance alerts"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Compact Health Summary */}
      <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-white/10 border-b border-slate-200 dark:border-white/10 text-center py-2.5 bg-slate-50/70 dark:bg-white/[0.02]">
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Brake Pads</div>
          <div className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100">
            {bikeState.brakePadHealthPct}%
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Rear Tire</div>
          <div className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100">
            {bikeState.tirePressurePsi.toFixed(1)} PSI
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">CMG Bearing</div>
          <div className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100">
            {bikeState.cmgBearingHealthPct}%
          </div>
        </div>
      </div>

      {/* Push permission + mark read actions */}
      <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-100 dark:border-white/[0.06] text-xs">
        <button
          type="button"
          onClick={onEnablePush}
          disabled={pushPermission === 'granted' || pushPermission === 'unsupported'}
          className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-60 disabled:no-underline"
        >
          <Bell className="w-3.5 h-3.5" aria-hidden="true" />
          {pushPermission === 'granted'
            ? 'Push alerts enabled'
            : pushPermission === 'unsupported'
              ? 'In-app alerts active'
              : 'Enable push alerts'}
        </button>
        <button
          type="button"
          onClick={onMarkAllRead}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          Mark read
        </button>
      </div>

      {/* Alerts List */}
      <div className="max-h-72 overflow-y-auto vt-scroll divide-y divide-slate-100 dark:divide-white/[0.06]">
        {alerts.map((alert) => {
          const Icon = alert.severity === 'critical' || alert.severity === 'warning' ? AlertTriangle : Info;
          const iconColor =
            alert.severity === 'critical'
              ? 'text-red-500'
              : alert.severity === 'warning'
                ? 'text-amber-500'
                : 'text-sky-500';
          return (
            <div
              key={alert.id}
              className={`px-4 py-3 flex items-start gap-2.5 ${
                alert.read ? 'opacity-70' : 'bg-sky-500/[0.03]'
              }`}
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {alert.title}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                    {formatAge(alert.timestamp)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {alert.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
