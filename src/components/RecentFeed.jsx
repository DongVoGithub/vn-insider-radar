import React from 'react';
import { Flame, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function RecentFeed({ trades, onSelectTrade }) {
  return (
    <div className="bg-tv-panel border border-tv-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-amber-400" />
          <h2 className="text-base font-bold text-white">Live Insider Feed (7 ngày gần nhất)</h2>
        </div>
        <span className="text-xs text-slate-400">{trades.length} giao dịch hoàn tất</span>
      </div>

      <div className="space-y-2.5">
        {trades.map((t) => (
          <div
            key={t.id}
            onClick={() => onSelectTrade(t.ticker, t.investor_key)}
            className="p-3 rounded-lg bg-tv-card/60 border border-tv-border hover:border-blue-500/60 cursor-pointer transition flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 p-1.5 rounded-lg ${
                  t.trade_type === 'BUY' ? 'bg-tv-green/15 text-tv-green' : 'bg-tv-red/15 text-tv-red'
                }`}
              >
                {t.trade_type === 'BUY' ? (
                  <ArrowUpRight className="w-4 h-4" />
                ) : (
                  <ArrowDownRight className="w-4 h-4" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-blue-400 text-sm">{t.ticker}</span>
                  <span className="font-semibold text-white text-sm">{t.investor_name}</span>
                  {t.badge && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                      {t.badge}
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {t.role} • Hoàn tất ngày {t.end_date}
                </div>
              </div>
            </div>

            <div className="text-right sm:shrink-0">
              <div className={`text-sm font-bold ${t.trade_type === 'BUY' ? 'text-tv-green' : 'text-tv-red'}`}>
                {t.trade_type === 'BUY' ? 'MUA' : 'BÁN'} {t.value_billion.toLocaleString()} tỷ
              </div>
              <div className="text-xs text-slate-400">{t.executed_volume.toLocaleString()} CP</div>
            </div>
          </div>
        ))}

        {trades.length === 0 && (
          <p className="text-sm text-slate-400 text-center py-6">
            Chưa có giao dịch nội bộ mới hoàn tất trong 7 ngày gần nhất.
          </p>
        )}
      </div>
    </div>
  );
}
