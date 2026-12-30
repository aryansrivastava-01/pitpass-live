import React, { useState } from 'react';

export function AlertsPage({ data }) {
  const { alerts, toggleAlertResolved } = data;
  const [filter, setFilter] = useState('ALL');

  const rows = alerts.filter((a) => filter === 'ALL' || a.status === filter);
  const activeCount = alerts.filter((a) => a.status === 'ACTIVE').length;
  const resolvedCount = alerts.filter((a) => a.status === 'RESOLVED').length;

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">06 / ALERTS &amp; NOTIFICATIONS</div>
          <h2>Threshold Violations &amp; Resolution Tracking</h2>
          <p className="muted">
            {activeCount} active · {resolvedCount} resolved — derived directly from live parameter thresholds and sensor connectivity.
          </p>
        </div>
        <div className="segmented">
          {['ALL', 'ACTIVE', 'RESOLVED'].map((f) => (
            <button key={f} className={filter === f ? 'seg-btn active' : 'seg-btn'} onClick={() => setFilter(f)}>
              {f}
            </button>
          ))}
        </div>
      </div>

      <section className="panel-card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 0 }}>
          <table className="os-table mono">
            <thead>
              <tr>
                <th>Alert ID</th>
                <th>Parameter</th>
                <th>Recorded</th>
                <th>Threshold</th>
                <th>Severity</th>
                <th>Date &amp; Time</th>
                <th>Device ID</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((a) => (
                  <tr key={a.id}>
                    <td>{a.id}</td>
                    <td style={{ fontFamily: 'Inter, sans-serif', fontWeight: 500 }}>{a.param}</td>
                    <td>{a.recorded}</td>
                    <td className="muted">{a.threshold}</td>
                    <td><span className={`status-badge st-${a.severity.toLowerCase()}`}>{a.severity}</span></td>
                    <td>{a.date} {a.time}</td>
                    <td>{a.deviceId}</td>
                    <td><span className={`status-badge st-${a.status.toLowerCase()}`}>{a.status}</span></td>
                    <td>
                      <button className="os-btn os-btn-ghost" onClick={() => toggleAlertResolved(a.id)}>
                        {a.status === 'ACTIVE' ? 'Mark Resolved' : 'Reopen'}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: 28 }}>
                    No alerts in the {filter} view.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function DevicesPage({ data }) {
  const { devices } = data;

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">07 / DEVICE MANAGEMENT &amp; BUOY HARDWARE</div>
          <h2>Connected Nodes, Jal-Prahari Buoy &amp; Field Context</h2>
          <p className="muted">
            Monitor hardware connectivity alongside physical buoy schematics, bench rig photography, and live deployment video.
          </p>
        </div>
      </div>

      <div className="kpi-grid kpi-2">
        {devices.map((d) => (
          <article key={d.id} className="panel-card">
            <div className="card-head">
              <div>
                <div className="eyebrow">{d.id}</div>
                <h3>{d.name}</h3>
                <p className="muted">{d.type}</p>
              </div>
              <span className={`status-badge st-${d.status.toLowerCase()}`}>{d.status}</span>
            </div>
            <div className="spec-list">
              <div><span>Last Communication</span><strong className="mono">{d.lastSeen}</strong></div>
              <div><span>Node Health</span><strong className="mono">{d.health}</strong></div>
              <div><span>Associated Channels</span><strong>{d.params}</strong></div>
            </div>
          </article>
        ))}
      </div>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">PROTOTYPE HARDWARE &amp; LIVE DEPLOYMENT</div>
            <h3>Jal-Prahari Buoy Architecture &amp; Bench Rig</h3>
          </div>
          <span className="mono muted">ESP-WROOM-32 · 6V/10W PV · 1S Li-ion · Multi-Probe Array</span>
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
              <span>ESP32 breadboard assembly wired with turbidity module, BNC probe board, and DS18B20 probe.</span>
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

export function SettingsPage({ data, theme, onToggleTheme }) {
  const { thresholds, updateThreshold, resetThresholds } = data;

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">08 / PLATFORM SETTINGS &amp; THRESHOLD GOVERNANCE</div>
          <h2>Configurable Operating Limits &amp; Preferences</h2>
          <p className="muted">
            Adjusting thresholds updates <span className="mono">NORMAL</span>, <span className="mono">WARNING</span>, and <span className="mono">CRITICAL</span> classifications across all modules immediately.
          </p>
        </div>
        <div className="header-badges">
          <button className="os-btn os-btn-ghost" onClick={onToggleTheme}>
            Theme: {theme === 'dark' ? 'Soft Dark Industrial' : 'Field Light'}
          </button>
          <button className="os-btn" onClick={resetThresholds}>
            Reset Default Limits
          </button>
        </div>
      </div>

      <section className="panel-card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 0 }}>
          <table className="os-table mono">
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Safe Min</th>
                <th>Warn Low</th>
                <th>Warn High</th>
                <th>Safe Max</th>
                <th>Current Status</th>
              </tr>
            </thead>
            <tbody>
              {thresholds.map((t) => {
                const liveParam = data.parameters.find((p) => p.id === t.id);
                const st = liveParam?.status || 'OFFLINE';
                return (
                  <tr key={t.id}>
                    <td style={{ fontFamily: 'Inter, sans-serif', fontWeight: 500 }}>
                      {t.name} <span className="muted">({t.unit})</span>
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.1"
                        className="os-input num-input"
                        value={t.min}
                        onChange={(e) => updateThreshold(t.id, 'min', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.1"
                        className="os-input num-input"
                        value={t.warnLow}
                        onChange={(e) => updateThreshold(t.id, 'warnLow', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.1"
                        className="os-input num-input"
                        value={t.warnHigh}
                        onChange={(e) => updateThreshold(t.id, 'warnHigh', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.1"
                        className="os-input num-input"
                        value={t.max}
                        onChange={(e) => updateThreshold(t.id, 'max', e.target.value)}
                      />
                    </td>
                    <td><span className={`status-badge st-${st.toLowerCase()}`}>{st}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
