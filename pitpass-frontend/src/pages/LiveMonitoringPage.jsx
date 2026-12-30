import React, { useState } from 'react';
import { DualChannelChart, MismatchGauge, Sparkline } from '../components/Charts.jsx';
import { EnergyFlowTopology } from '../components/EnergyFlowTopology.jsx';
import { SCENARIOS } from '../services/telemetryService.js';

export function LiveMonitoringPage({ data, scenario, onScenarioChange, onAnalyze }) {
  const { parameters, snapshots, latest, operating, hasMeasuredSolar, refresh } = data;
  const [tab, setTab] = useState('grid');
  const [category, setCategory] = useState('all');

  const filteredParams = parameters.filter((p) => category === 'all' || p.category === category);
  const statusColor = {
    NORMAL: 'var(--emerald)',
    WARNING: 'var(--amber)',
    CRITICAL: 'var(--crimson)',
    OFFLINE: 'var(--text-muted)',
  };

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">02 / LIVE PARAMETER MONITORING &amp; SOLAR TOPOLOGY</div>
          <h2>Real-Time Telemetry Cards &amp; Energy Routing</h2>
          <p className="muted">
            Consistent threshold classification (<span className="mono">NORMAL</span>, <span className="mono">WARNING</span>, <span className="mono">CRITICAL</span>, <span className="mono">OFFLINE</span>) with live sparklines.
          </p>
        </div>
        <div className="header-badges">
          <div className="segmented">
            <button className={tab === 'grid' ? 'seg-btn active' : 'seg-btn'} onClick={() => setTab('grid')}>
              Parameter Grid
            </button>
            <button className={tab === 'solar' ? 'seg-btn active' : 'seg-btn'} onClick={() => setTab('solar')}>
              Energy Flow &amp; PV Checks
            </button>
          </div>
          <button className="os-btn os-btn-ghost" onClick={refresh}>
            ↻ Sync Now
          </button>
        </div>
      </div>

      {tab === 'grid' ? (
        <>
          <div className="filter-bar">
            <div className="segmented">
              {[
                ['all', 'All Channels'],
                ['water', 'Mine-Water'],
                ['ambient', 'Ambient & Buoy'],
                ['solar', 'Solar & Power'],
              ].map(([id, lbl]) => (
                <button key={id} className={category === id ? 'seg-btn active' : 'seg-btn'} onClick={() => setCategory(id)}>
                  {lbl}
                </button>
              ))}
            </div>
            <span className="muted mono">Showing {filteredParams.length} of {parameters.length} parameters</span>
          </div>

          <div className="param-grid">
            {filteredParams.map((p) => (
              <article key={p.id} className="param-card">
                <div className="param-head">
                  <div>
                    <span className="mono param-dev">{p.deviceId}</span>
                    <h3>{p.name}</h3>
                  </div>
                  <span className={`status-badge st-${p.status.toLowerCase()}`}>{p.status}</span>
                </div>

                <div className="param-val-row">
                  <strong className={p.value == null ? 'mono val-missing' : 'mono'}>
                    {p.value == null ? 'No data' : p.value}
                    {p.value != null && p.unit ? <small> {p.unit}</small> : null}
                  </strong>
                  <span className={`prov-badge prov-${p.provenance}`}>
                    {p.provenance === 'measured' ? 'ESP32 LIVE' : 'DEMO DATA'}
                  </span>
                </div>

                <div className="param-range mono">
                  Range: {p.min} – {p.max} {p.unit}
                </div>

                <Sparkline series={p.series} color={statusColor[p.status]} />

                <div className="param-foot">
                  <span className="mono muted">{p.lastUpdated}</span>
                  <button className="inline-link" onClick={() => onAnalyze(p.id)}>
                    Detailed Analysis →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <div className="module-stack">
          <div className="filter-bar">
            <span className="muted">
              Animated routing between PV Arrays, MPPT/Charger, Battery/BMS, Controlled DC Load &amp; Isolated Grid Support.
            </span>
            {!hasMeasuredSolar && (
              <div className="scenario-strip">
                <label className="mono-label">
                  OPERATING SCENARIO
                  <select value={scenario} onChange={(e) => onScenarioChange(e.target.value)}>
                    {SCENARIOS.map((sc) => (
                      <option key={sc.id} value={sc.id}>{sc.label}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>

          <section className="panel-card">
            <EnergyFlowTopology
              latest={latest}
              operating={operating}
              provenance={hasMeasuredSolar ? 'measured' : 'simulated'}
            />
          </section>

          <div className="split-panel">
            <section className="panel-card">
              <div className="card-head">
                <div>
                  <div className="eyebrow">DUAL-CHANNEL PV COMPARISON</div>
                  <h3>Channel A vs. Channel B Instantaneous Power (W)</h3>
                </div>
                {!hasMeasuredSolar && (
                  <button
                    className={scenario === 'channel_mismatch' ? 'os-btn os-btn-alert' : 'os-btn os-btn-ghost'}
                    onClick={() => onScenarioChange(scenario === 'channel_mismatch' ? 'auto' : 'channel_mismatch')}
                  >
                    {scenario === 'channel_mismatch' ? 'Reset Shading Test' : 'Simulate Ch-B Shading'}
                  </button>
                )}
              </div>
              <DualChannelChart data={snapshots} />
            </section>

            <section className="panel-card">
              <div className="card-head">
                <div>
                  <div className="eyebrow">STRING MISMATCH DIAGNOSTIC</div>
                  <h3>Peer Divergence Gauge</h3>
                </div>
              </div>
              <MismatchGauge mismatchPct={latest?.mismatch_pct ?? 0} />
              <p className="muted" style={{ marginTop: 12 }}>
                Channel A: <span className="mono">{latest?.pv_a_w ?? '—'} W</span> · Channel B: <span className="mono">{latest?.pv_b_w ?? '—'} W</span>. Alerts trigger at ≥15% persistent mismatch.
              </p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
