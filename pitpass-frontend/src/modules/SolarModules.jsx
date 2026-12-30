import React, { useState } from 'react';
import { DualChannelChart, MismatchGauge, TelemetryChart } from '../components/Charts.jsx';
import { EnergyFlowTopology } from '../components/EnergyFlowTopology.jsx';
import { SCENARIOS } from '../useTelemetry.js';

function ProvBadge({ type }) {
  const map = {
    measured: ['MEASURED · ESP32', 'prov-measured'],
    calculated: ['CALCULATED', 'prov-calculated'],
    simulated: ['SIMULATED', 'prov-simulated'],
    nodata: ['NO DATA', 'prov-nodata'],
  };
  const [label, cls] = map[type] || map.simulated;
  return <span className={`prov-badge ${cls}`}>{label}</span>;
}

export function SolarOverviewModule({ data, onNavigate }) {
  const { snapshots, latest, energySummary, hasMeasuredSolar, operating, waterLive, rawRows } = data;
  const [metric, setMetric] = useState('pv_total_w');
  const s = latest || {};
  const solarProv = hasMeasuredSolar ? 'measured' : 'simulated';
  const waterProv = waterLive ? 'measured' : 'simulated';
  const latestWater = rawRows[rawRows.length - 1] || s;

  const metricMeta = {
    pv_total_w: { label: 'Total PV Power', unit: 'W', color: 'var(--amber)' },
    pv_a_w: { label: 'Channel A Power', unit: 'W', color: 'var(--amber)' },
    pv_b_w: { label: 'Channel B Power', unit: 'W', color: 'var(--cyan)' },
    load_w: { label: 'DC Load Demand', unit: 'W', color: 'var(--emerald)' },
  }[metric];

  const dailyKwh = ((energySummary?.pvWh || 0) / 1000).toFixed(4);

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">01 / SOLAR OVERVIEW</div>
          <h2>Floating PV Generation &amp; Site Telemetry</h2>
          <p className="muted">
            Combined supervisory view of low-voltage PV output, energy accumulation, and live buoy context under one site identity.
          </p>
        </div>
        <div className="header-badges">
          <ProvBadge type={solarProv} />
          <ProvBadge type={waterProv === 'measured' ? 'measured' : 'simulated'} />
        </div>
      </div>

      <div className="kpi-grid kpi-4">
        <article className="kpi-card">
          <div className="kpi-top">
            <span>INSTANTANEOUS PV POWER</span>
            <ProvBadge type={solarProv} />
          </div>
          <strong className="mono">{s.pv_total_w != null ? `${s.pv_total_w}` : 'No data'} <small>W</small></strong>
          <p className="muted">
            Ch-A {s.pv_a_w ?? '—'} W + Ch-B {s.pv_b_w ?? '—'} W (<span className="mono">P = V × I</span>)
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>ACCUMULATED ENERGY</span>
            <ProvBadge type="calculated" />
          </div>
          <strong className="mono">{energySummary?.pvWh ?? 0} <small>Wh</small></strong>
          <p className="muted">
            {dailyKwh} kWh · <span className="mono">Σ[P(W) × Δt(s)] / 3600</span>
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>ARRAY BUS VOLTAGE / CURRENT</span>
            <ProvBadge type={solarProv} />
          </div>
          <strong className="mono">{s.pv_a_v ?? '—'} <small>V</small></strong>
          <p className="muted">
            Combined current: <span className="mono">{((s.pv_a_i || 0) + (s.pv_b_i || 0)).toFixed(2)} A</span>
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>MINE-WATER CONTEXT</span>
            <ProvBadge type={latestWater?.temp != null && waterLive ? 'measured' : waterProv} />
          </div>
          <strong className="mono">
            {latestWater?.temp != null ? latestWater.temp : 'No data'}{' '}
            <small>{latestWater?.temp != null ? '°C' : ''}</small>
          </strong>
          <p className="muted">
            EC: <span className="mono">{latestWater?.ec ?? 'No data'}</span> µS/cm ·{' '}
            <button className="inline-link" onClick={() => onNavigate('water')}>
              Inspect buoy →
            </button>
          </p>
        </article>
      </div>

      <div className="split-panel">
        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">GENERATION &amp; DEMAND CURVE</div>
              <h3>{metricMeta.label}</h3>
            </div>
            <div className="segmented">
              {[
                ['pv_total_w', 'Total PV'],
                ['pv_a_w', 'Ch A'],
                ['pv_b_w', 'Ch B'],
                ['load_w', 'Load'],
              ].map(([id, lbl]) => (
                <button
                  key={id}
                  className={metric === id ? 'seg-btn active' : 'seg-btn'}
                  onClick={() => setMetric(id)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <TelemetryChart
            data={snapshots}
            valueKey={metric}
            unit={metricMeta.unit}
            color={metricMeta.color}
            label={metricMeta.label}
          />
        </section>

        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">SYSTEM OPERATING STATE</div>
              <h3>Live Supervisory Check</h3>
            </div>
          </div>
          <div className="state-banner" data-tone={operating.tone}>
            <strong>{operating.label}</strong>
            <p>{operating.detail}</p>
          </div>
          <div className="spec-list">
            <div><span>Channel A Voltage / Current</span><strong className="mono">{s.pv_a_v ?? '—'} V · {s.pv_a_i ?? '—'} A</strong></div>
            <div><span>Channel B Voltage / Current</span><strong className="mono">{s.pv_b_v ?? '—'} V · {s.pv_b_i ?? '—'} A</strong></div>
            <div><span>Battery State of Charge</span><strong className="mono">{s.batt_soc ?? '—'}% ({s.batt_v ?? '—'} V)</strong></div>
            <div><span>DC Load / Grid Support</span><strong className="mono">{s.load_w ?? '—'} W · Grid {s.grid_import_w ?? 0} W</strong></div>
          </div>
          <div className="card-actions-row">
            <button className="os-btn" onClick={() => onNavigate('flow')}>Open Energy Flow →</button>
            <button className="os-btn os-btn-ghost" onClick={() => onNavigate('panels')}>Check Panel Health →</button>
          </div>
        </section>
      </div>
    </div>
  );
}

export function PanelHealthModule({ data, scenario, onScenarioChange }) {
  const { snapshots, latest, hasMeasuredSolar } = data;
  const s = latest || {};
  const mismatch = s.mismatch_pct ?? 0;
  const prov = hasMeasuredSolar ? 'measured' : 'simulated';

  const chStatus = (w, peerW) => {
    if (w == null) return ['NO DATA', 'nodata'];
    if (w <= 0.1) return ['ZERO OUTPUT', 'crimson'];
    if (peerW != null && peerW > 0.2 && (peerW - w) / peerW >= 0.15) return ['UNDERPERFORMING', 'amber'];
    return ['NORMAL', 'emerald'];
  };

  const [statusA, toneA] = chStatus(s.pv_a_w, s.pv_b_w);
  const [statusB, toneB] = chStatus(s.pv_b_w, s.pv_a_w);

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">02 / PANEL &amp; STRING HEALTH</div>
          <h2>Dual-Channel Output Comparison &amp; Fault Diagnostics</h2>
          <p className="muted">
            Compares independent PV channels against peer output to flag shading, soiling, loose wiring, or disconnected inputs.
          </p>
        </div>
        <div className="header-badges">
          <ProvBadge type={prov} />
          {!hasMeasuredSolar && (
            <button
              className={scenario === 'channel_mismatch' ? 'os-btn os-btn-alert' : 'os-btn'}
              onClick={() => onScenarioChange(scenario === 'channel_mismatch' ? 'auto' : 'channel_mismatch')}
            >
              {scenario === 'channel_mismatch' ? 'Reset Channel B Fault' : 'Test Shading / Mismatch'}
            </button>
          )}
        </div>
      </div>

      <div className="kpi-grid kpi-3">
        <article className="kpi-card">
          <div className="kpi-top">
            <span>CHANNEL A · PV-01</span>
            <span className={`tone-pill tone-${toneA}`}>{statusA}</span>
          </div>
          <strong className="mono">{s.pv_a_w ?? 'No data'} <small>W</small></strong>
          <div className="mini-grid mono">
            <span>V: {s.pv_a_v ?? '—'} V</span>
            <span>I: {s.pv_a_i ?? '—'} A</span>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>CHANNEL B · PV-02</span>
            <span className={`tone-pill tone-${toneB}`}>{statusB}</span>
          </div>
          <strong className="mono">{s.pv_b_w ?? 'No data'} <small>W</small></strong>
          <div className="mini-grid mono">
            <span>V: {s.pv_b_v ?? '—'} V</span>
            <span>I: {s.pv_b_i ?? '—'} A</span>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>INTER-CHANNEL MISMATCH</span>
            <ProvBadge type="calculated" />
          </div>
          <MismatchGauge mismatchPct={mismatch} />
        </article>
      </div>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">SYNCHRONIZED CHANNEL COMPARISON</div>
            <h3>Channel A vs. Channel B Instantaneous Power (W)</h3>
          </div>
          <span className="muted mono">Alert threshold: ≥ 15% persistent delta</span>
        </div>
        <DualChannelChart data={snapshots} />
        <div className="engineering-callout">
          <strong>Diagnostic Interpretation Note (Synopsis Section 7):</strong> A low-output alert is a diagnostic screening indication,
          not proof of permanent module failure. Irradiance variation, partial shading, soiling, connector resistance, and sensor drift must be checked physically.
        </div>
      </section>
    </div>
  );
}

export function EnergyFlowModule({ data, scenario, onScenarioChange }) {
  const { latest, operating, hasMeasuredSolar } = data;
  const prov = hasMeasuredSolar ? 'measured' : 'simulated';

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">03 / ANIMATED ENERGY FLOW TOPOLOGY</div>
          <h2>Power Routing Between PV, Controller, Battery, Load &amp; Grid</h2>
          <p className="muted">
            Directional flow derived from signed current measurements and controller state. Click any subsystem node to inspect parameters.
          </p>
        </div>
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

      <section className="panel-card topology-card">
        <EnergyFlowTopology latest={latest} operating={operating} provenance={prov} />
      </section>

      <div className="kpi-grid kpi-3">
        <article className="panel-card compact">
          <div className="eyebrow">PV → LOAD &amp; STORAGE</div>
          <p className="muted">When PV generation exceeds DC demand and battery is below full SOC, surplus charges the battery through the compatible controller.</p>
        </article>
        <article className="panel-card compact">
          <div className="eyebrow">BATTERY SUPPORT</div>
          <p className="muted">When solar irradiance drops, the battery supports the DC load via approved conversion hardware until lower SOC limits are reached.</p>
        </article>
        <article className="panel-card compact">
          <div className="eyebrow">SAFETY BOUNDARY (SEC 5 &amp; 11)</div>
          <p className="muted">PitPass acts strictly as a supervisory monitoring layer. The ESP32 never performs direct mains changeover or live utility switching.</p>
        </article>
      </div>
    </div>
  );
}
