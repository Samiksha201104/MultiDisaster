import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fmtINR } from '../api.js';

function formatDate(timestamp) {
  return new Date(timestamp * 1000).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

function formatAmount(value) {
  return fmtINR(value);
}

function EmptyChart({ children }) {
  return <div className="graph-empty">{children}</div>;
}

export default function Graphs({ id, analytics, loading, error }) {
  const transactions = analytics?.transactions || [];
  const models = analytics?.models || [];

  const modelPerformance = useMemo(() => models
    .filter((model) => model.metrics?.report)
    .map((model) => {
      const report = model.metrics.report;
      const weighted = report['weighted avg'] || {};
      return {
        ...model,
        summary: {
          accuracy: Number(report.accuracy || 0) * 100,
          precision: Number(weighted.precision || 0) * 100,
          recall: Number(weighted.recall || 0) * 100,
          f1: Number(weighted['f1-score'] || 0) * 100,
          rocAuc: Number.isFinite(model.metrics.roc_auc)
            ? model.metrics.roc_auc * 100
            : null,
        },
      };
    }), [models]);

  const modelChartData = modelPerformance.map((model) => ({
    name: model.name.replace(' classifier', ''),
    Accuracy: model.summary.accuracy,
    Precision: model.summary.precision,
    Recall: model.summary.recall,
    'Weighted F1': model.summary.f1,
  }));

  const disbursalsByRegion = useMemo(() => {
    const amounts = new Map();
    transactions
      .filter((tx) => tx.type === 'DISBURSE' && tx.origin === 'user_assessment')
      .forEach((tx) => {
        const region = tx.region || 'Unspecified destination';
        amounts.set(region, (amounts.get(region) || 0) + Number(tx.amount || 0));
      });
    return [...amounts.entries()]
      .map(([region, amount]) => ({ region, amount: Math.round(amount) }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8);
  }, [transactions]);

  const treasuryActivity = useMemo(() => {
    const byDate = new Map();
    transactions
      .filter((tx) => tx.type === 'DEPOSIT' || (tx.type === 'DISBURSE' && tx.origin === 'user_assessment'))
      .forEach((tx) => {
        const day = new Date(tx.timestamp * 1000).toISOString().slice(0, 10);
        const row = byDate.get(day) || { day, dateLabel: formatDate(tx.timestamp), deposits: 0, disbursals: 0 };
        if (tx.type === 'DEPOSIT') row.deposits += Number(tx.amount || 0);
        else row.disbursals += Number(tx.amount || 0);
        byDate.set(day, row);
      });
    return [...byDate.values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-30);
  }, [transactions]);

  return (
    <section className="panel graphs-panel" id={id} aria-label="Project analytics graphs">
      <div className="panel-head">
        <h2><span className="n">04</span> Project Analytics</h2>
        <span className="graph-note">Based on recorded assessments and transactions</span>
      </div>
      <div className="graphs-grid panel-body">
        {error && <div className="error-banner graph-error">{error}</div>}
        {loading && <div className="graph-loading">Loading project data…</div>}

        <article className="graph-card graph-card-wide">
          <h3>Model validation performance</h3>
          {modelPerformance.length ? (
            <>
              <div className="graph-chart graph-chart-wide">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modelChartData} margin={{ top: 8, right: 16, bottom: 4, left: 12 }}>
                  <CartesianGrid stroke="#e5ddd5" strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} unit="%" width={42} />
                  <Tooltip formatter={(value) => `${Number(value).toFixed(1)}%`} />
                  <Legend />
                  <Bar dataKey="Accuracy" fill="#2878a5" />
                  <Bar dataKey="Precision" fill="#7651a8" />
                  <Bar dataKey="Recall" fill="#d08a31" />
                  <Bar dataKey="Weighted F1" fill="#2d5a3d" />
                </BarChart>
              </ResponsiveContainer>
              </div>
            </>
          ) : (
            <EmptyChart>
              {loading
                ? 'Loading saved model metrics…'
                : 'No hold-out metrics are saved with the current model files. Run multi_disaster_risk_system.py to train, print, and save the evaluation results for this graph.'}
            </EmptyChart>
          )}
        </article>

        <article className="graph-card">
          <h3>Disbursed funds by destination</h3>
          <p>Actual recorded disbursals, grouped by the destination used for each assessment.</p>
          {disbursalsByRegion.length ? (
            <div className="graph-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={disbursalsByRegion} layout="vertical" margin={{ top: 4, right: 28, bottom: 4, left: 8 }}>
                  <CartesianGrid stroke="#e5ddd5" strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tickFormatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`} />
                  <YAxis type="category" dataKey="region" width={130} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(value) => [formatAmount(value), 'Disbursed']} />
                  <Bar dataKey="amount" name="Disbursed" fill="#2d5a3d" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChart>{loading ? 'Loading disbursals…' : 'No user-triggered fund disbursals have been recorded yet.'}</EmptyChart>
          )}
        </article>

        <article className="graph-card graph-card-wide">
          <h3>Treasury activity</h3>
          <p>Deposits and user-triggered disbursals per day, from the project ledger.</p>
          {treasuryActivity.length ? (
            <div className="graph-chart graph-chart-wide">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={treasuryActivity} margin={{ top: 8, right: 16, bottom: 4, left: 12 }}>
                  <CartesianGrid stroke="#e5ddd5" strokeDasharray="3 3" />
                  <XAxis dataKey="dateLabel" minTickGap={28} />
                  <YAxis tickFormatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`} width={90} />
                  <Tooltip formatter={(value) => formatAmount(value)} />
                  <Legend />
                  <Bar dataKey="deposits" name="Deposits" fill="#4a8f69" />
                  <Bar dataKey="disbursals" name="Disbursals" fill="#c15b48" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyChart>{loading ? 'Loading treasury activity…' : 'Deposits and disbursals will appear here when recorded.'}</EmptyChart>
          )}
        </article>
      </div>
    </section>
  );
}
