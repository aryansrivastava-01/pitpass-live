import React, { useEffect, useState } from 'react';
import {
  BatteryIcon,
  DemandIcon,
  DownloadIcon,
  FlowIcon,
  MenuIcon,
  MoonIcon,
  PanelGridIcon,
  RefreshIcon,
  ReportIcon,
  ShieldIcon,
  SunIcon,
  WaterIcon,
} from './components/Icons.jsx';
import { BatteryBmsModule, DemandGridModule } from './modules/PowerModules.jsx';
import { ReportsAlertsModule, WaterBuoyModule } from './modules/SiteReportModules.jsx';
import { EnergyFlowModule, PanelHealthModule, SolarOverviewModule } from './modules/SolarModules.jsx';
import { CONNECTION_STATES, PIT_ID, useTelemetry } from './useTelemetry.js';

const MODULES = [
  { id: 'solar', num: '01', label: 'Solar Overview', short: 'PV Output & kWh', Icon: SunIcon },
  { id: 'panels', num: '02', label: 'Panel / String Health', short: 'Ch-A vs Ch-B', Icon: PanelGridIcon },
  { id: 'flow', num: '03', label: 'Energy Flow', short: 'Live Routing Map', Icon: FlowIcon },
  { id: 'battery', num: '04', label: 'Battery & BMS', short: 'V / Signed A / SOC', Icon: BatteryIcon },
  { id: 'demand', num: '05', label: 'Demand & Grid', short: 'Load & Shortfall', Icon: DemandIcon },
  { id: 'water', num: '06', label: 'Mine-Water & Buoy', short: 'ESP32 & Hardware', Icon: WaterIcon },
  { id: 'reports', num: '07', label: 'Reports & Alerts', short: 'Logs & Full CSV', Icon: ReportIcon },
];

export default function App() {
  const [active, setActive] = useState('solar');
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

  const data = useTelemetry(scenario);
  const conn = CONNECTION_STATES[data.mode] || CONNECTION_STATES.simulation;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B0F14' : '#F3F5F7');
    try {
      localStorage.setItem('pitpass-theme', theme);
    } catch {
      // ignore storage errors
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

  const navigate = (id) => {
    setActive(id);
    setDrawerOpen(false);
    setPaletteOpen(false);
    setQuery('');
  };

  const filteredModules = MODULES.filter(
    (m) =>
      m.label.toLowerCase().includes(query.toLowerCase()) ||
      m.short.toLowerCase().includes(query.toLowerCase()) ||
      m.num.includes(query)
  );

  const s = data.latest || {};
  const hybridBadge =
    data.waterLive && !data.hasMeasuredSolar
      ? 'HYBRID · LIVE WATER + SIM SOLAR'
      : conn.label;

  return (
    <div className="os-shell">
      {drawerOpen && <div className="os-backdrop" onClick={() => setDrawerOpen(false)} />}

      <aside className={drawerOpen ? 'os-dock open' : 'os-dock'} aria-label="PitPass Module Navigation">
        <div className="dock-brand">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div>
            <strong>PITPASS</strong>
            <small className="mono">SITE {PIT_ID} · TELEMETRY OS</small>
          </div>
        </div>

        <div className="dock-section-label">OPERATIONS MODULES</div>
        <nav className="dock-nav">
          {MODULES.map(({ id, num, label, short, Icon }) => {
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
          <div className="dock-section-label">BUS SUMMARY</div>
          <div className="dock-stat-row mono">
            <span>PV Total</span>
            <strong>{s.pv_total_w != null ? `${s.pv_total_w} W` : '—'}</strong>
          </div>
          <div className="dock-stat-row mono">
            <span>Battery</span>
            <strong>{s.batt_soc != null ? `${s.batt_soc}%` : '—'}</strong>
          </div>
          <div className="dock-stat-row mono">
            <span>Water Temp</span>
            <strong>{data.latestRaw?.temp != null ? `${data.latestRaw.temp}°C` : s.temp != null ? `${s.temp}°C` : 'No data'}</strong>
          </div>
        </div>

        <div className="dock-safety">
          <ShieldIcon />
          <div>
            <strong>Monitoring Layer Only</strong>
            <span>No direct ESP32 mains switching.</span>
          </div>
        </div>
      </aside>

      <div className="os-workspace">
        <header className="os-topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-only"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Toggle module dock"
            >
              <MenuIcon />
            </button>

            <div className="status-cluster">
              <span className="status-pill" data-tone={conn.tone}>
                <i className="pulse-dot" />
                {hybridBadge}
              </span>
              <span className="mono muted topbar-sub">{conn.sub(data.lastSeen)}</span>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              className="cmd-trigger mono"
              onClick={() => setPaletteOpen(true)}
              title="Quick jump (Ctrl/Cmd + K)"
            >
              <span>Jump to module…</span>
              <kbd>⌘K</kbd>
            </button>

            <button
              className={data.alerts.length ? 'alert-pill has-alerts mono' : 'alert-pill mono'}
              onClick={() => navigate('reports')}
              title="View active alerts and diagnostics"
            >
              {data.alerts.length} {data.alerts.length === 1 ? 'ALERT' : 'ALERTS'}
            </button>

            <button className="icon-btn" onClick={data.exportCsv} title="Export full telemetry CSV">
              <DownloadIcon />
            </button>

            <button className="icon-btn" onClick={data.refresh} title="Refresh telemetry">
              <RefreshIcon />
            </button>

            <button
              className="theme-toggle"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={`Switch to ${theme === 'dark' ? 'Field Light' : 'Control Dark'} mode`}
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
              <span>{theme === 'dark' ? 'Field Light' : 'Control Dark'}</span>
            </button>
          </div>
        </header>

        <main className="os-viewport">
          <div key={active} className="module-transition">
            {active === 'solar' && <SolarOverviewModule data={data} onNavigate={navigate} />}
            {active === 'panels' && (
              <PanelHealthModule data={data} scenario={scenario} onScenarioChange={setScenario} />
            )}
            {active === 'flow' && (
              <EnergyFlowModule data={data} scenario={scenario} onScenarioChange={setScenario} />
            )}
            {active === 'battery' && <BatteryBmsModule data={data} />}
            {active === 'demand' && <DemandGridModule data={data} />}
            {active === 'water' && <WaterBuoyModule data={data} />}
            {active === 'reports' && <ReportsAlertsModule data={data} />}
          </div>
        </main>
      </div>

      {paletteOpen && (
        <div className="palette-overlay" onClick={() => setPaletteOpen(false)}>
          <div className="palette-dialog" onClick={(e) => e.stopPropagation()}>
            <input
              autoFocus
              type="text"
              placeholder="Jump to PitPass OS module (e.g. Energy Flow, Water, Reports)..."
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
