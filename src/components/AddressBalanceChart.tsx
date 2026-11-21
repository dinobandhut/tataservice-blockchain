import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { AddressDetail, BalanceHistoryPoint, TataExplorerClient } from '../services/explorerClient';
import { TATA_CHAIN_CONFIG } from '../config/chain';
import { formatTata } from './Formatters';

interface AddressBalanceChartProps {
  client: TataExplorerClient;
  detail: AddressDetail;
}

function formatAxisTata(val: number): string {
  if (!Number.isFinite(val) || val === 0) return '0';
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  if (val >= 1) return val.toFixed(2);
  return val.toFixed(4);
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: BalanceHistoryPoint }>;
}

function BalanceTooltip({ active, payload }: ChartTooltipProps) {
  const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
  if (!point) return null;

  const sourceLabel =
    point.source === 'pre-genesis'
      ? 'Pre-genesis'
      : point.blockNumber !== null
        ? `Block #${point.blockNumber.toLocaleString()}`
        : 'Tx-derived';

  return (
    <div className="bg-white border border-slate-200 rounded-md shadow-sm px-3 py-2 text-xs">
      <div className="font-medium text-slate-900">{point.fullDate}</div>
      <div className="mt-1 font-mono font-semibold text-teal-800">
        {formatTata(point.balanceWei, 4)}
      </div>
      <div className="mt-0.5 font-mono text-[11px] text-slate-500">{sourceLabel}</div>
    </div>
  );
}

export function AddressBalanceChart({ client, detail }: AddressBalanceChartProps) {
  const [history, setHistory] = useState<BalanceHistoryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    client
      .getAddressBalanceHistory(detail.address, detail.balanceWei, detail.transactions, 7)
      .then((points) => {
        if (active) {
          setHistory(points);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load 7-day balance history');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [client, detail.address, detail.balanceWei, detail.transactions]);

  const { yDomain, deltaWei, deltaSign } = useMemo(() => {
    if (history.length === 0) {
      return { yDomain: [0, 1] as [number, number], deltaWei: 0n, deltaSign: 0 as const };
    }

    const values = history.map((p) => p.balanceTata);
    const min = Math.min(...values);
    const max = Math.max(...values);

    let domain: [number, number];
    if (min === max) {
      domain = max === 0 ? [0, 1] : [Math.max(0, max * 0.9), max * 1.1];
    } else {
      const pad = (max - min) * 0.15;
      domain = [Math.max(0, min - pad), max + pad];
    }

    const first = BigInt(history[0].balanceWei || '0');
    const last = BigInt(history[history.length - 1].balanceWei || '0');
    const diff = last - first;
    const sign = diff > 0n ? 1 : diff < 0n ? -1 : 0;

    return {
      yDomain: domain,
      deltaWei: diff < 0n ? -diff : diff,
      deltaSign: sign as -1 | 0 | 1,
    };
  }, [history]);

  const gradientId = useMemo(
    () => `tataBalanceGrad-${detail.address.slice(2, 10)}`,
    [detail.address]
  );

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <img
            src={TATA_CHAIN_CONFIG.logoUrl}
            alt="TATA"
            className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
          />
          <div>
            <h2 className="text-base font-semibold text-slate-900">7-Day Balance Trend</h2>
            <p className="text-xs text-slate-500">
              Daily historical TATA holdings from on-chain state
            </p>
          </div>
        </div>

        {!loading && history.length > 0 && (
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-mono font-medium ${
              deltaSign > 0
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : deltaSign < 0
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {deltaSign > 0 ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : deltaSign < 0 ? (
              <TrendingDown className="w-3.5 h-3.5" />
            ) : (
              <Minus className="w-3.5 h-3.5" />
            )}
            <span>
              {deltaSign > 0 ? '+' : deltaSign < 0 ? '-' : ''}
              {formatTata(deltaWei, 4)} (7d)
            </span>
          </div>
        )}
      </div>

      {loading && (
        <div className="h-[180px] flex items-center justify-center text-xs text-slate-500 bg-slate-50 border border-slate-100 rounded-md">
          Loading 7-day balance history...
        </div>
      )}

      {!loading && error && (
        <div className="h-[180px] flex items-center justify-center text-xs text-red-700 bg-red-50 border border-red-100 rounded-md px-4 text-center">
          {error}
        </div>
      )}

      {!loading && !error && history.length > 0 && (
        <div className="w-full h-[180px] min-w-0">
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={history} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0f766e" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#0f766e" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="dateLabel"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={yDomain}
                tickFormatter={formatAxisTata}
                width={62}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<BalanceTooltip />} />
              <Area
                type="monotone"
                dataKey="balanceTata"
                stroke="#0f766e"
                strokeWidth={2}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
                activeDot={{ r: 4, fill: '#0f766e', stroke: '#ffffff', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
