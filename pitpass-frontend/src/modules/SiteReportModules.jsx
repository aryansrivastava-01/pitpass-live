import React, { useState } from 'react';
import { TelemetryChart } from '../components/Charts.jsx';
import { DownloadIcon, PrintIcon } from '../components/Icons.jsx';
import { PIT_ID, WATER_PARAMS } from '../useTelemetry.js';

export function WaterBuoyModule({ data }) {
  const { snapshots, rawRows, waterLive } = data;
  const [selectedParam, setSelectedParam] = useState('temp');
  const latestWater = rawRows[rawRows.length - 1] || snapshots[snapshots.length - 1] || {};
  const meta = WATER_PARAMS.find((p) => p.key === selectedParam) || WATER_PARAMS[0];

  const formatVal = (key, val) => {
    if (val == null) return 'No data';
    if (key === 'rain') return val ? 'WET' : 'DRY';
    return val;
  };

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">06 / MINE-WATER &amp; JAL-PRAHARI BUOY</div>
          <h2>Water Quality Screening, Buoy Hardware &amp; Site Context</h2>
          <p className="muted">
            Integrates live ESP32 water/environmental telemetry under site ID <span className="mono">{PIT_ID}</span> alongside prototype hardware documentation.
          </p>
        </div>
        <span className={`prov-badge ${waterLive ? 'prov-measured' : 'prov-simulated'}`}>
          {waterLive ? 'LIVE · ESP32 BUOY' : 'SIMULATED · DEMO'}
        </span>
      </div>

      <div className="water-grid">
        {WATER_PARAMS.map((p) => {
          const val = latestWater[p.key];
          const isMissing = val == null;
          return (
            <button
              key={p.key}
              className={selectedParam === p.key ? 'water-card active' : 'water-card'}
              onClick={() => setSelectedParam(p.key)}
            >
              <div className="water-card-top">
                <span>{p.label.toUpperCase()}</span>
                <small className="mono">{p.sensor}</small>
              </div>
              <strong className={isMissing ? 'mono val-missing' : 'mono'}>
                {formatVal(p.key, val)}
                {!isMissing && p.unit ? <small> {p.unit}</small> : null}
              </strong>
            </button>
          );
        })}
      </div>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">WATER TELEMETRY TREND</div>
            <h3>{meta.label}</h3>
          </div>
          <span className="muted mono">Buoy battery: {latestWater.battery != null ? `${latestWater.battery}%` : 'No data'}</span>
        </div>
        <TelemetryChart
          data={snapshots}
          valueKey={meta.key}
          unit={meta.unit}
          color="var(--cyan)"
          label={meta.label}
        />
        <p className="muted" style={{ marginTop: 10 }}>{meta.note}</p>
        <div className="engineering-callout">
          <strong>Interpretation Status — Not Graded:</strong> Sensor values are preliminary screening telemetry only.
          Laboratory verification, probe calibration, and site approvals are required before aquaculture, irrigation, or drinking-water recommendations.
        </div>
      </section>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">PROTOTYPE HARDWARE &amp; LIVE DEPLOYMENT</div>
            <h3>Jal-Prahari Buoy Architecture &amp; Bench Rig</h3>
          </div>
          <span className="mono muted">ESP-WROOM-32 · 1S Li-ion · Multi-Probe Array</span>
        </div>

        <div className="media-grid">
          <figure className="media-card">
            <img src="/images/buoy-architecture.jpg" alt="Annotated Jal-Prahari floating buoy architecture with solar panel, ESP32, battery, and water probes" />
            <figcaption>
              <strong>System Buoy Diagram</strong>
              <span>6V/10W solar panel, waterproof ESP32 &amp; 18650 enclosure, and caged pH, EC, turbidity &amp; DS18B20 probes.</span>
            </figcaption>
          </figure>

          <figure className="media-card">
            <img src="/images/bench-prototype.jpg" alt="Bench sensor rig showing ESP32 breadboard, turbidity module, pH/EC probe, and DS18B20 waterproof probe" />
            <figcaption>
              <strong>Bench Hardware Rig</strong>
              <span>ESP32 breadboard assembly wired with turbidity module, BNC water probe signal board, and DS18B20 probe.</span>
            </figcaption>
          </figure>

          <figure className="media-card">
            <video controls preload="metadata" playsInline src="/media/buoy-live-demo.mp4" />
            <figcaption>
              <strong>Live Telemetry Bench Run</strong>
              <span>Two-tier prototype buoy with top-deck solar &amp; rain plate streaming live packets to PitPass.</span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">DRAFT DECISION FRAMEWORK &amp; FIELD PRECEDENTS</div>
            <h3>Site Grading (A / B / C) &amp; Post-Mining Reuse Pathways</h3>
          </div>
        </div>
        <div className="kpi-grid kpi-3" style={{ marginBottom: 16 }}>
          <article className="grade-card">
            <span className="grade-letter">A</span>
            <h4>Candidate for Further Assessment</h4>
            <p className="muted">Potential productive use requires lab confirmation, site checks, and permits. Grade A does not certify potable water.</p>
          </article>
          <article className="grade-card">
            <span className="grade-letter">B</span>
            <h4>Conditional Non-Drinking Uses</h4>
            <p className="muted">Irrigation, industrial reuse, or floating solar siting only after soil/water lab tests and structural review.</p>
          </article>
          <article className="grade-card">
            <span className="grade-letter">C</span>
            <h4>Monitoring Only</h4>
            <p className="muted">Investigate hazards and obtain specialist review; no aquaculture or food-production recommendation.</p>
          </article>
        </div>
        <div className="media-grid">
          <figure className="media-card">
            <img src="/images/fish-cage-closeup.jpeg" alt="Fish cage structures on mine-pit water" />
            <figcaption>
              <strong>Aquaculture Precedent</strong>
              <span>Selected Jharkhand abandoned pits have demonstrated cage aquaculture following site-specific verification.</span>
            </figcaption>
          </figure>
          <figure className="media-card">
            <img src="/images/mine-pit-fish-farm-aerial.jpeg" alt="Aerial view of mine pit with floating structures" />
            <figcaption>
              <strong>Evidence-Led Reuse</strong>
              <span>Official documentation outlines pisciculture and eco-reclamation options for vetted quarries.</span>
            </figcaption>
          </figure>
          <figure className="media-card">
            <img src="/images/floating-solar-mine-reservoir.jpeg" alt="Illustrative floating solar array on a reservoir" />
            <figcaption>
              <strong>Floating Solar Pathway</strong>
              <span>Illustrative floating PV array utilizing pit water surfaces without consuming agricultural land.</span>
            </figcaption>
          </figure>
        </div>
      </section>
    </div>
  );
}

