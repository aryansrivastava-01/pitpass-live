import React, { useId, useState } from 'react';

export function Sparkline({ series = [], color = 'var(--accent)' }) {
  const valid = series.map((v, i) => ({ v, i })).filter((x) => x.v != null && !Number.isNaN(x.v));
  if (valid.length < 2) {
    return <div className="spark-empty mono">Signal unavailable</div>;
  }
  const w = 220;
  const h = 44;
  const vals = valid.map((x) => x.v);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const pts = valid
    .map((x, idx) => {
      const px = (idx / (valid.length - 1)) * (w - 8) + 4;
      const py = h - 6 - ((x.v - min) / span) * (h - 12);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="spark-svg" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TelemetryChart({
  data = [],
  valueKey,
  unit = '',
  color = 'var(--accent)',
  height = 200,
  showZeroLine = false,
  minBand = null,
  maxBand = null,
  label = 'Series',
}) {
  const gradId = useId().replace(/:/g, '');
  const [hoverIdx, setHoverIdx] = useState(null);

  const pts = data
    .map((d, i) => ({ xIdx: i, val: d[valueKey], time: d.time }))
    .filter((p) => p.val != null && !Number.isNaN(p.val));

  if (!pts.length) {
    return (
      <div className="chart-empty">
        <span>NO DATA AVAILABLE FOR {label.toUpperCase()}</span>
      </div>
    );
  }

  const W = 760;
  const H = height;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const vals = pts.map((p) => p.val);
  let minV = Math.min(...vals, ...(minBand != null ? [minBand] : []));
  let maxV = Math.max(...vals, ...(maxBand != null ? [maxBand] : []));
  if (showZeroLine) {
    minV = Math.min(minV, 0);
    maxV = Math.max(maxV, 0);
  }
  const span = maxV - minV || 1;
  minV -= span * 0.08;
  maxV += span * 0.08;

  const xPos = (i) => (pts.length > 1 ? padL + (i / (pts.length - 1)) * plotW : padL + plotW / 2);
  const yPos = (v) => padT + ((maxV - v) / (maxV - minV || 1)) * plotH;

  const lineCoords = pts.map((p, i) => `${xPos(i).toFixed(1)},${yPos(p.val).toFixed(1)}`).join(' ');
  const areaCoords = `${xPos(0).toFixed(1)},${(padT + plotH).toFixed(1)} ${lineCoords} ${xPos(pts.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)}`;
  const activeIdx = hoverIdx != null ? Math.min(hoverIdx, pts.length - 1) : pts.length - 1;
  const active = pts[activeIdx];

  const gridTicks = [0, 0.33, 0.66, 1].map((t) => {
    const v = maxV - t * (maxV - minV);
    return { y: padT + t * plotH, label: Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1) };
  });

  const yBandTop = maxBand != null ? Math.max(padT, yPos(maxBand)) : null;
  const yBandBot = minBand != null ? Math.min(padT + plotH, yPos(minBand)) : null;

  return (
    <div className="chart-box">
      <div className="chart-readout-strip">
        <span className="mono">{active.time}</span>
        <strong className="mono" style={{ color }}>
          {active.val} {unit}
        </strong>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="precision-svg"
        role="img"
        aria-label={`${label} time series`}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yBandTop != null && yBandBot != null && yBandBot > yBandTop && (
          <rect
            x={padL}
            y={yBandTop}
            width={plotW}
            height={yBandBot - yBandTop}
            fill="var(--success)"
            opacity="0.08"
          />
        )}

        {gridTicks.map((g, idx) => (
          <g key={idx}>
            <line x1={padL} y1={g.y} x2={W - padR} y2={g.y} className="chart-grid-line" />
            <text x={padL - 8} y={g.y + 4} textAnchor="end" className="chart-axis-text">
              {g.label}
            </text>
          </g>
        ))}

        {showZeroLine && minV < 0 && maxV > 0 && (
          <line
            x1={padL}
            y1={yPos(0)}
            x2={W - padR}
            y2={yPos(0)}
            stroke="var(--text-muted)"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.6"
          />
        )}

        {pts.length > 1 && <polygon points={areaCoords} fill={`url(#${gradId})`} />}
        {pts.length > 1 && (
          <polyline
            points={lineCoords}
            fill="none"
            stroke={color}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        <line x1={xPos(activeIdx)} y1={padT} x2={xPos(activeIdx)} y2={padT + plotH} className="chart-crosshair" />
        <circle cx={xPos(activeIdx)} cy={yPos(active.val)} r="4.5" fill={color} stroke="var(--surface-1)" strokeWidth="2" />

        {pts.map((_, i) => {
          const sliceW = plotW / Math.max(1, pts.length);
          return (
            <rect
              key={i}
              x={xPos(i) - sliceW / 2}
              y={padT}
              width={sliceW}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}

        <text x={padL} y={H - 5} className="chart-axis-text">{pts[0].time}</text>
        <text x={W - padR} y={H - 5} textAnchor="end" className="chart-axis-text">{pts[pts.length - 1].time}</text>
      </svg>
    </div>
  );
}

export function DualChannelChart({ data = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const pts = data.filter((d) => d.pv_a_w != null || d.pv_b_w != null);

  if (!pts.length) {
    return (
      <div className="chart-empty">
        <span>NO DUAL-CHANNEL PV DATA AVAILABLE</span>
      </div>
    );
  }

  const W = 760;
  const H = 210;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allVals = pts.flatMap((d) => [d.pv_a_w, d.pv_b_w]).filter((v) => v != null);
  const minV = Math.max(0, Math.min(...allVals) * 0.85);
  const maxV = Math.max(...allVals) * 1.12 || 10;

  const xPos = (i) => (pts.length > 1 ? padL + (i / (pts.length - 1)) * plotW : padL + plotW / 2);
  const yPos = (v) => padT + ((maxV - v) / (maxV - minV || 1)) * plotH;

  const lineA = pts.map((p, i) => (p.pv_a_w != null ? `${xPos(i).toFixed(1)},${yPos(p.pv_a_w).toFixed(1)}` : null)).filter(Boolean).join(' ');
  const lineB = pts.map((p, i) => (p.pv_b_w != null ? `${xPos(i).toFixed(1)},${yPos(p.pv_b_w).toFixed(1)}` : null)).filter(Boolean).join(' ');

  const activeIdx = hoverIdx != null ? Math.min(hoverIdx, pts.length - 1) : pts.length - 1;
  const active = pts[activeIdx];

  return (
    <div className="chart-box">
      <div className="chart-readout-strip">
        <span className="mono">{active.time}</span>
        <div className="chart-legend-inline mono">
          <span style={{ color: 'var(--accent)' }}>CH-A: {active.pv_a_w ?? 'No data'} W</span>
          <span style={{ color: 'var(--cyan)' }}>CH-B: {active.pv_b_w ?? 'No data'} W</span>
          <span>Δ {active.mismatch_pct != null ? `${active.mismatch_pct}%` : '—'}</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="precision-svg" onMouseLeave={() => setHoverIdx(null)}>
        {[0, 0.33, 0.66, 1].map((t, idx) => {
          const y = padT + t * plotH;
          const val = maxV - t * (maxV - minV);
          return (
            <g key={idx}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} className="chart-grid-line" />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="chart-axis-text">{val.toFixed(1)}W</text>
            </g>
          );
        })}

        {pts.length > 1 && (
          <>
            <polyline points={lineA} fill="none" stroke="var(--accent)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points={lineB} fill="none" stroke="var(--cyan)" strokeWidth="2.3" strokeDasharray="6 3" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        <line x1={xPos(activeIdx)} y1={padT} x2={xPos(activeIdx)} y2={padT + plotH} className="chart-crosshair" />
        {active.pv_a_w != null && <circle cx={xPos(activeIdx)} cy={yPos(active.pv_a_w)} r="4.5" fill="var(--accent)" />}
        {active.pv_b_w != null && <circle cx={xPos(activeIdx)} cy={yPos(active.pv_b_w)} r="4.5" fill="var(--cyan)" />}

        {pts.map((_, i) => {
          const sliceW = plotW / Math.max(1, pts.length);
          return (
            <rect key={i} x={xPos(i) - sliceW / 2} y={padT} width={sliceW} height={plotH} fill="transparent" onMouseEnter={() => setHoverIdx(i)} />
          );
        })}

        <text x={padL} y={H - 5} className="chart-axis-text">{pts[0].time}</text>
        <text x={W - padR} y={H - 5} textAnchor="end" className="chart-axis-text">{pts[pts.length - 1].time}</text>
      </svg>
    </div>
  );
}

export function MismatchGauge({ mismatchPct = 0 }) {
  const pct = Math.max(0, Math.min(100, mismatchPct ?? 0));
  const r = 68;
  const c = Math.PI * r;
  const offset = c * (1 - pct / 100);
  const tone = pct >= 25 ? 'var(--crimson)' : pct >= 15 ? 'var(--amber)' : 'var(--emerald)';
  const status = pct >= 25 ? 'FAULT ALERT' : pct >= 15 ? 'UNDERPERFORMING' : 'MATCHED';

  return (
    <div className="gauge-wrap">
      <svg viewBox="0 0 180 108" className="gauge-svg" aria-label={`Panel mismatch ${pct}%`}>
        <path d="M 22 92 A 68 68 0 0 1 158 92" fill="none" stroke="var(--border-strong)" strokeWidth="11" strokeLinecap="round" />
        <path
          d="M 22 92 A 68 68 0 0 1 158 92"
          fill="none"
          stroke={tone}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 450ms ease, stroke 300ms ease' }}
        />
        <text x="90" y="72" textAnchor="middle" className="gauge-value">{mismatchPct == null ? '—' : `${pct.toFixed(1)}%`}</text>
        <text x="90" y="92" textAnchor="middle" className="gauge-label" fill={tone}>{status}</text>
      </svg>
      <div className="gauge-scale mono">
        <span>0% BALANCED</span>
        <span>15% WARN</span>
        <span>25%+ ALERT</span>
      </div>
    </div>
  );
}
