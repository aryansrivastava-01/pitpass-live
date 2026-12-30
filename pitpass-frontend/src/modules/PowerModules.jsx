import React from 'react';
import { TelemetryChart } from '../components/Charts.jsx';

export function BatteryBmsModule({ data }) {
  const { snapshots, latest, hasMeasuredSolar } = data;
  const s = latest || {};
  const prov = hasMeasuredSolar ? 'measured' : 'simulated';
  const battI = s.batt_i ?? 0;
  const stateLabel = battI > 0.05 ? 'CHARGING (+)' : battI < -0.05 ? 'DISCHARGING (-)' : 'FLOAT / IDLE';
  const stateTone = battI > 0.05 ? 'emerald' : battI < -0.05 ? 'cyan' : 'amber';

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">04 / BATTERY &amp; BMS TELEMETRY</div>
          <h2>Storage Voltage, Signed Current &amp; State of Charge</h2>
          <p className="muted">
            Monitors charge/discharge direction (<span className="mono">P_batt = V_batt × I_batt</span>) and distinguishes BMS SOC telemetry from voltage-based estimates.
          </p>
        </div>
        <span className={`prov-badge prov-${prov}`}>
          {prov === 'measured' ? 'MEASURED · ESP32' : 'SIMULATED · BMS'}
        </span>
      </div>

      <div className="kpi-grid kpi-4">
        <article className="kpi-card">
          <div className="kpi-top">
            <span>PACK VOLTAGE</span>
            <span className={`tone-pill tone-${stateTone}`}>{stateLabel}</span>
          </div>
          <strong className="mono">{s.batt_v ?? 'No data'} <small>V</small></strong>
          <p className="muted">Nominal prototype storage bus</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>CHARGE / DISCHARGE CURRENT</span>
          </div>
          <strong className="mono">
            {s.batt_i != null ? `${s.batt_i > 0 ? '+' : ''}${s.batt_i}` : 'No data'} <small>A</small>
          </strong>
          <p className="muted">
            Power flow: <span className="mono">{s.batt_w != null ? `${s.batt_w > 0 ? '+' : ''}${s.batt_w} W` : 'No data'}</span>
          </p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>STATE OF CHARGE (SOC)</span>
            <span className="prov-badge prov-calculated">VOLTAGE EST. / BMS</span>
          </div>
          <strong className="mono">{s.batt_soc ?? 'No data'} <small>%</small></strong>
          <div className="soc-meter">
            <div className="soc-fill" style={{ width: `${Math.max(0, Math.min(100, s.batt_soc || 0))}%` }} />
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>CELL TEMP &amp; BMS ALARM</span>
          </div>
          <strong className="mono">{s.batt_temp ?? 'No data'} <small>°C</small></strong>
          <p className="muted">
            Alarm flag: <span className="mono">{s.bms_alarm || 'NONE'}</span>
          </p>
        </article>
      </div>

      <div className="split-panel">
        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">SIGNED CURRENT HISTORY</div>
              <h3>Battery Charge (+) / Discharge (-) Current (A)</h3>
            </div>
          </div>
          <TelemetryChart
            data={snapshots}
            valueKey="batt_i"
            unit="A"
            color="var(--cyan)"
            showZeroLine
            label="Battery Current"
          />
        </section>

        <section className="panel-card">
          <div className="card-head">
            <div>
              <div className="eyebrow">PACK VOLTAGE PROFILE</div>
              <h3>Terminal Voltage Trend (V)</h3>
            </div>
          </div>
          <TelemetryChart
            data={snapshots}
            valueKey="batt_v"
            unit="V"
            color="var(--emerald)"
            label="Battery Voltage"
          />
        </section>
      </div>

      <div className="engineering-callout">
        <strong>BMS &amp; Chemistry Verification (Synopsis Section 11):</strong> A simple charger module is not a complete BMS.
        Confirm cell chemistry, cutoff thresholds, and overcurrent protection before wiring physical prototype packs.
      </div>
    </div>
  );
}

export function DemandGridModule({ data }) {
  const { snapshots, latest, energySummary, hasMeasuredSolar } = data;
  const s = latest || {};
  const prov = hasMeasuredSolar ? 'measured' : 'simulated';

  const pvW = s.pv_total_w ?? 0;
  const loadW = s.load_w ?? 0;
  const battSupportW = s.batt_i != null && s.batt_i < 0 ? Math.abs(s.batt_w || 0) : 0;
  const gridW = s.grid_import_w ?? 0;
  const localSupplyW = pvW + battSupportW;
  const deficitW = Math.max(0, +(loadW - localSupplyW).toFixed(2));
  const coveragePct = loadW > 0.1 ? Math.min(100, Math.round((localSupplyW / loadW) * 100)) : 100;

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">05 / DEMAND &amp; GRID SUPPORT</div>
          <h2>DC Load Balance, Deficit Detection &amp; Isolated Grid Status</h2>
          <p className="muted">
            Compares connected load demand against local PV and battery availability to flag demand shortfalls safely.
          </p>
        </div>
        <span className={`prov-badge prov-${prov}`}>
          {prov === 'measured' ? 'MEASURED · ESP32' : 'SIMULATED · GRID INPUT'}
        </span>
      </div>

      <div className="kpi-grid kpi-4">
        <article className="kpi-card">
          <div className="kpi-top"><span>CONNECTED DC LOAD</span></div>
          <strong className="mono">{s.load_w ?? 'No data'} <small>W</small></strong>
          <p className="muted">{s.load_v ?? '—'} V · {s.load_i ?? '—'} A</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top"><span>LOCAL SELF-SUFFICIENCY</span></div>
          <strong className="mono">{coveragePct} <small>%</small></strong>
          <p className="muted">PV ({pvW.toFixed(1)} W) + Battery ({battSupportW.toFixed(1)} W)</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top"><span>DEMAND DEFICIT</span></div>
          <strong className="mono" style={{ color: deficitW > 0.5 ? 'var(--crimson)' : 'var(--emerald)' }}>
            {deficitW.toFixed(2)} <small>W</small>
          </strong>
          <p className="muted">{deficitW > 0.5 ? 'Local generation + storage insufficient' : 'Load fully met locally'}</p>
        </article>

        <article className="kpi-card">
          <div className="kpi-top"><span>ISOLATED GRID SUPPORT</span></div>
          <strong className="mono">{gridW.toFixed(2)} <small>W</small></strong>
          <p className="muted">
            Input state: <span className="mono">{s.grid_available ? 'AVAILABLE' : 'OFF'}</span> · Total {energySummary.gridWh ?? 0} Wh
          </p>
        </article>
      </div>

      <section className="panel-card">
        <div className="card-head">
          <div>
            <div className="eyebrow">DEMAND PROFILE</div>
            <h3>Load Power vs. Time (W)</h3>
          </div>
          <span className="mono muted">Session load energy: {energySummary.loadWh ?? 0} Wh</span>
        </div>
        <TelemetryChart
          data={snapshots}
          valueKey="load_w"
          unit="W"
          color="var(--emerald)"
          label="Load Demand"
        />
      </section>
    </div>
  );
}
