import React, { useState } from 'react';
import { TelemetryChart } from '../components/Charts.jsx';

export function ParameterAnalysisPage({ data, selectedParamId, onSelectParam }) {
  const { parameters, snapshots, alerts } = data;
  const [rangeFilter, setRangeFilter] = useState('24h');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const p = parameters.find((x) => x.id === selectedParamId) || parameters[0];
  const validVals = p.series.filter((v) => v != null && !Number.isNaN(v));
  const minVal = validVals.length ? Math.min(...validVals).toFixed(2) : 'No data';
  const maxVal = validVals.length ? Math.max(...validVals).toFixed(2) : 'No data';
  const avgVal = validVals.length ? (validVals.reduce((a, b) => a + b, 0) / validVals.length).toFixed(2) : 'No data';
  const paramAlerts = alerts.filter((a) => a.paramId === p.id);

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">03 / INDIVIDUAL PARAMETER ANALYSIS</div>
          <h2>{p.name} ({p.unit || 'Index'})</h2>
          <p className="muted">
            Source: <span className="mono">{p.deviceId}</span> · {p.sensor} · Acceptable Band: <span className="mono">{p.min} – {p.max} {p.unit}</span>
          </p>
        </div>
        <div className="header-badges">
          <select className="os-select" value={p.id} onChange={(e) => onSelectParam(e.target.value)}>
            {parameters.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          <div className="segmented">
            {['24h', '7d', '30d', '90d', 'Custom'].map((r) => (
              <button key={r} className={rangeFilter === r ? 'seg-btn active' : 'seg-btn'} onClick={() => setRangeFilter(r)}>
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {rangeFilter === 'Custom' && (
        <div className="filter-bar">
          <div className="header-badges">
            <label className="mono muted">
              From <input type="date" className="os-input" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            </label>
            <label className="mono muted">
              To <input type="date" className="os-input" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
            </label>
          </div>
          <span className="muted mono">Displaying captured series within window</span>
        </div>
      )}

      <div className="kpi-grid kpi-4">
        <article className="kpi-card">
          <div className="kpi-top">
            <span>CURRENT READING</span>
            <span className={`status-badge st-${p.status.toLowerCase()}`}>{p.status}</span>
          </div>
          <strong className="mono">{p.value ?? 'No data'} <small>{p.value != null ? p.unit : ''}</small></strong>
          <p className="muted">Updated {p.lastUpdated}</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top"><span>MINIMUM ({rangeFilter})</span></div>
          <strong className="mono">{minVal} <small>{minVal !== 'No data' ? p.unit : ''}</small></strong>
          <p className="muted">Lowest observed reading in window</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top"><span>MAXIMUM ({rangeFilter})</span></div>
          <strong className="mono">{maxVal} <small>{maxVal !== 'No data' ? p.unit : ''}</small></strong>
          <p className="muted">Peak observed reading in window</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top"><span>MEAN AVERAGE ({rangeFilter})</span></div>
          <strong className="mono">{avgVal} <small>{avgVal !== 'No data' ? p.unit : ''}</small></strong>
          <p className="muted">Arithmetic mean across {validVals.length} samples</p>
        </article>
      </div>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">HISTORICAL TREND &amp; OPERATING ENVELOPE</div>
            <h3>Time-Series Behaviour ({rangeFilter})</h3>
          </div>
          <span className="muted" style={{ color: 'var(--emerald)' }}>
            Shaded band = Acceptable range ({p.min} – {p.max} {p.unit})
          </span>
        </div>
        <TelemetryChart
          data={snapshots}
          valueKey={p.id}
          unit={p.unit}
          color="var(--accent)"
          minBand={p.min}
          maxBand={p.max}
          height={230}
          label={p.name}
        />
      </section>

      <div className="split-panel equal">
        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">ENGINEERING OBSERVATIONS</div>
              <h3>Parameter Notes &amp; Calibration Context</h3>
            </div>
          </div>
          <p className="muted" style={{ lineHeight: 1.7 }}>{p.observation}</p>
          <div className="spec-list" style={{ marginTop: 14 }}>
            <div><span>Safe Min / Warn Low</span><strong className="mono">{p.min} / {p.warnLow} {p.unit}</strong></div>
            <div><span>Warn High / Safe Max</span><strong className="mono">{p.warnHigh} / {p.max} {p.unit}</strong></div>
            <div><span>Provenance</span><strong className="mono">{p.provenance === 'measured' ? 'MEASURED · ESP32' : 'DEMO DATA'}</strong></div>
          </div>
        </section>

        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">ABNORMALITY LOG</div>
              <h3>Threshold Violations for {p.name}</h3>
            </div>
          </div>
          {paramAlerts.length ? (
            <div className="alerts-list">
              {paramAlerts.map((a) => (
                <div key={a.id} className="alert-row" data-severity={a.severity.toLowerCase()}>
                  <span className="alert-source mono">{a.id}</span>
                  <div style={{ flex: 1 }}>
                    <strong>{a.recorded} ({a.severity})</strong>
                    <p className="muted">{a.date} {a.time} · Limit: {a.threshold}</p>
                  </div>
                  <span className={`status-badge st-${a.status.toLowerCase()}`}>{a.status}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No threshold violations logged for {p.name} under current settings.</p>
          )}
        </section>
      </div>
    </div>
  );
}
