import React, { useEffect, useState } from 'react';
import {
  ActivityIcon,
  AlertIcon,
  AnalysisIcon,
  CpuIcon,
  DownloadIcon,
  HistoryIcon,
  MenuIcon,
  MoonIcon,
  OverviewIcon,
  RefreshIcon,
  ReportIcon,
  SettingsIcon,
  SunIcon,
} from './components/Icons.jsx';
import { IntroScreen } from './components/IntroScreen.jsx';
import { AlertsPage, DevicesPage, SettingsPage } from './pages/AlertsDevicesSettings.jsx';
import { HistoricalDataPage } from './pages/HistoricalDataPage.jsx';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage.jsx';
import { OverviewPage } from './pages/OverviewPage.jsx';
import { ParameterAnalysisPage } from './pages/ParameterAnalysisPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { CONNECTION_STATES, PIT_ID, useEnterpriseTelemetry } from './services/telemetryService.js';

const SIDEBAR_MODULES = [
  { id: 'overview', num: '01', label: 'Overview', short: 'Executive Snapshot', Icon: OverviewIcon },
  { id: 'live', num: '02', label: 'Live Monitoring', short: 'Cards & Energy Flow', Icon: ActivityIcon },
  { id: 'analysis', num: '03', label: 'Parameter Analysis', short: 'Deep Trends & Bands', Icon: AnalysisIcon },
  { id: 'history', num: '04', label: 'Historical Data', short: 'Archive & CSV Export', Icon: HistoryIcon },
  { id: 'reports', num: '05', label: 'Reports & Docs', short: '7 Report Categories', Icon: ReportIcon },
  { id: 'alerts', num: '06', label: 'Alerts & Notifications', short: 'Active & Resolved', Icon: AlertIcon },
  { id: 'devices', num: '07', label: 'Device Management', short: 'Nodes & Buoy Media', Icon: CpuIcon },
  { id: 'settings', num: '08', label: 'Settings', short: 'Thresholds & Prefs', Icon: SettingsIcon },
];