export function ReportsAlertsModule({ data }) {
  const { snapshots, rawRows, alerts, totalCount, waterLive, hasMeasuredSolar, exportCsv } = data;
  const [tableView, setTableView] = useState('all');
  const displayRows = [...snapshots].reverse().slice(0, 40);

  const checklist = [
    ['PV measurement accuracy', 'Compare ESP32 sensor readings with calibrated multimeter across multiple operating points.', 'Reference vs. measured V/I/P & % error'],
    ['Energy calculation', 'Run known DC load over a timed duration and verify integrated Wh.', 'Power-time log & E(Wh) verification'],
    ['Fault indication', 'Shade or disconnect one PV channel under controlled low-voltage conditions.', 'Channel comparison & mismatch alert response'],
    ['Battery flow direction', 'Demonstrate charging and discharging through approved charger/BMS and DC load.', 'Signed current polarity & dashboard status'],
    ['Grid shortfall logic', 'Reduce PV/battery availability below load demand and assert isolated grid input.', 'Demand deficit & grid-support indication'],
    ['Combined site telemetry', 'Operate mine-water buoy and solar monitoring together under site ID JH-001.', 'Unified dashboard & full CSV export'],
  ];

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">07 / REPORTS, ALERTS &amp; DATA EXPORT</div>
          <h2>System Diagnostics, Research Dataset &amp; Validation</h2>
          <p className="muted">
            Full SQLite data collection ({totalCount || snapshots.length} stored records for <span className="mono">{PIT_ID}</span>) with complete CSV export and print-ready reporting.
          </p>
        </div>
        <div className="header-badges">
          <button className="os-btn" onClick={exportCsv}>
            <DownloadIcon /> Export Full CSV
          </button>
          <button className="os-btn os-btn-ghost" onClick={() => window.print()}>
            <PrintIcon /> Print / PDF
          </button>
        </div>
      </div>

      <div className="kpi-grid kpi-3">
        <article className="kpi-card">
          <div className="kpi-top"><span>DATABASE RECORDS ({PIT_ID})</span></div>
          <strong className="mono">{totalCount || snapshots.length}</strong>
          <p className="muted">{rawRows.length ? 'Stored SQLite ESP32 packets' : 'Simulated demonstration snapshots'}</p>
        </article>
        <article className="kpi-card">
          <div className="kpi-top"><span>ACTIVE DIAGNOSTIC FLAGS</span></div>
          <strong className="mono">{alerts.length}</strong>
          <p className="muted">Includes disconnected inputs, faults &amp; energy alerts</p>
        </article>
        <article className="kpi-card">
          <div className="kpi-top"><span>TELEMETRY COVERAGE</span></div>
          <strong className="mono">24 CH</strong>
          <p className="muted">Water ({waterLive ? 'ESP32 Live' : 'Demo'}) · Solar ({hasMeasuredSolar ? 'ESP32 Live' : 'Sim'})</p>
        </article>
      </div>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">ALERT &amp; FAULT STREAM</div>
            <h3>Active System Notifications</h3>
          </div>
        </div>
        {alerts.length ? (
          <div className="alerts-list">
            {alerts.map((a) => (
              <div key={a.id} className="alert-row" data-severity={a.severity}>
                <span className="alert-source mono">{a.source}</span>
                <div>
                  <strong>{a.title}</strong>
                  <p className="muted">{a.detail}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">All monitored water and electrical channels are within nominal screening bounds.</p>
        )}
      </section>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">COLLECTED DATASET PREVIEW (LATEST 40 · FULL DB IN CSV)</div>
            <h3>Equipment Readings Log</h3>
          </div>
          <div className="segmented">
            {[
              ['all', 'Combined'],
              ['solar', 'Solar & Power'],
              ['water', 'Water & Buoy'],
            ].map(([id, lbl]) => (
              <button key={id} className={tableView === id ? 'seg-btn active' : 'seg-btn'} onClick={() => setTableView(id)}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap">
          <table className="os-table mono">
            <thead>
              <tr>
                <th>Timestamp</th>
                {(tableView === 'all' || tableView === 'solar') && (
                  <>
                    <th>PV-A (W)</th>
                    <th>PV-B (W)</th>
                    <th>Δ%</th>
                    <th>Batt (V/A)</th>
                    <th>Load (W)</th>
                    <th>Grid (W)</th>
                  </>
                )}
                {(tableView === 'all' || tableView === 'water') && (
                  <>
                    <th>Water °C</th>
                    <th>TDS</th>
                    <th>EC</th>
                    <th>Turb*</th>
                    <th>pH</th>
                    <th>Air °C</th>
                    <th>RH %</th>
                    <th>Rain</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {displayRows.map((r, idx) => (
                <tr key={r.id || `${r.time}-${idx}`}>
                  <td>{r.time}</td>
                  {(tableView === 'all' || tableView === 'solar') && (
                    <>
                      <td>{r.pv_a_w ?? '—'}</td>
                      <td>{r.pv_b_w ?? '—'}</td>
                      <td>{r.mismatch_pct != null ? `${r.mismatch_pct}%` : '—'}</td>
                      <td>{r.batt_v != null ? `${r.batt_v}V / ${r.batt_i ?? '—'}A` : '—'}</td>
                      <td>{r.load_w ?? '—'}</td>
                      <td>{r.grid_import_w ?? '0'}</td>
                    </>
                  )}
                  {(tableView === 'all' || tableView === 'water') && (
                    <>
                      <td>{r.temp ?? 'No data'}</td>
                      <td>{r.tds ?? 'No data'}</td>
                      <td>{r.ec ?? 'No data'}</td>
                      <td>{r.turbidity ?? 'No data'}</td>
                      <td>{r.ph ?? 'No data'}</td>
                      <td>{r.air_temp ?? 'No data'}</td>
                      <td>{r.humidity ?? 'No data'}</td>
                      <td>{r.rain == null ? 'No data' : r.rain ? 'WET' : 'DRY'}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">SYNOPSIS SECTION 13</div>
            <h3>Proposed Evaluation &amp; Demonstration Checklist</h3>
          </div>
        </div>
        <div className="table-wrap">
          <table className="os-table">
            <thead>
              <tr>
                <th>Verification Test</th>
                <th>Method</th>
                <th>Evidence to Record</th>
              </tr>
            </thead>
            <tbody>
              {checklist.map(([test, method, evidence]) => (
                <tr key={test}>
                  <td><strong>{test}</strong></td>
                  <td>{method}</td>
                  <td className="mono">{evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
