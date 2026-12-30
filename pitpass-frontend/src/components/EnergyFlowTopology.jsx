import React, { useState } from 'react';

function FlowPath({ d, active, reverse = false, color = 'var(--emerald)', powerLabel, labelX, labelY }) {
  return (
    <g className={active ? 'flow-group active' : 'flow-group'}>
      <path d={d} className="flow-track" />
      {active && (
        <path
          d={d}
          className={reverse ? 'flow-pulse reverse' : 'flow-pulse'}
          style={{ stroke: color }}
        />
      )}
      {powerLabel && (
        <g transform={`translate(${labelX}, ${labelY})`}>
          <rect x="-34" y="-11" width="68" height="22" rx="4" className="flow-pill-bg" />
          <text
            x="0"
            y="3.5"
            textAnchor="middle"
            className="flow-pill-text"
            style={{ fill: active ? color : 'var(--text-muted)' }}
          >
            {powerLabel}
          </text>
        </g>
      )}
    </g>
  );
}

export function EnergyFlowTopology({ latest, operating, provenance = 'simulated' }) {
  const [selectedNode, setSelectedNode] = useState('mppt');

  const s = latest || {};
  const pvAW = s.pv_a_w ?? 0;
  const pvBW = s.pv_b_w ?? 0;
  const pvTotal = s.pv_total_w ?? 0;
  const battI = s.batt_i ?? 0;
  const battW = s.batt_w ?? 0;
  const loadW = s.load_w ?? 0;
  const gridW = s.grid_import_w ?? 0;
  const curtailW = s.curtailment_w ?? 0;
  const mismatch = s.mismatch_pct ?? 0;

  const charging = battI > 0.05;
  const discharging = battI < -0.05;
  const pvToLoad = pvTotal > 0.2 && loadW > 0.1;
  const gridActive = gridW > 0.5;

  const nodeDetails = {
    pvA: {
      title: 'PV Channel A',
      role: 'Instrumented Solar Input 01',
      metrics: [
        ['Voltage', s.pv_a_v != null ? `${s.pv_a_v} V` : 'No data'],
        ['Current', s.pv_a_i != null ? `${s.pv_a_i} A` : 'No data'],
        ['Instant Power', s.pv_a_w != null ? `${s.pv_a_w} W` : 'No data'],
      ],
      note: 'Independent PV measurement channel paired with Channel B for comparative underperformance diagnostics.',
    },
    pvB: {
      title: 'PV Channel B',
      role: 'Instrumented Solar Input 02',
      metrics: [
        ['Voltage', s.pv_b_v != null ? `${s.pv_b_v} V` : 'No data'],
        ['Current', s.pv_b_i != null ? `${s.pv_b_i} A` : 'No data'],
        ['Peer Mismatch', s.mismatch_pct != null ? `${s.mismatch_pct}%` : 'No data'],
      ],
      note:
        mismatch >= 15
          ? 'Diagnostic alert: channel output diverges from Channel A (>15%). Check shading, soiling, or wiring.'
          : 'Operating within normal tolerance relative to Channel A.',
    },
    mppt: {
      title: 'MPPT / Charge Controller',
      role: 'Power Conversion & Regulation Layer',
      metrics: [
        ['Total PV In', s.pv_total_w != null ? `${s.pv_total_w} W` : 'No data'],
        ['Curtail / Surplus', `${curtailW.toFixed(1)} W`],
        ['Operating Mode', operating?.code || 'IDLE'],
      ],
      note: 'Power conversion is handled by dedicated MPPT/charge hardware; PitPass monitors electrical parameters without replacing controller protection.',
    },
    battery: {
      title: 'Battery Pack & BMS',
      role: 'Energy Storage Subsystem',
      metrics: [
        ['Pack Voltage', s.batt_v != null ? `${s.batt_v} V` : 'No data'],
        ['Signed Current', s.batt_i != null ? `${s.batt_i > 0 ? '+' : ''}${s.batt_i} A` : 'No data'],
        ['State of Charge', s.batt_soc != null ? `${s.batt_soc}%` : 'No data'],
      ],
      note: 'Positive current indicates PV charging; negative current indicates discharge supporting the DC load.',
    },
    load: {
      title: 'Controlled DC Load',
      role: 'Site / Bench Demand Interface',
      metrics: [
        ['Bus Voltage', s.load_v != null ? `${s.load_v} V` : 'No data'],
        ['Load Current', s.load_i != null ? `${s.load_i} A` : 'No data'],
        ['Demand Power', s.load_w != null ? `${s.load_w} W` : 'No data'],
      ],
      note: 'Represents connected site instrumentation/DC load used to evaluate energy balance and demand shortfall.',
    },
    grid: {
      title: 'Isolated / Simulated Grid Support',
      role: 'Supervisory Shortfall Indicator',
      metrics: [
        ['Availability', s.grid_available ? 'AVAILABLE' : 'OFF'],
        ['Grid Import', `${gridW.toFixed(2)} W`],
        ['Switching Boundary', 'MONITORING ONLY'],
      ],
      note: 'Safety Boundary (Section 5 & 11): ESP32 must never switch live AC mains directly. Utility changeover requires certified protective hardware.',
    },
  };

  const activeInfo = nodeDetails[selectedNode] || nodeDetails.mppt;

  return (
    <div className="topology-layout">
      <div className="topology-canvas-wrap">
        <div className="topology-header-bar">
          <div className="topology-status-pill" data-tone={operating?.tone || 'emerald'}>
            <span className="status-dot" />
            <span>{operating?.label || 'Monitoring active'}</span>
          </div>
          <span className={`prov-badge prov-${provenance}`}>
            {provenance === 'measured' ? 'MEASURED · ESP32' : 'SIMULATED · TOPOLOGY'}
          </span>
        </div>

        <svg viewBox="0 0 860 400" className="topology-svg" role="img" aria-label="Animated Solar Energy Flow Topology">
          {/* Background architectural grid */}
          <defs>
            <pattern id="topo-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="var(--border-subtle)" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="860" height="400" fill="url(#topo-grid)" rx="8" />

          {/* Flow paths */}
          <FlowPath
            d="M 190 95 L 285 95 L 285 182 L 335 182"
            active={pvAW > 0.2}
            color="var(--amber)"
            powerLabel={`${pvAW.toFixed(1)} W`}
            labelX={245}
            labelY={95}
          />
          <FlowPath
            d="M 190 305 L 285 305 L 285 218 L 335 218"
            active={pvBW > 0.2}
            color={mismatch >= 15 ? 'var(--crimson)' : 'var(--amber)'}
            powerLabel={`${pvBW.toFixed(1)} W`}
            labelX={245}
            labelY={305}
          />
          {/* MPPT to Load */}
          <FlowPath
            d="M 505 182 L 660 182"
            active={pvToLoad}
            color="var(--emerald)"
            powerLabel={pvToLoad ? `${Math.min(pvTotal, loadW).toFixed(1)} W` : '0 W'}
            labelX={582}
            labelY={162}
          />
          {/* MPPT <-> Battery */}
          <FlowPath
            d="M 420 245 L 420 296"
            active={charging || discharging}
            reverse={discharging}
            color={charging ? 'var(--emerald)' : 'var(--cyan)'}
            powerLabel={`${battW >= 0 ? '+' : ''}${battW.toFixed(1)} W`}
            labelX={420}
            labelY={270}
          />
          {/* Battery -> Load when discharging */}
          <FlowPath
            d="M 505 330 L 745 330 L 745 242"
            active={discharging}
            color="var(--cyan)"
            powerLabel={discharging ? `${Math.abs(battW).toFixed(1)} W` : ''}
            labelX={625}
            labelY={330}
          />
          {/* Grid -> Load when shortfall */}
          <FlowPath
            d="M 745 102 L 745 148"
            active={gridActive}
            color="var(--crimson)"
            powerLabel={gridActive ? `${gridW.toFixed(1)} W` : 'STANDBY'}
            labelX={745}
            labelY={125}
          />

          {/* Nodes */}
          {/* PV Channel A */}
          <g
            className={`topo-node ${selectedNode === 'pvA' ? 'selected' : ''}`}
            onClick={() => setSelectedNode('pvA')}
          >
            <rect x="28" y="48" width="162" height="94" rx="8" />
            <text x="42" y="70" className="topo-kicker">PV CHANNEL A</text>
            <text x="42" y="96" className="topo-val">{pvAW.toFixed(1)} W</text>
            <text x="42" y="118" className="topo-sub">
              {s.pv_a_v ?? '—'} V · {s.pv_a_i ?? '—'} A
            </text>
            <circle cx="172" cy="65" r="4.5" fill={pvAW > 0.2 ? 'var(--amber)' : 'var(--text-muted)'} />
          </g>

          {/* PV Channel B */}
          <g
            className={`topo-node ${selectedNode === 'pvB' ? 'selected' : ''}`}
            onClick={() => setSelectedNode('pvB')}
          >
            <rect x="28" y="258" width="162" height="94" rx="8" />
            <text x="42" y="280" className="topo-kicker">PV CHANNEL B</text>
            <text x="42" y="306" className="topo-val">{pvBW.toFixed(1)} W</text>
            <text x="42" y="328" className="topo-sub">
              {s.pv_b_v ?? '—'} V · {s.pv_b_i ?? '—'} A
            </text>
            <circle
              cx="172"
              cy="275"
              r="4.5"
              fill={mismatch >= 15 ? 'var(--crimson)' : pvBW > 0.2 ? 'var(--amber)' : 'var(--text-muted)'}
            />
          </g>

          {/* MPPT / Controller */}
          <g
            className={`topo-node ${selectedNode === 'mppt' ? 'selected' : ''}`}
            onClick={() => setSelectedNode('mppt')}
          >
            <rect x="335" y="148" width="170" height="96" rx="8" />
            <text x="350" y="172" className="topo-kicker">MPPT / CONTROLLER</text>
            <text x="350" y="198" className="topo-val">{pvTotal.toFixed(1)} W IN</text>
            <text x="350" y="220" className="topo-sub">
              {curtailW > 0 ? `Curtail: ${curtailW.toFixed(1)} W` : 'Supervisory telemetry'}
            </text>
          </g>

          {/* Battery / BMS */}
          <g
            className={`topo-node ${selectedNode === 'battery' ? 'selected' : ''}`}
            onClick={() => setSelectedNode('battery')}
          >
            <rect x="335" y="296" width="170" height="84" rx="8" />
            <text x="350" y="318" className="topo-kicker">BATTERY &amp; BMS</text>
            <text x="350" y="344" className="topo-val">
              {s.batt_soc != null ? `${s.batt_soc}% SOC` : '—'}
            </text>
            <text x="350" y="364" className="topo-sub">
              {s.batt_v ?? '—'} V · {battI > 0 ? `+${battI}` : battI} A ({charging ? 'CHG' : discharging ? 'DIS' : 'IDLE'})
            </text>
          </g>

          {/* DC Load */}
          <g
            className={`topo-node ${selectedNode === 'load' ? 'selected' : ''}`}
            onClick={() => setSelectedNode('load')}
          >
            <rect x="660" y="148" width="172" height="94" rx="8" />
            <text x="674" y="170" className="topo-kicker">CONTROLLED DC LOAD</text>
            <text x="674" y="196" className="topo-val">{loadW.toFixed(1)} W</text>
            <text x="674" y="218" className="topo-sub">
              {s.load_v ?? '—'} V · {s.load_i ?? '—'} A
            </text>
          </g>

          {/* Isolated / Simulated Grid */}
          <g
            className={`topo-node ${selectedNode === 'grid' ? 'selected' : ''}`}
            onClick={() => setSelectedNode('grid')}
          >
            <rect x="660" y="22" width="172" height="80" rx="8" />
            <text x="674" y="44" className="topo-kicker">GRID SUPPORT (SIM)</text>
            <text x="674" y="68" className="topo-val">
              {gridActive ? `${gridW.toFixed(1)} W` : '0.0 W'}
            </text>
            <text x="674" y="88" className="topo-sub">
              {gridActive ? 'IMPORT ACTIVE' : s.grid_available ? 'ISOLATED · READY' : 'UNAVAILABLE'}
            </text>
          </g>
        </svg>
      </div>

      <aside className="topology-inspector">
        <div className="eyebrow">NODE INSPECTOR</div>
        <h3>{activeInfo.title}</h3>
        <p className="muted">{activeInfo.role}</p>
        <div className="inspector-metrics">
          {activeInfo.metrics.map(([k, v]) => (
            <div key={k} className="inspector-row">
              <span>{k}</span>
              <strong className="mono">{v}</strong>
            </div>
          ))}
        </div>
        <div className="safety-note">
          <strong>ENGINEERING NOTE</strong>
          <p>{activeInfo.note}</p>
        </div>
      </aside>
    </div>
  );
}