export default function App() {
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return sessionStorage.getItem('pitpass_entered') !== '1';
    } catch {
      return true;
    }
  });
  const [active, setActive] = useState('overview');
  const [selectedParam, setSelectedParam] = useState('temp');
  const [scenario, setScenario] = useState('auto');
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('pitpass-theme') || 'dark';
    } catch {
      return 'dark';
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState('');

  const data = useEnterpriseTelemetry(scenario);
  const conn = CONNECTION_STATES[data.mode] || CONNECTION_STATES.simulation;
  const activeAlertCount = data.alerts.filter((a) => a.status === 'ACTIVE').length;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#171B22' : '#EEF2F5');
    try {
      localStorage.setItem('pitpass-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const enterPlatform = () => {
    setShowIntro(false);
    try {
      sessionStorage.setItem('pitpass_entered', '1');
    } catch {
      // ignore
    }
  };

  const navigate = (id) => {
    setActive(id);
    setDrawerOpen(false);
    setPaletteOpen(false);
    setQuery('');
  };

  const openAnalysis = (paramId) => {
    setSelectedParam(paramId);
    navigate('analysis');
  };

  const statusLabel =
    data.waterLive && !data.hasMeasuredSolar
      ? 'CONNECTED · LIVE WATER + SIM SOLAR'
      : conn.label;

  if (showIntro) {
    return <IntroScreen onEnter={enterPlatform} connectionLabel={statusLabel} />;
  }

  const currentMod = SIDEBAR_MODULES.find((m) => m.id === active) || SIDEBAR_MODULES[0];
  const filteredModules = SIDEBAR_MODULES.filter(
    (m) =>
      m.label.toLowerCase().includes(query.toLowerCase()) ||
      m.short.toLowerCase().includes(query.toLowerCase()) ||
      m.num.includes(query)
  );

  return (
    <div className="os-shell">
      {drawerOpen && <div className="os-backdrop" onClick={() => setDrawerOpen(false)} />}

      <aside className={drawerOpen ? 'os-dock open' : 'os-dock'} aria-label="PitPass Sidebar Navigation">
        <div className="dock-brand">
          <div className="pp-badge">PP</div>
          <div>
            <strong>PITPASS</strong>
            <small className="mono">INDUSTRIAL OS · {PIT_ID}</small>
          </div>
        </div>

        <div className="dock-section-label">PLATFORM MODULES</div>
        <nav className="dock-nav">
          {SIDEBAR_MODULES.map(({ id, num, label, short, Icon }) => {
            const isActive = active === id;
            return (
              <button
                key={id}
                className={isActive ? 'dock-item active' : 'dock-item'}
                onClick={() => navigate(id)}
              >
                <span className="dock-num mono">{num}</span>
                <Icon className="dock-icon" />
                <span className="dock-text">
                  <strong>{label}</strong>
                  <small>{short}</small>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="dock-telemetry-summary">
          <div className="dock-section-label">SITE SUMMARY</div>
          <div className="dock-stat-row mono">
            <span>Water Temp</span>
            <strong>{data.latestRaw?.temp != null ? `${data.latestRaw.temp}°C` : data.latest?.temp != null ? `${data.latest.temp}°C` : 'No data'}</strong>
          </div>
          <div className="dock-stat-row mono">
            <span>PV Total</span>
            <strong>{data.latest?.pv_total_w != null ? `${data.latest.pv_total_w} W` : '—'}</strong>
          </div>
          <div className="dock-stat-row mono">
            <span>Battery</span>
            <strong>{data.latest?.batt_soc != null ? `${data.latest.batt_soc}%` : '—'}</strong>
          </div>
        </div>

        <button className="intro-revisit-btn" onClick={() => setShowIntro(true)}>
          ← Company Introduction
        </button>
      </aside>

      <div className="os-workspace">
        <header className="os-topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-only"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Toggle sidebar"
            >
              <MenuIcon />
            </button>
            <div>
              <strong className="topbar-title">{currentMod.label}</strong>
              <span className="topbar-crumb mono muted">PitPass Industrial · {PIT_ID}</span>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="status-cluster">
              <span className="status-pill" data-tone={conn.tone}>
                <i className="pulse-dot" />
                {statusLabel}
              </span>
              <span className="mono muted topbar-sub">{conn.sub(data.lastSeen)}</span>
            </div>

            <button className="cmd-trigger mono" onClick={() => setPaletteOpen(true)} title="Quick jump (Cmd/Ctrl + K)">
              <span>Quick jump…</span>
              <kbd>⌘K</kbd>
            </button>

            <button
              className={activeAlertCount ? 'alert-pill has-alerts mono' : 'alert-pill mono'}
              onClick={() => navigate('alerts')}
            >
              {activeAlertCount} {activeAlertCount === 1 ? 'ALERT' : 'ALERTS'}
            </button>

            <button className="icon-btn" onClick={data.exportFullBackendCsv} title="Export full telemetry CSV">
              <DownloadIcon />
            </button>

            <button className="icon-btn" onClick={data.refresh} title="Sync telemetry">
              <RefreshIcon />
            </button>

            <button
              className="theme-toggle"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title="Toggle theme"
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>

            <div className="user-chip" title="Lead Engineer · PitPass Industrial">
              <span className="user-avatar mono">AS</span>
            </div>
          </div>
        </header>

        <main className="os-viewport">
          <div key={active} className="module-transition">
            {active === 'overview' && <OverviewPage data={data} onNavigate={navigate} onAnalyze={openAnalysis} />}
            {active === 'live' && (
              <LiveMonitoringPage
                data={data}
                scenario={scenario}
                onScenarioChange={setScenario}
                onAnalyze={openAnalysis}
              />
            )}
            {active === 'analysis' && (
              <ParameterAnalysisPage
                data={data}
                selectedParamId={selectedParam}
                onSelectParam={setSelectedParam}
              />
            )}
            {active === 'history' && <HistoricalDataPage data={data} />}
            {active === 'reports' && <ReportsPage data={data} />}
            {active === 'alerts' && <AlertsPage data={data} />}
            {active === 'devices' && <DevicesPage data={data} />}
            {active === 'settings' && (
              <SettingsPage
                data={data}
                theme={theme}
                onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              />
            )}
          </div>
        </main>
      </div>

      {paletteOpen && (
        <div className="palette-overlay" onClick={() => setPaletteOpen(false)}>
          <div className="palette-dialog" onClick={(e) => e.stopPropagation()}>
            <input
              autoFocus
              type="text"
              placeholder="Jump to module (Overview, Live, Analysis, History, Reports, Alerts, Devices, Settings)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="palette-list">
              {filteredModules.map(({ id, num, label, short, Icon }) => (
                <button
                  key={id}
                  className={active === id ? 'palette-item active' : 'palette-item'}
                  onClick={() => navigate(id)}
                >
                  <span className="mono">{num}</span>
                  <Icon />
                  <div>
                    <strong>{label}</strong>
                    <small>{short}</small>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
