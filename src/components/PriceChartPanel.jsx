import React, { useEffect, useRef, useState } from 'react';
import { createChart, ColorType } from 'lightweight-charts';
import { TrendingUp, TrendingDown, X } from 'lucide-react';

export default function PriceChartPanel({ ticker, investorKey, priceSeries, trades, onClose }) {
  const chartContainerRef = useRef(null);
  const [hoveredTrade, setHoveredTrade] = useState(null);

  const relevantTrades = trades.filter((t) =>
    investorKey ? t.investor_key === investorKey : t.ticker === ticker
  );

  useEffect(() => {
    if (!chartContainerRef.current || !priceSeries || priceSeries.length === 0) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#131722' },
        textColor: '#9ca3af',
      },
      grid: {
        vertLines: { color: '#1e222d' },
        horzLines: { color: '#1e222d' },
      },
      width: chartContainerRef.current.clientWidth,
      height: 380,
      crosshair: { mode: 1 },
      rightPriceScale: { borderColor: '#2a2e39' },
      timeScale: { borderColor: '#2a2e39' },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00c896',
      downColor: '#ff4d6a',
      borderVisible: false,
      wickUpColor: '#00c896',
      wickDownColor: '#ff4d6a',
    });

    candleSeries.setData(
      priceSeries.map((d) => ({
        time: d.time,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
      }))
    );

    const markers = relevantTrades
      .map((t) => ({
        time: t.t0_date,
        position: t.trade_type === 'BUY' ? 'belowBar' : 'aboveBar',
        color: t.trade_type === 'BUY' ? '#00c896' : '#ff4d6a',
        shape: t.trade_type === 'BUY' ? 'arrowUp' : 'arrowDown',
        text: `${t.trade_type === 'BUY' ? 'MUA' : 'BÁN'} ${t.value_billion} tỷ`,
      }))
      .sort((a, b) => (a.time > b.time ? 1 : -1));

    candleSeries.setMarkers(markers);
    chart.timeScale().fitContent();

    const tradeByDate = {};
    relevantTrades.forEach((t) => {
      tradeByDate[t.t0_date] = t;
    });

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoveredTrade(null);
        return;
      }
      const dateStr = typeof param.time === 'string' ? param.time : null;
      if (dateStr && tradeByDate[dateStr]) {
        setHoveredTrade(tradeByDate[dateStr]);
      }
    });

    const handleResize = () => {
      if (chartContainerRef.current) {
        chart.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [ticker, investorKey, priceSeries]);

  return (
    <div className="bg-tv-panel border border-tv-border rounded-xl p-4 mb-6 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-bold text-sm">
              {ticker}
            </span>
            <h2 className="text-lg font-bold text-white">
              {investorKey ? `Dấu chân giao dịch: ${investorKey}` : `Biểu đồ giá & Giao dịch nội bộ ${ticker}`}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Di chuột vào các mũi tên Xanh (Mua) / Đỏ (Bán) trên biểu đồ để xem chi tiết hiệu suất T+30 / T+60.
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-tv-card hover:bg-slate-700 text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="relative">
        <div ref={chartContainerRef} className="w-full rounded-lg overflow-hidden border border-tv-border" />

        {hoveredTrade && (
          <div className="absolute top-3 left-3 z-20 bg-[#0b0e14]/95 border border-tv-border rounded-lg p-3 shadow-xl max-w-xs backdrop-blur-sm">
            <div className="flex items-center gap-1.5 font-bold text-sm mb-1">
              {hoveredTrade.trade_type === 'BUY' ? (
                <TrendingUp className="w-4 h-4 text-tv-green" />
              ) : (
                <TrendingDown className="w-4 h-4 text-tv-red" />
              )}
              <span className={hoveredTrade.trade_type === 'BUY' ? 'text-tv-green' : 'text-tv-red'}>
                {hoveredTrade.trade_type === 'BUY' ? 'MUA RÒNG' : 'BÁN RÒNG'} ({hoveredTrade.t0_date})
              </span>
            </div>
            <div className="text-sm font-semibold text-white">{hoveredTrade.investor_name}</div>
            <div className="text-xs text-slate-400 mb-2">{hoveredTrade.role}</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs border-t border-tv-border pt-2">
              <span className="text-slate-400">Khối lượng:</span>
              <span className="text-right font-medium">{hoveredTrade.executed_volume.toLocaleString()} CP</span>
              <span className="text-slate-400">Giá trị ước tính:</span>
              <span className="text-right font-medium text-amber-400">{hoveredTrade.value_billion} tỷ</span>
              <span className="text-slate-400">Hiệu suất T+30:</span>
              <span className={`text-right font-bold ${hoveredTrade.roi_30 >= 0 ? 'text-tv-green' : 'text-tv-red'}`}>
                {hoveredTrade.roi_30 > 0 ? '+' : ''}{hoveredTrade.roi_30}%
              </span>
              <span className="text-slate-400">Hiệu suất T+60:</span>
              <span className={`text-right font-bold ${hoveredTrade.roi_60 >= 0 ? 'text-tv-green' : 'text-tv-red'}`}>
                {hoveredTrade.roi_60 > 0 ? '+' : ''}{hoveredTrade.roi_60}%
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {relevantTrades.map((t) => (
          <button
            key={t.id}
            onClick={() => setHoveredTrade(t)}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-tv-card border border-tv-border hover:border-blue-500/60 flex items-center gap-2 transition"
          >
            <span className={`w-2 h-2 rounded-full ${t.trade_type === 'BUY' ? 'bg-tv-green' : 'bg-tv-red'}`} />
            <span className="text-slate-300">{t.end_date}</span>
            <span className="font-semibold text-white">{t.value_billion} tỷ</span>
            <span className={t.roi_60 >= 0 ? 'text-tv-green font-semibold' : 'text-tv-red font-semibold'}>
              T+60: {t.roi_60 > 0 ? '+' : ''}{t.roi_60}%
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
