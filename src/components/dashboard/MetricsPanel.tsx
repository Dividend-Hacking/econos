/**
 * MetricsPanel Component
 *
 * Displays key economic metrics in a grid of stats cards.
 * Shows population, money supply, government, and market data.
 */

'use client';

import { StatsCard } from '@/components/ui/StatsCard';
import { GlassDivider } from '@/components/ui/GlassPanel';
import type { SimulationMetrics, MetricsHistoryPoint } from '@/types';
import { Users, DollarSign, Landmark, Building2, TrendingUp, Activity } from 'lucide-react';

/**
 * MetricsPanel props interface.
 */
interface MetricsPanelProps {
  /** Current metrics */
  metrics: SimulationMetrics | null;
  /** Historical metrics for sparklines */
  history?: MetricsHistoryPoint[];
  /** Additional className */
  className?: string;
}

/**
 * Extracts sparkline data from history for a specific metric.
 */
function getSparklineData(
  history: MetricsHistoryPoint[],
  key: keyof SimulationMetrics
): number[] {
  return history.slice(-20).map((h) => {
    const value = h.metrics[key];
    return typeof value === 'number' ? value : 0;
  });
}

/**
 * MetricsPanel - Key economic metrics display.
 */
export function MetricsPanel({ metrics, history = [], className = '' }: MetricsPanelProps) {
  if (!metrics) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="text-white/30 text-center">Loading metrics...</div>
      </div>
    );
  }

  return (
    <div className={`p-4 ${className}`}>
      {/* Section: Population */}
      <div className="mb-6">
        <h3 className="text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-3 flex items-center gap-2">
          <Users className="w-3 h-3" />
          Population
        </h3>
        <div className="grid grid-cols-3 gap-3">
          <StatsCard
            label="Total Population"
            value={metrics.population}
            format="number"
            sparklineData={getSparklineData(history, 'population')}
            icon={<Users className="w-4 h-4" />}
          />
          <StatsCard
            label="Employment Rate"
            value={metrics.employmentRate}
            format="percent"
            icon={<Activity className="w-4 h-4" />}
          />
          <StatsCard
            label="Gini Coefficient"
            value={metrics.giniCoefficient.toFixed(3)}
            icon={<TrendingUp className="w-4 h-4" />}
          />
        </div>
      </div>

      <GlassDivider className="my-4" />

      {/* Section: Money */}
      <div className="mb-6">
        <h3 className="text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-3 flex items-center gap-2">
          <DollarSign className="w-3 h-3" />
          Money & Banking
        </h3>
        <div className="grid grid-cols-3 gap-3">
          <StatsCard
            label="Money Supply"
            value={metrics.moneySupply}
            format="currency"
            sparklineData={getSparklineData(history, 'moneySupply')}
            icon={<DollarSign className="w-4 h-4" />}
          />
          <StatsCard
            label="Average Wealth"
            value={metrics.averageWealth}
            format="currency"
            icon={<DollarSign className="w-4 h-4" />}
          />
          <StatsCard
            label="Median Wealth"
            value={metrics.medianWealth}
            format="currency"
            icon={<DollarSign className="w-4 h-4" />}
          />
        </div>
      </div>

      <GlassDivider className="my-4" />

      {/* Section: Government */}
      <div className="mb-6">
        <h3 className="text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-3 flex items-center gap-2">
          <Landmark className="w-3 h-3" />
          Government
        </h3>
        <div className="grid grid-cols-3 gap-3">
          <StatsCard
            label="Treasury"
            value={metrics.treasury}
            format="currency"
            sparklineData={getSparklineData(history, 'treasury')}
            icon={<Landmark className="w-4 h-4" />}
          />
          <StatsCard
            label="Tax Revenue"
            value={metrics.taxRevenue}
            format="currency"
            icon={<DollarSign className="w-4 h-4" />}
          />
          <StatsCard
            label="Spending"
            value={metrics.governmentSpending}
            format="currency"
            icon={<DollarSign className="w-4 h-4" />}
          />
        </div>
      </div>

      <GlassDivider className="my-4" />

      {/* Section: Banking */}
      <div>
        <h3 className="text-[10px] uppercase tracking-wider text-white/40 font-semibold mb-3 flex items-center gap-2">
          <Building2 className="w-3 h-3" />
          Banking
        </h3>
        <div className="grid grid-cols-3 gap-3">
          <StatsCard
            label="Total Deposits"
            value={metrics.totalDeposits}
            format="currency"
            icon={<Building2 className="w-4 h-4" />}
          />
          <StatsCard
            label="Total Loans"
            value={metrics.totalLoans}
            format="currency"
            icon={<DollarSign className="w-4 h-4" />}
          />
          <StatsCard
            label="Loan/Deposit Ratio"
            value={metrics.loanToDepositRatio}
            format="percent"
            icon={<Activity className="w-4 h-4" />}
          />
        </div>
      </div>
    </div>
  );
}

export default MetricsPanel;
