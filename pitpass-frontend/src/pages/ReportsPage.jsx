import React, { useState } from 'react';
import { TelemetryChart } from '../components/Charts.jsx';
import { DownloadIcon, PrintIcon } from '../components/Icons.jsx';
import { downloadExcelXml, PIT_ID } from '../services/telemetryService.js';

const REPORT_CATEGORIES = [
  'Daily Monitoring Report',
  'Weekly Performance Report',
  'Monthly Monitoring Report',
  'Custom Date-Range Report',
  'Individual Parameter Report',
  'Abnormality and Alert Report',
  'Overall System Performance Report',
];

export function ReportsPage({ data }) {
  const { parameters, snapshots, alerts, energySummary, totalCount, waterLive, hasMeasuredSolar, exportFullBackendCsv } = data;
  const [category, setCategory] = useState(REPORT_CATEGORIES[0]);
  const [search, setSearch] = useState('');
  const [reportParam, setReportParam] = useState('temp');
  const [periodDate, setPeriodDate] = useState(() => new Date().toISOString().slice(0, 10));

  const visibleCategories = REPORT_CATEGORIES.filter((c) =>
    c.toLowerCase().includes(search.trim().toLowerCase())
  );
  const activeAlerts = alerts.filter((a) => a.status === 'ACTIVE');
  const chartParam = parameters.find((p) => p.id === reportParam) || parameters[0];
  const validSeries = chartParam.series.filter((v) => v != null && !Number.isNaN(v));
  const statsMin = validSeries.length ? Math.min(...validSeries).toFixed(2) : 'No data';
  const statsMax = validSeries.length ? Math.max(...validSeries).toFixed(2) : 'No data';
  const statsAvg = validSeries.length ? (validSeries.reduce((a, b) => a + b, 0) / validSeries.length).toFixed(2) : 'No data';

  const exportExcel = () => {
    const headers = ['Parameter', 'Current Value', 'Unit', 'Acceptable Min', 'Acceptable Max', 'Status', 'Device ID', 'Provenance'];
    const rows = parameters.map((p) => [
      p.name,
      p.value ?? 'No data',
      p.unit,
      p.min,
      p.max,
      p.status,
      p.deviceId,
      p.provenance === 'measured' ? 'MEASURED ESP32' : 'DEMO DATA',
    ]);
    downloadExcelXml(`PitPass-${PIT_ID}-${category.replace(/\s+/g, '-')}.xls`, headers, rows);
  };

  const checklist = [
    ['PV measurement accuracy', 'Compare ESP32 sensor readings with reference multimeter across operating points.', 'Reference vs. measured V/I/P & % error'],
    ['Energy calculation', 'Run controlled DC load over a timed window and verify integrated Wh.', 'Power-time log & E(Wh) verification'],
    ['Fault indication', 'Shade or disconnect one PV channel under controlled low-voltage conditions.', 'Channel comparison & mismatch alert'],
    ['Battery flow direction', 'Demonstrate charging and discharging through approved charger/BMS and load.', 'Signed current polarity & dashboard status'],
    ['Grid shortfall logic', 'Reduce PV/battery availability below demand and assert isolated grid input.', 'Demand deficit & grid-support indication'],
    ['Combined site telemetry', 'Operate mine-water buoy and solar monitoring together under site ID JH-001.', 'Unified dashboard & full CSV/Excel export'],
  ];

  return (
    <div className="module-stack">
      <div className="module-header no-print">
        <div>
          <div className="eyebrow">05 / REPORTS &amp; COMPLIANCE DOCUMENTATION</div>
          <h2>Automated Report Management</h2>
          <p className="muted">
            Generate, filter, preview, print to PDF, and export CSV or Excel documentation for site <span className="mono">{PIT_ID}</span>.
          </p>
        </div>
        <div className="header-badges">
          <button className="os-btn os-btn-ghost" onClick={exportFullBackendCsv}>
            <DownloadIcon /> Export CSV
          </button>
          <button className="os-btn os-btn-ghost" onClick={exportExcel}>
            <DownloadIcon /> Export Excel
          </button>
          <button className="os-btn" onClick={() => window.print()}>
            <PrintIcon /> Download PDF / Print
          </button>
        </div>
      </div>

      <div className="report-grid">
        <aside className="panel-card no-print" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="eyebrow">REPORT CATEGORIES (07)</div>
          <input
            type="text"
            className="os-input"
            placeholder="Search report type..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="report-cat-list">
            {visibleCategories.map((c) => (
              <button
                key={c}
                className={category === c ? 'report-cat-btn active' : 'report-cat-btn'}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="eyebrow" style={{ marginTop: 8 }}>REPORT FILTERS</div>
          <label className="mono-label">
            PERIOD DATE
            <input type="date" className="os-input" value={periodDate} onChange={(e) => setPeriodDate(e.target.value)} />
          </label>
          <label className="mono-label">
            FOCUS PARAMETER
            <select className="os-select" value={reportParam} onChange={(e) => setReportParam(e.target.value)}>
              {parameters.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
        </aside>

        <section className="panel-card report-sheet">
          <div className="report-sheet-head">
            <div>
              <div className="eyebrow" style={{ color: 'var(--accent)' }}>PITPASS INDUSTRIAL · TECHNICAL SCREENING REPORT</div>
              <h3 style={{ fontSize: 22, margin: '6px 0' }}>{category}</h3>
              <p className="muted">
                Site ID: <span className="mono">{PIT_ID}</span> · Period Ending: <span className="mono">{periodDate}</span> · Stored Records: <span className="mono">{totalCount || snapshots.length}</span>
              </p>
            </div>
            <div className="mono muted" style={{ textAlign: 'right', fontSize: 11 }}>
              <div>REPORT ID: RPT-{PIT_ID}-{periodDate.replace(/-/g, '')}</div>
              <div>WATER: {waterLive ? 'ESP32 MEASURED' : 'DEMO DATA'}</div>
              <div>SOLAR: {hasMeasuredSolar ? 'ESP32 MEASURED' : 'DEMO DATA'}</div>
            </div>
          </div>

          <div className="kpi-grid kpi-4">
            <article className="kpi-card">
              <div className="kpi-top"><span>PARAMETERS COVERED</span></div>
              <strong className="mono">{parameters.length}</strong>
              <p className="muted">Water, ambient &amp; solar bus</p>
            </article>
            <article className="kpi-card">
              <div className="kpi-top"><span>{chartParam.name.toUpperCase()} AVG</span></div>
              <strong className="mono">{statsAvg} <small>{statsAvg !== 'No data' ? chartParam.unit : ''}</small></strong>
              <p className="muted">Min {statsMin} · Max {statsMax}</p>
            </article>
            <article className="kpi-card">
              <div className="kpi-top"><span>PV ENERGY ACCUMULATED</span></div>
              <strong className="mono">{energySummary.pvWh ?? 0} <small>Wh</small></strong>
              <p className="muted">Load {energySummary.loadWh ?? 0} Wh</p>
            </article>
            <article className="kpi-card">
              <div className="kpi-top"><span>ACTIVE ABNORMALITIES</span></div>
              <strong className="mono" style={{ color: activeAlerts.length ? 'var(--crimson)' : 'var(--emerald)' }}>
                {activeAlerts.length}
              </strong>
              <p className="muted">Requires engineering review</p>
            </article>
          </div>

          <div>
            <div className="card-head">
              <div>
                <div className="eyebrow">TREND VISUALIZATION</div>
                <h3>{chartParam.name} ({chartParam.unit})</h3>
              </div>
            </div>
            <TelemetryChart
              data={snapshots}
              valueKey={chartParam.id}
              unit={chartParam.unit}
              color="var(--accent)"
              minBand={chartParam.min}
              maxBand={chartParam.max}
              height={175}
              label={chartParam.name}
            />
          </div>

          <div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>PARAMETER SUMMARY TABLE</div>
            <div className="table-wrap">
              <table className="os-table mono">
                <thead>
                  <tr>
                    <th>Parameter</th>
                    <th>Current</th>
                    <th>Operating Range</th>
                    <th>Status</th>
                    <th>Provenance</th>
                  </tr>
                </thead>
                <tbody>
                  {parameters.map((p) => (
                    <tr key={p.id}>
                      <td style={{ fontFamily: 'Inter, sans-serif', fontWeight: 500 }}>{p.name}</td>
                      <td>{p.value ?? 'No data'} {p.value != null ? p.unit : ''}</td>
                      <td>{p.min} – {p.max} {p.unit}</td>
                      <td><span className={`status-badge st-${p.status.toLowerCase()}`}>{p.status}</span></td>
                      <td>{p.provenance === 'measured' ? 'MEASURED · ESP32' : 'DEMO DATA'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>OBSERVATIONS &amp; FINDINGS</div>
            <p className="muted" style={{ lineHeight: 1.7 }}>
              Automated telemetry screening for site {PIT_ID} covers {parameters.length} water, ambient, and electrical channels.
              {activeAlerts.length
                ? ` Currently ${activeAlerts.length} active alert(s) require threshold or connectivity inspection.`
                : ' All active channels are within configured screening boundaries.'}
              {' '}Measured ESP32 readings are preserved strictly with null/offline handling for disconnected probes; simulated solar signals are explicitly badged as DEMO DATA until physical PV current/voltage sensors are installed. Screening telemetry does not replace certified laboratory water testing.
            </p>
          </div>

          <div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>SYNOPSIS SECTION 13 · VERIFICATION CHECKLIST</div>
            <div className="table-wrap">
              <table className="os-table">
                <thead>
                  <tr>
                    <th>Test</th>
                    <th>Method</th>
                    <th>Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {checklist.map(([t, m, e]) => (
                    <tr key={t}>
                      <td><strong>{t}</strong></td>
                      <td>{m}</td>
                      <td className="mono">{e}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
