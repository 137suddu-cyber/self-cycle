import React, { useMemo, useState } from 'react';
import { X, Cpu, Wrench, Compass, EyeOff, GitFork, Sparkles } from 'lucide-react';
import {
  BENCHMARK_SYSTEMS,
  BOM_CATEGORIES,
  BOM_ITEMS,
  OWNED_EXCLUSIONS,
  STEERING_ANSWER,
  STEALTH_PRINCIPLE,
  SYSTEM_ARCHITECTURE,
  WOBBLE_SELF_RIGHT_ANALYSIS,
  type BomCategory,
} from '../data/hardware';

interface HardwareBomDrawerProps {
  onClose: () => void;
}

type DrawerTab = 'bom' | 'wobble' | 'steering' | 'stealth' | 'research' | 'architecture';

export const HardwareBomDrawer: React.FC<HardwareBomDrawerProps> = ({ onClose }) => {
  const [tab, setTab] = useState<DrawerTab>('bom');
  const [category, setCategory] = useState<BomCategory>('All');

  const filteredItems = useMemo(() => {
    if (category === 'All') return BOM_ITEMS;
    return BOM_ITEMS.filter((item) => item.category === category);
  }, [category]);

  const totals = useMemo(() => {
    const costInr = filteredItems.reduce((acc, i) => acc + i.unitCostInr * i.qty, 0);
    const weightKg = filteredItems.reduce((acc, i) => acc + i.weightGrams * i.qty, 0) / 1000;
    return { costInr, weightKg };
  }, [filteredItems]);

  const fullTotals = useMemo(() => {
    const costInr = BOM_ITEMS.reduce((acc, i) => acc + i.unitCostInr * i.qty, 0);
    const weightKg = BOM_ITEMS.reduce((acc, i) => acc + i.weightGrams * i.qty, 0) / 1000;
    return { costInr, weightKg };
  }, []);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-label="Hyderabad Old Atlas Retrofit BOM, Steering Motor Answer, and Stealth Design"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[82vh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0f151e] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-white/10">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Old Atlas Stealth Retrofit Kit · Hyderabad
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
              {BOM_ITEMS.length} kit parts · ₹{fullTotals.costInr.toLocaleString('en-IN')} est. retrofit · +{fullTotals.weightKg.toFixed(1)} kg added (bike &amp; battery excluded)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hardware blueprint"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1 px-5 py-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
          {(
            [
              { id: 'bom', label: 'Hyderabad BOM (₹)', icon: Wrench },
              { id: 'wobble', label: 'Wobble, 2L & Rise', icon: Sparkles },
              { id: 'steering', label: 'Steering Motor', icon: GitFork },
              { id: 'stealth', label: '2L Secret', icon: EyeOff },
              { id: 'research', label: 'Research', icon: Compass },
              { id: 'architecture', label: 'Low-Cost Stack', icon: Cpu },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-sky-500 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto vt-scroll p-5">
          {tab === 'bom' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {OWNED_EXCLUSIONS.map((ex) => (
                  <div
                    key={ex.item}
                    className="px-3.5 py-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{ex.item}</div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">{ex.note}</div>
                    </div>
                    <span className="font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                      ₹0
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1">
                  {BOM_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        category === cat
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/8'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                  Subtotal:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    ₹{totals.costInr.toLocaleString('en-IN')}
                  </strong>{' '}
                  · {totals.weightKg.toFixed(2)} kg
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3">Component</th>
                      <th className="py-2 pr-3">Spec &amp; Hyderabad Sourcing</th>
                      <th className="py-2 pr-3 text-right">Qty</th>
                      <th className="py-2 pr-3 text-right">Mass</th>
                      <th className="py-2 text-right">Est. INR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
                    {filteredItems.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-2.5 pr-3 align-top">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {item.category}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 align-top text-slate-600 dark:text-slate-300">
                          <div>{item.spec}</div>
                          <div className="text-[11px] text-sky-600 dark:text-sky-400 mt-0.5">
                            Source: {item.sourcing}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 align-top text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                          {item.qty}
                        </td>
                        <td className="py-2.5 pr-3 align-top text-right font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.weightGrams * item.qty >= 1000
                            ? `${((item.weightGrams * item.qty) / 1000).toFixed(2)} kg`
                            : `${item.weightGrams * item.qty} g`}
                        </td>
                        <td className="py-2.5 align-top text-right font-mono-tabular font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          ₹{(item.unitCostInr * item.qty).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Prices are approximate retail estimates in INR (excl. GST/shipping variance) across Koti / Gujarati Galli, Begum Bazaar, Balanagar/Katedan lathe shops, and Robu.in.
              </p>
            </div>
          )}

          {tab === 'wobble' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] space-y-1.5">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {WOBBLE_SELF_RIGHT_ANALYSIS.wobbleCause}
                </h3>
                <ul className="space-y-1.5 pt-1">
                  {WOBBLE_SELF_RIGHT_ANALYSIS.wobblePoints.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      <span className="font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                        0{idx + 1}
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs border border-slate-200 dark:border-white/10 rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-white/10">
                      <th className="p-2.5 text-slate-500 dark:text-slate-400 font-medium">Spec</th>
                      <th className="p-2.5 text-slate-500 dark:text-slate-400 font-medium">Old 750ml Bottles</th>
                      <th className="p-2.5 text-sky-700 dark:text-sky-400 font-semibold">Upgraded 2-Liter Flasks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {WOBBLE_SELF_RIGHT_ANALYSIS.twoLiterComparison.map((row) => (
                      <tr key={row.metric}>
                        <td className="p-2.5 font-medium text-slate-900 dark:text-slate-100">{row.metric}</td>
                        <td className="p-2.5 text-slate-500 dark:text-slate-400">{row.small}</td>
                        <td className="p-2.5 text-slate-900 dark:text-slate-100 font-semibold">{row.large}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.025] space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Optimal Battery Placement (CG = 0.48 m)
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {WOBBLE_SELF_RIGHT_ANALYSIS.batteryPlacement.bestSpot}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {WOBBLE_SELF_RIGHT_ANALYSIS.batteryPlacement.whyNotRearRack}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-sky-500/25 bg-sky-500/[0.06] space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {WOBBLE_SELF_RIGHT_ANALYSIS.selfRightHonesty.title}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {WOBBLE_SELF_RIGHT_ANALYSIS.selfRightHonesty.summary}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'steering' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-sky-500/25 bg-sky-500/[0.06] space-y-1">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {STEERING_ANSWER.question}
                </h3>
                <p className="text-sm font-medium text-sky-700 dark:text-sky-300">
                  {STEERING_ANSWER.shortAnswer}
                </p>
              </div>

              <ul className="space-y-2.5">
                {STEERING_ANSWER.explanation.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    <span className="font-mono-tabular font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left border-collapse text-xs border border-slate-200 dark:border-white/10 rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-white/10">
                      <th className="p-2.5 text-slate-500 dark:text-slate-400 font-medium">Capability</th>
                      <th className="p-2.5 text-slate-500 dark:text-slate-400 font-medium">Twin Bottles Only</th>
                      <th className="p-2.5 text-emerald-700 dark:text-emerald-400 font-semibold">Bottles + Steering Motor (Used)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                    {STEERING_ANSWER.flywheelOnlyVsHybrid.map((row) => (
                      <tr key={row.metric}>
                        <td className="p-2.5 font-medium text-slate-900 dark:text-slate-100">{row.metric}</td>
                        <td className="p-2.5 text-slate-600 dark:text-slate-400">{row.flywheelOnly}</td>
                        <td className="p-2.5 text-slate-800 dark:text-slate-200 font-medium">{row.hybrid}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tip: Switch to the <strong>OLED</strong> camera preset and click <strong>Reveal</strong> to see the hidden worm-gear steering motor + GT2 timing pulley tucked behind the Atlas head tube.
              </p>
            </div>
          )}

          {tab === 'stealth' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {STEALTH_PRINCIPLE.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                  {STEALTH_PRINCIPLE.summary}
                </p>
              </div>
              <ul className="space-y-2.5 border-t border-slate-200 dark:border-white/10 pt-4">
                {STEALTH_PRINCIPLE.points.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    <span className="font-mono-tabular font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.025] text-xs text-slate-600 dark:text-slate-300">
                Tip: Click the <strong>Bottles</strong> camera view and toggle <strong>Reveal</strong> in the bottom dock (or press <strong>R</strong>) to slide open both brushed steel flasks and inspect the dual counter-rotating brass flywheels inside.
              </div>
            </div>
          )}

          {tab === 'research' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Key principles borrowed from self-balancing motorcycles—scaled down into a low-cost Hyderabad retrofit kit for the classic Old Atlas Roadster.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {BENCHMARK_SYSTEMS.map((sys) => (
                  <article
                    key={sys.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.025] space-y-2.5"
                  >
                    <div>
                      <div className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                        {sys.maker}
                      </div>
                      <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                        {sys.name}
                      </h3>
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">Mechanism:</span> {sys.mechanism}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Control:</span> {sys.steeringApproach}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Strength:</span> {sys.strength}
                    </div>
                    <div className="pt-2 border-t border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-slate-200">
                      <span className="font-semibold">Retrofit lesson:</span> {sys.lessonForBike}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {tab === 'architecture' && (
            <div className="space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Offloading computer vision to your existing phone eliminates the expensive Jetson computer—while keeping the 500 Hz rigid-body balance and 100 Hz steering loops rock-solid on an ESP32-S3.
              </p>
              <div className="divide-y divide-slate-200 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-xl overflow-hidden">
                {SYSTEM_ARCHITECTURE.map((layer, idx) => (
                  <div
                    key={layer.tier}
                    className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 bg-white dark:bg-white/[0.015]"
                  >
                    <div className="font-mono-tabular text-xs font-semibold text-sky-600 dark:text-sky-400 w-8 shrink-0">
                      0{idx + 1}
                    </div>
                    <div className="flex-1 space-y-0.5">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {layer.tier}
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                        {layer.node}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {layer.detail}
                      </p>
                    </div>
                    <div className="sm:text-right font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      <div className="text-slate-900 dark:text-slate-200 font-medium">{layer.rate}</div>
                      <div>{layer.protocol}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
