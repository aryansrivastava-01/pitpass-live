import React from 'react';
import { TelemetryChart } from '../components/Charts.jsx';
import { PIT_ID } from '../services/telemetryService.js';

export function OverviewPage({ data, onNavigate, onAnalyze }) {
  const { parameters, devices, alerts, snapshots, latest, operating, energySummary, waterLive, hasMeasuredSolar } = data;
  const normalCount = parameters.filter((p) => p.status === 'NORMAL').length;
  const warnCount = parameters.filter((p) => p.status === 'WARNING').length;
  const critCount = parameters.filter((p) => p.status === 'CRITICAL').length;
  const offCount = parameters.filter((p) => p.status === 'OFFLINE').length;
  const attentionCount = warnCount + critCount;
  const onlineDevices = devices.filter((d) => d.status === 'ONLINE').length;
  const activeAlerts = alerts.filter((a) => a.status === 'ACTIVE').slice(0, 4);

  const distRows = [
    ['NORMAL', normalCount, 'var(--emerald)'],
    ['WARNING', warnCount, 'var(--amber)'],
    ['CRITICAL', critCount, 'var(--crimson)'],
    ['OFFLINE', offCount, 'var(--text-muted)'],
  ];

  const ecCfg = parameters.find((p) => p.id === 'ec') || parameters[0];

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">01 / EXECUTIVE OVERVIEW · SITE {PIT_ID}</div>
          <h2>System Snapshot &amp; Operational Health</h2>
          <p className="muted">
            Water telemetry: {waterLive ? 'MEASURED · ESP32' : 'DEMO DATA'} · Solar array layer: {hasMeasuredSolar ? 'MEASURED · ESP32' : 'DEMO DATA'}
          </p>
        </div>
        <div className="header-badges">
          <button className="os-btn os-btn-ghost" onClick={() => onNavigate('live')}>
            Live Monitoring →
          </button>
          <button className="os-btn" onClick={() => onNavigate('reports')}>
            Generate Report
          </button>
        </div>
      </div>

      <div className="kpi-grid kpi-4">
        <article className="kpi-card">
          <div className="kpi-top"><span>MONITORED PARAMETERS</span></div>
          <strong className="mono">{parameters.length}</strong>
          <p className="muted" style={{ color: 'var(--emerald)' }}>{normalCount} within acceptable limits</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top"><span>ACTIVE DEVICES</span></div>
          <strong className="mono">{onlineDevices} / {devices.length}</strong>
          <p className="muted">ESP32 buoy + solar/BMS nodes</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top"><span>REQUIRING ATTENTION</span></div>
          <strong className="mono" style={{ color: attentionCount ? 'var(--amber)' : 'var(--emerald)' }}>
            {attentionCount}
          </strong>
          <p className="muted">{critCount} critical · {warnCount} warning · {offCount} offline</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top"><span>OVERALL SYSTEM STATUS</span></div>
          <strong className="mono" style={{ fontSize: 19, color: attentionCount ? 'var(--amber)' : 'var(--emerald)' }}>
            {attentionCount ? 'ATTENTION' : 'NOMINAL'}
          </strong>
          <p className="muted">Energy: {energySummary.pvWh ?? 0} Wh PV · Sync {latest?.clockStr || '—'}</p>
        </article>
      </div>

      <div className="split-panel">
        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">PRIMARY PARAMETER TREND</div>
              <h3>{ecCfg.name} ({ecCfg.unit})</h3>
            </div>
            <button className="inline-link" onClick={() => onAnalyze(ecCfg.id)}>
              Detailed Analysis →
            </button>
          </div>
          <TelemetryChart
            data={snapshots}
            valueKey={ecCfg.id}
            unit={ecCfg.unit}
            color="var(--accent)"
            minBand={ecCfg.min}
            maxBand={ecCfg.max}
            label={ecCfg.name}
          />
        </section>

        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">PARAMETER DISTRIBUTION</div>
              <h3>Threshold Status Breakdown</h3>
            </div>
          </div>
          <div className="dist-list">
            {distRows.map(([label, count, color]) => {
              const pct = parameters.length ? Math.round((count / parameters.length) * 100) : 0;
              return (
                <div key={label} className="dist-item">
                  <div className="dist-top mono">
                    <span>{label}</span>
                    <span>{count} ({pct}%)</span>
                  </div>
                  <div className="dist-track">
                    <div className="dist-fill" style={{ width: `${pct}%`, background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="state-banner" data-tone={operating.tone} style={{ marginTop: 18, marginBottom: 0 }}>
            <strong>Energy Mode: {operating.label}</strong>
            <p>{operating.detail}</p>
          </div>
        </section>
      </div>

      <div className="split-panel equal">
        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">RECENT ALERTS</div>
              <h3>Active Diagnostics</h3>
            </div>
            <button className="inline-link" onClick={() => onNavigate('alerts')}>View all →</button>
          </div>
          {activeAlerts.length ? (
            <div className="alerts-list">
              {activeAlerts.map((a) => (
                <div key={a.id} className="alert-row" data-severity={a.severity.toLowerCase()}>
                  <span className="alert-source mono">{a.deviceId}</span>
                  <div style={{ flex: 1 }}>
                    <strong>{a.param} · {a.recorded}</strong>
                    <p className="muted">{a.threshold} · {a.time}</p>
                  </div>
                  <span className={`status-badge st-${a.severity.toLowerCase()}`}>{a.severity}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No active alerts under current configured thresholds.</p>
          )}
        </section>

        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">SYSTEM ACTIVITY TIMELINE</div>
              <h3>Latest Recorded Events</h3>
            </div>
            <button className="inline-link" onClick={() => onNavigate('history')}>Full Log →</button>
          </div>
          <div className="timeline-list">
            <div className="timeline-row">
              <span className="mono">{latest?.clockStr || '--:--'}</span>
              <span>Synced {parameters.length} parameter channels for site {PIT_ID}.</span>
            </div>
            <div className="timeline-row">
              <span className="mono">PV</span>
              <span>Total PV {latest?.pv_total_w ?? '—'} W · Ch-A/B mismatch {latest?.mismatch_pct ?? '0'}%.</span>
            </div>
            <div className="timeline-row">
              <span className="mono">BMS</span>
              <span>Battery {latest?.batt_v ?? '—'} V ({latest?.batt_soc ?? '—'}% SOC) · Load {latest?.load_w ?? '—'} W.</span>
            </div>
            <div className="timeline-row">
              <span className="mono">WATER</span>
              <span>Temp {latest?.temp ?? 'No data'} °C · pH {latest?.ph ?? 'No data'} · EC {latest?.ec ?? 'No data'} µS/cm.</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
