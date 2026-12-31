import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Radar, Clock, BarChart3, Users, Activity, RefreshCw, Zap } from 'lucide-react';
import Leaderboard from './components/Leaderboard';
import PriceChartPanel from './components/PriceChartPanel';
import RecentFeed from './components/RecentFeed';
import { computeDynamicLeaderboard } from './utils/scoring';

const GITHUB_OWNER = 'DongVoGithub';
const GITHUB_REPO = 'vn-insider-radar';
const WORKFLOW_FILE = 'daily_update.yml';

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [selectedChart, setSelectedChart] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isTriggering, setIsTriggering] = useState(false);
  const [notice, setNotice] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    tradeType: 'ALL',
    entityType: 'ALL',
    timeframe: 'ALL',
  });

  const loadData = useCallback(async (isManual = false) => {
    if (isManual) {
      setIsRefreshing(true);
      setNotice(null);
    }
    try {
      const res = await fetch(`./data/dashboard_data.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Không thể tải file dashboard_data.json');
      const json = await res.json();
      setData(json);
      setError(null);
      setSelectedChart((prev) =>
        prev
          ? prev
          : json.leaderboard?.length > 0
          ? {
              ticker: json.leaderboard[0].ticker,
              investorKey: json.leaderboard[0].investor_key,
            }
          : null
      );
      if (isManual) {
        setNotice({ type: 'success', text: `Đã tải bản dữ liệu mới nhất (${json.metadata.last_updated}).` });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const handleTriggerUpdate = async () => {
    let token = localStorage.getItem('vn_insider_gh_pat');
    if (!token) {
      token = window.prompt(
        'Nhập GitHub Personal Access Token (chỉ cần quyền Actions: Read and write cho repo vn-insider-radar). Token chỉ lưu trên trình duyệt của bạn:'
      );
      if (!token || !token.trim()) return;
      token = token.trim();
      localStorage.setItem('vn_insider_gh_pat', token);
    }

    setIsTriggering(true);
    setNotice(null);
    try {
      const res = await fetch(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/actions/workflows/${WORKFLOW_FILE}/dispatches`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ref: 'main' }),
        }
      );

      if (res.status === 204) {
        setNotice({
          type: 'success',
          text: 'Đã gửi lệnh cào dữ liệu mới lên GitHub Actions! Vui lòng đợi khoảng 60 giây rồi bấm "Tải lại".',
        });
      } else if (res.status === 401 || res.status === 403) {
        localStorage.removeItem('vn_insider_gh_pat');
        setNotice({
          type: 'error',
          text: 'Token không hợp lệ hoặc thiếu quyền Actions (Read and write). Đã xóa token cũ, hãy bấm lại để nhập token mới.',
        });
      } else {
        throw new Error(`GitHub trả về mã lỗi ${res.status}`);
      }
    } catch (err) {
      setNotice({ type: 'error', text: `Không thể kích hoạt cập nhật: ${err.message}` });
    } finally {
      setIsTriggering(false);
    }
  };

  const dynamicLeaderboard = useMemo(() => {
    if (!data?.all_trades) return [];
    return computeDynamicLeaderboard(data.all_trades, filters);
  }, [data, filters]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-tv-red">
        Lỗi tải dữ liệu: {error}. Hãy chạy script Python để tạo public/data/dashboard_data.json.
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        Đang tải dữ liệu thị trường...
      </div>
    );
  }

  const { metadata, recent_trades, all_trades, price_series } = data;

  return (
    <div className="min-h-screen bg-tv-bg text-slate-100 pb-12">
      <header className="border-b border-tv-border bg-tv-panel/90 sticky top-0 z-30 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30">
              <Radar className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">VN INSIDER RADAR</h1>
              <p className="text-xs text-slate-400">Chấm điểm độ nhạy chu kỳ giao dịch nội bộ & cổ đông lớn</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-400 bg-tv-bg px-3 py-1.5 rounded-lg border border-tv-border">
              <Clock className="w-3.5 h-3.5 text-tv-green" />
              <span>Cập nhật: {metadata.last_updated}</span>
            </div>

            <button
              onClick={() => loadData(true)}
              disabled={isRefreshing}
              title="Tải lại dữ liệu mới nhất (bỏ qua cache)"
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-tv-card hover:bg-slate-700 text-slate-200 border border-tv-border transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-400' : ''}`} />
              <span>{isRefreshing ? 'Đang tải...' : 'Tải lại'}</span>
            </button>

            <button
              onClick={handleTriggerUpdate}
              disabled={isTriggering}
              title="Kích hoạt GitHub Actions cào dữ liệu mới ngay lập tức"
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition disabled:opacity-50"
            >
              <Zap className={`w-3.5 h-3.5 ${isTriggering ? 'animate-pulse' : ''}`} />
              <span>{isTriggering ? 'Đang kích hoạt...' : 'Cào dữ liệu mới'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-6">
        {notice && (
          <div
            className={`mb-4 px-4 py-2.5 rounded-lg text-xs font-medium border flex items-center justify-between ${
              notice.type === 'success'
                ? 'bg-tv-green/10 border-tv-green/30 text-tv-green'
                : 'bg-tv-red/10 border-tv-red/30 text-tv-red'
            }`}
          >
            <span>{notice.text}</span>
            <button onClick={() => setNotice(null)} className="ml-4 opacity-75 hover:opacity-100">
              ✕
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {[
            { icon: BarChart3, label: 'Giao dịch đã khớp', value: metadata.total_trades, color: 'text-blue-400' },
            { icon: Users, label: 'Cá mập theo dõi', value: metadata.total_investors, color: 'text-amber-400' },
            { icon: Activity, label: 'Mã cổ phiếu', value: metadata.total_tickers, color: 'text-tv-green' },
            { icon: Clock, label: 'Lệnh mới (7 ngày)', value: metadata.recent_7d_count, color: 'text-purple-400' },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-tv-panel border border-tv-border rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                <span>{kpi.label}</span>
                <kpi.icon className={`w-4 h-4 ${kpi.color}`} />
              </div>
              <div className="text-2xl font-extrabold text-white">{kpi.value}</div>
            </div>
          ))}
        </div>

        {selectedChart && price_series[selectedChart.ticker] && (
          <PriceChartPanel
            ticker={selectedChart.ticker}
            investorKey={selectedChart.investorKey}
            priceSeries={price_series[selectedChart.ticker]}
            trades={all_trades}
            onClose={() => setSelectedChart(null)}
          />
        )}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2">
            <Leaderboard
              rows={dynamicLeaderboard}
              filters={filters}
              setFilters={setFilters}
              onSelectInvestor={(ticker, investorKey) => {
                setSelectedChart({ ticker, investorKey });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
          <div className="xl:col-span-1">
            <RecentFeed
              trades={recent_trades}
              onSelectTrade={(ticker, investorKey) => {
                setSelectedChart({ ticker, investorKey });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
