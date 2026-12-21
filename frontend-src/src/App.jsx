import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Header from './components/Header.jsx';
import StatStrip from './components/StatStrip.jsx';
import AssessmentPanel from './components/AssessmentPanel.jsx';
import Ledger from './components/Ledger.jsx';
import NowcastPanel from './components/NowcastPanel.jsx';

const Graphs = lazy(() => import('./components/Graphs.jsx'));

export default function App() {
  const [engineMode, setEngineMode] = useState('');
  const [treasury, setTreasury] = useState(null);
  const [chainInfo, setChainInfo] = useState(null);
  const [ledgerBlocks, setLedgerBlocks] = useState([]);
  const [graphsOpen, setGraphsOpen] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');

  const pullSnapshot = useCallback(async () => {
    try {
      const data = await api.getState();
      setEngineMode(data.engine_mode);
      setTreasury(data.treasury);
      setChainInfo(data.chain);
      setLedgerBlocks(data.ledger || []);
    } catch (err) {
      console.error('Failed to load state', err);
    }
  }, []);

  const refreshLedger = useCallback(async () => {
    try {
      const data = await api.getState();
      setTreasury(data.treasury);
      setChainInfo(data.chain);
      setLedgerBlocks(data.ledger || []);
    } catch (err) {
      console.error('Failed to refresh ledger', err);
    }
  }, []);

  const refreshAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      const data = await api.getAnalytics();
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to load analytics', err);
      setAnalyticsError(err.message || 'Could not load graph data.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    pullSnapshot();
  }, [pullSnapshot]);

  const handleAssessed = useCallback(
    async (data) => {
      setTreasury(data.allocation.treasury);
      setChainInfo(data.allocation.chain);
      await refreshLedger();
      if (graphsOpen) await refreshAnalytics();
    },
    [graphsOpen, refreshAnalytics, refreshLedger]
  );

  const handleVerify = useCallback(async () => {
    const data = await api.verify();
    setChainInfo(data);
  }, []);

  const handleDeposit = useCallback(async (amount) => {
    await api.deposit(amount);
    await refreshLedger();
    if (graphsOpen) await refreshAnalytics();
  }, [graphsOpen, refreshAnalytics, refreshLedger]);

  const toggleGraphs = useCallback(async () => {
    const shouldOpen = !graphsOpen;
    setGraphsOpen(shouldOpen);
    if (shouldOpen) await refreshAnalytics();
  }, [graphsOpen, refreshAnalytics]);

  return (
    <div className="wrap">
      <Header engineMode={engineMode} chainInfo={chainInfo} />
      <div className="graphs-toggle-row">
        <div>
          <strong>Project analytics</strong>
          <span>View recorded risk assessments and fund transactions</span>
        </div>
        <button
          className="btn-ghost"
          type="button"
          onClick={toggleGraphs}
          aria-expanded={graphsOpen}
          aria-controls="project-graphs"
        >
          {graphsOpen ? 'Hide graphs' : 'Show graphs'}
        </button>
      </div>
      {graphsOpen && (
        <Suspense fallback={<div className="graph-loading">Loading graphs…</div>}>
          <Graphs
            id="project-graphs"
            analytics={analytics}
            loading={analyticsLoading}
            error={analyticsError}
          />
        </Suspense>
      )}
      <StatStrip treasury={treasury} />

      <section className="main-grid">
        <AssessmentPanel onAssessed={handleAssessed} />
      </section>

      <NowcastPanel />
      <Ledger blocks={ledgerBlocks} chainInfo={chainInfo} onVerify={handleVerify} onDeposit={handleDeposit} />

      <div className="footer-note">
        National Disaster Relief Command &middot; every disbursal is written to the SHA-256 ledger above and cannot be quietly edited
      </div>
    </div>
  );
}
