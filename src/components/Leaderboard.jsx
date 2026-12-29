import React from 'react';
import { Search, Award, Building2, User } from 'lucide-react';

export default function Leaderboard({ rows, filters, setFilters, onSelectInvestor }) {
  return (
    <div className="bg-tv-panel border border-tv-border rounded-xl overflow-hidden">
      <div className="p-4 border-b border-tv-border flex flex-col lg:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo tên cá nhân, tổ chức, mã CK (VD: FPT, HPG)..."
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            className="w-full pl-9 pr-3 py-2 bg-tv-bg border border-tv-border rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <div className="flex bg-tv-bg p-1 rounded-lg border border-tv-border">
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'BUY', label: 'Chỉ Mua' },
              { id: 'SELL', label: 'Chỉ Bán' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setFilters((f) => ({ ...f, tradeType: opt.id }))}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  filters.tradeType === opt.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex bg-tv-bg p-1 rounded-lg border border-tv-border">
            {[
              { id: 'ALL', label: 'Mọi đối tượng' },
              { id: 'ORGANIZATION', label: 'Tổ chức' },
              { id: 'INDIVIDUAL', label: 'Cá nhân' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setFilters((f) => ({ ...f, entityType: opt.id }))}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  filters.entityType === opt.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex bg-tv-bg p-1 rounded-lg border border-tv-border">
            {[
              { id: '3M', label: '3 Tháng' },
              { id: '6M', label: '6 Tháng' },
              { id: '1Y', label: '1 Năm' },
              { id: 'ALL', label: 'Tất cả' },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setFilters((f) => ({ ...f, timeframe: opt.id }))}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  filters.timeframe === opt.id
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-tv-bg/60 text-[11px] uppercase tracking-wider text-slate-400 border-b border-tv-border">
              <th className="py-3 px-4">Hạng</th>
              <th className="py-3 px-4">Nhà đầu tư / Tổ chức</th>
              <th className="py-3 px-4">Mã CK & Chức vụ</th>
              <th className="py-3 px-4 text-right">Số lệnh</th>
              <th className="py-3 px-4 text-right">KL & Giá trị</th>
              <th className="py-3 px-4 text-right">Win-rate</th>
              <th className="py-3 px-4 text-right">ROI T+30 / T+60</th>
              <th className="py-3 px-4 text-right">Timing Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-tv-border text-sm">
            {rows.map((item) => (
              <tr
                key={item.investor_key}
                onClick={() => onSelectInvestor(item.ticker, item.investor_key)}
                className="hover:bg-tv-card/80 cursor-pointer transition group"
              >
                <td className="py-3.5 px-4 font-bold">
                  {item.rank <= 3 ? (
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <Award className="w-4 h-4" /> #{item.rank}
                    </span>
                  ) : (
                    <span className="text-slate-400">#{item.rank}</span>
                  )}
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2">
                    {item.entity_type === 'ORGANIZATION' ? (
                      <Building2 className="w-4 h-4 text-purple-400 shrink-0" />
                    ) : (
                      <User className="w-4 h-4 text-sky-400 shrink-0" />
                    )}
                    <span className="font-semibold text-white group-hover:text-blue-400 transition">
                      {item.investor_name}
                    </span>
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-400 font-bold text-xs">
                      {item.ticker}
                    </span>
                    <span className="text-xs text-slate-400 truncate max-w-[180px]">{item.role}</span>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-right text-slate-300 font-medium">{item.total_trades}</td>
                <td className="py-3.5 px-4 text-right">
                  <div className="font-semibold text-white">{item.total_value_billion.toLocaleString()} tỷ</div>
                  <div className="text-xs text-slate-400">{(item.total_volume / 1000).toFixed(0)}k CP</div>
                </td>
                <td className="py-3.5 px-4 text-right">
                  <span
                    className={`font-bold ${
                      item.win_rate >= 65 ? 'text-tv-green' : item.win_rate >= 45 ? 'text-amber-400' : 'text-tv-red'
                    }`}
                  >
                    {item.win_rate}%
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right text-xs">
                  <div className={item.avg_roi_30 >= 0 ? 'text-tv-green' : 'text-tv-red'}>
                    30d: {item.avg_roi_30 > 0 ? '+' : ''}{item.avg_roi_30}%
                  </div>
                  <div className={`font-bold ${item.avg_roi_60 >= 0 ? 'text-tv-green' : 'text-tv-red'}`}>
                    60d: {item.avg_roi_60 > 0 ? '+' : ''}{item.avg_roi_60}%
                  </div>
                </td>
                <td className="py-3.5 px-4 text-right">
                  <div className="inline-flex flex-col items-end">
                    <span
                      className={`text-sm font-extrabold ${
                        item.timing_score >= 75
                          ? 'text-tv-green'
                          : item.timing_score >= 50
                          ? 'text-amber-400'
                          : 'text-tv-red'
                      }`}
                    >
                      {item.timing_score}
                    </span>
                    <div className="w-16 h-1.5 bg-tv-bg rounded-full overflow-hidden mt-1">
                      <div
                        className={`h-full rounded-full ${
                          item.timing_score >= 75
                            ? 'bg-tv-green'
                            : item.timing_score >= 50
                            ? 'bg-amber-400'
                            : 'bg-tv-red'
                        }`}
                        style={{ width: `${item.timing_score}%` }}
                      />
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-400">
                  Không tìm thấy nhà đầu tư phù hợp với bộ lọc hiện tại.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
