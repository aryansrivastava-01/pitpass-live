import React from 'react';
import { PIT_ID } from '../services/telemetryService.js';

export function IntroScreen({ onEnter, connectionLabel }) {
  return (
    <section className="intro-shell">
      <header className="intro-header">
        <div className="intro-brand">
          <div className="pp-badge">PP</div>
          <div>
            <strong>PITPASS INDUSTRIAL SYSTEMS</strong>
            <small>Mine-Water Intelligence &amp; Floating Solar Telemetry</small>
          </div>
        </div>
        <span className="status-pill">{connectionLabel}</span>
      </header>

      <div className="intro-body">
        <div className="intro-kicker">
          <span className="kicker-dot" />
          <span>ENTERPRISE TELEMETRY · ANALYTICS · COMPLIANCE REPORTING</span>
        </div>

        <h1>Precision Intelligence for Post-Mining Water &amp; Floating Solar Assets.</h1>

        <p className="intro-lead">
          PitPass unifies multi-probe mine-water screening, dual-channel photovoltaic monitoring, automated anomaly detection, and audit-ready engineering reports in a single operational control platform.
        </p>

        <div className="intro-cards">
          <article className="intro-card">
            <span className="intro-card-tag">VISION</span>
            <p>
              Transform overlooked post-mining water bodies into verified, safely monitored clean-energy and community-livelihood assets.
            </p>
          </article>
          <article className="intro-card">
            <span className="intro-card-tag">MISSION</span>
            <p>
              Deliver continuous edge-to-cloud visibility with strict data provenance, configurable threshold governance, and transparent reporting.
            </p>
          </article>
          <article className="intro-card">
            <span className="intro-card-tag">CORE TECHNOLOGY</span>
            <p>
              ESP32 field acquisition, PostgreSQL time-series persistence, dual-channel PV diagnostics, and exportable CSV/PDF/Excel documentation.
            </p>
          </article>
        </div>

        <div className="intro-actions">
          <button className="soft-primary-btn" onClick={onEnter}>
            Launch Monitoring Platform →
          </button>
          <span className="muted">
            Site {PIT_ID} · 8 Operational Modules · Live Telemetry &amp; Simulated Solar Checks
          </span>
        </div>
      </div>

      <footer className="intro-footer mono">
        <span>SITE IDENTITY: {PIT_ID} · JHARKHAND PILOT</span>
        <span>MEASURED ESP32 WATER TELEMETRY + CLEARLY BADGED SOLAR SIMULATION</span>
      </footer>
    </section>
  );
}
