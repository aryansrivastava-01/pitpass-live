import { useCallback, useEffect, useMemo, useState } from 'react';
import { classifyValue, DEFAULT_PARAM_CONFIG, loadThresholdConfig, saveThresholdConfig } from '../utils/thresholds.js';

export const PIT_ID = import.meta.env.VITE_PIT_ID || 'JH-001';
const RAW_API = (import.meta.env.VITE_API_URL || '').trim();
const USE_API = RAW_API !== 'simulation' && (Boolean(RAW_API) || import.meta.env.PROD);
export const API_BASE = RAW_API === 'same-origin' || !RAW_API ? '' : RAW_API.replace(/\/$/, '');
const POLL_MS = 15000;

export const SCENARIOS = [
  { id: 'auto', label: 'Balanced PV Charging', desc: 'PV supplies load and charges battery' },
  { id: 'surplus_full', label: 'Battery Full · Curtailment', desc: 'PV supplies load; surplus curtailed' },
  { id: 'battery_discharge', label: 'Low Irradiance · Battery Support', desc: 'PV drops; battery sustains DC load' },
  { id: 'grid_shortfall', label: 'Demand Shortfall · Grid Support', desc: 'PV + battery insufficient; isolated grid active' },
  { id: 'channel_mismatch', label: 'Channel B Shading / Mismatch', desc: 'Channel B diverges >15% from peer A' },
];

export const CONNECTION_STATES = {
  simulation: { label: 'DEMO DATA MODE', tone: 'warning', sub: () => 'Simulated telemetry active' },
  connecting: { label: 'CONNECTING', tone: 'info', sub: () => 'Syncing PitPass API' },
  live: { label: 'CONNECTED · LIVE ESP32', tone: 'success', sub: (t) => (t ? `Synced ${ago(t)}` : 'Active') },
  stale: { label: 'STALE TELEMETRY', tone: 'warning', sub: (t) => (t ? `Last packet ${ago(t)}` : 'Device quiet') },
  nodata: { label: 'WAITING FOR DATA', tone: 'muted', sub: () => 'No packets received yet' },
  offline: { label: 'SERVER UNREACHABLE', tone: 'critical', sub: () => 'Showing cached records' },
};

const DEMO_SEED = [
  { ts: Date.now() / 1000 - 240, temp: 24.6, tds: 416, ec: 648, turbidity: 94, ph: 7.21, air_temp: 33.8, humidity: 53.5, lm35: 31.2, rain: 0, battery: 92 },
  { ts: Date.now() / 1000 - 210, temp: 24.7, tds: 418, ec: 652, turbidity: 95, ph: 7.20, air_temp: 34.1, humidity: 53.1, lm35: 31.4, rain: 0, battery: 91 },
  { ts: Date.now() / 1000 - 180, temp: 24.8, tds: 419, ec: 654, turbidity: 96, ph: 7.19, air_temp: 34.5, humidity: 52.6, lm35: 31.7, rain: 0, battery: 91 },
  { ts: Date.now() / 1000 - 150, temp: 24.8, tds: 421, ec: 658, turbidity: 98, ph: 7.18, air_temp: 35.0, humidity: 52.0, lm35: 31.9, rain: 0, battery: 90 },
  { ts: Date.now() / 1000 - 120, temp: 24.9, tds: 422, ec: 660, turbidity: 99, ph: 7.17, air_temp: 35.4, humidity: 51.4, lm35: 32.1, rain: 0, battery: 90 },
  { ts: Date.now() / 1000 - 90, temp: 24.87, tds: 423.68, ec: 662, turbidity: 100, ph: 7.15, air_temp: 35.9, humidity: 50.9, lm35: null, rain: 0, battery: 90 },
  { ts: Date.now() / 1000 - 60, temp: 24.87, tds: 423.68, ec: 662, turbidity: 100, ph: 7.15, air_temp: 36.2, humidity: 50.6, lm35: null, rain: 0, battery: 90 },
  { ts: Date.now() / 1000 - 30, temp: 24.89, tds: 424.1, ec: 664, turbidity: 101, ph: 7.16, air_temp: 36.4, humidity: 50.5, lm35: null, rain: 0, battery: 90 },
];

function ago(epoch) {
  if (!epoch) return '';
  const s = Math.max(0, Math.round(Date.now() / 1000 - epoch));
  if (s < 90) return `${s}s ago`;
  if (s < 5400) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
}

const fmtDate = (ts) =>
  new Date(ts * 1000).toLocaleDateString('en-CA'); // YYYY-MM-DD

const fmtClock = (ts) =>
  new Date(ts * 1000).toLocaleTimeString('en-GB', { hour12: false });

const fmtStamp = (ts) =>
  new Date(ts * 1000).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

function buildSimSolar(index, total, scenario, batteryHint) {
  const phase = (index / Math.max(1, total - 1)) * Math.PI;
  const wave = Math.sin(phase * 1.4 + 0.35);
  const jitter = Math.sin(index * 1.7) * 0.15;

  let pvAV = 17.8 + wave * 0.6 + jitter * 0.3;
  let pvAI = 1.65 + wave * 0.35 + jitter * 0.08;
  let pvBV = 17.7 + wave * 0.55 - jitter * 0.2;
  let pvBI = 1.62 + wave * 0.34 - jitter * 0.07;
  let battV = 12.85 + wave * 0.18;
  let battSoc = batteryHint != null ? Math.min(99, Math.max(25, batteryHint)) : 78 + Math.round(wave * 6);
  let loadV = 12.1;
  let loadI = 1.45 + Math.cos(index * 0.9) * 0.12;
  let gridAvailable = 1;
  let gridImportW = 0;

  if (scenario === 'surplus_full') {
    battSoc = 99;
    battV = 13.72;
    loadI = 1.1;
    pvAI = 1.85 + wave * 0.2;
    pvBI = 1.83 + wave * 0.2;
  } else if (scenario === 'battery_discharge') {
    pvAV = 14.2 + jitter * 0.2;
    pvAI = 0.24 + Math.max(0, wave) * 0.12;
    pvBV = 14.1 - jitter * 0.2;
    pvBI = 0.23 + Math.max(0, wave) * 0.11;
    battSoc = 54 - Math.round((index / Math.max(1, total)) * 4);
    battV = 12.24;
    loadI = 2.15 + Math.sin(index * 0.7) * 0.08;
  } else if (scenario === 'grid_shortfall') {
    pvAV = 11.4;
    pvAI = 0.09;
    pvBV = 11.2;
    pvBI = 0.08;
    battSoc = 16;
    battV = 11.45;
    loadI = 3.25;
  } else if (scenario === 'channel_mismatch') {
    pvBV = 15.6 + jitter * 0.25;
    pvBI = 0.58 + wave * 0.1;
  }

  const pvAW = +(pvAV * pvAI).toFixed(2);
  const pvBW = +(pvBV * pvBI).toFixed(2);
  const pvTotalW = +(pvAW + pvBW).toFixed(2);
  const loadW = +(loadV * loadI).toFixed(2);

  let battI;
  if (scenario === 'grid_shortfall') {
    battI = -0.15;
    gridImportW = Math.max(0, +(loadW - pvTotalW - Math.abs(battV * battI)).toFixed(2));
  } else if (scenario === 'surplus_full') {
    battI = 0.05;
  } else {
    battI = +((pvTotalW - loadW) / battV).toFixed(2);
  }

  const battW = +(battV * battI).toFixed(2);
  const mismatchPct =
    Math.max(pvAW, pvBW) > 0.05 ? +((Math.abs(pvAW - pvBW) / Math.max(pvAW, pvBW)) * 100).toFixed(1) : 0;

  return {
    pv_a_v: +pvAV.toFixed(2),
    pv_a_i: +pvAI.toFixed(2),
    pv_a_w: pvAW,
    pv_b_v: +pvBV.toFixed(2),
    pv_b_i: +pvBI.toFixed(2),
    pv_b_w: pvBW,
    pv_total_w: pvTotalW,
    mismatch_pct: mismatchPct,
    batt_v: +battV.toFixed(2),
    batt_i: battI,
    batt_w: battW,
    batt_soc: battSoc,
    batt_temp: +(29.4 + wave * 1.1).toFixed(1),
    bms_alarm: scenario === 'grid_shortfall' ? 'LOW_SOC_WARN' : 'NONE',
    load_v: +loadV.toFixed(2),
    load_i: +loadI.toFixed(2),
    load_w: loadW,
    grid_available: gridAvailable,
    grid_import_w: gridImportW,
    curtailment_w: scenario === 'surplus_full' ? Math.max(0, +(pvTotalW - loadW - 1.5).toFixed(2)) : 0,
  };
}

export function deriveOperatingState(s) {
  if (!s) return { code: 'NO_DATA', label: 'Awaiting telemetry', tone: 'muted', detail: '' };
  const pvW = s.pv_total_w ?? 0;
  const loadW = s.load_w ?? 0;
  const battI = s.batt_i ?? 0;
  const soc = s.batt_soc ?? 50;
  const gridW = s.grid_import_w ?? 0;
  const mismatch = s.mismatch_pct ?? 0;

  if (mismatch >= 15) {
    return {
      code: 'CHANNEL_MISMATCH',
      label: `String mismatch detected (${mismatch}%)`,
      tone: 'crimson',
      detail: 'Peer channel divergence exceeds 15% threshold — inspect shading, soiling, or wiring.',
    };
  }
  if (gridW > 0.5) {
    return {
      code: 'GRID_SUPPORT',
      label: 'Demand shortfall · Grid-support active',
      tone: 'crimson',
      detail: 'Available PV and battery reserve cannot meet load; isolated/simulated grid support active.',
    };
  }
  if (pvW >= loadW && soc >= 98) {
    return {
      code: 'PV_CURTAIL',
      label: 'PV supplies load · Battery full',
      tone: 'amber',
      detail: 'Battery near full SOC; surplus PV generation is curtailed or exported where approved.',
    };
  }
  if (pvW >= loadW && battI > 0.05) {
    return {
      code: 'PV_CHARGE',
      label: 'PV → Load & Battery charging',
      tone: 'emerald',
      detail: 'PV generation exceeds demand; surplus charges battery via charge controller.',
    };
  }
  return {
    code: 'BATTERY_SUPPORT',
    label: 'Battery discharging to support load',
    tone: 'cyan',
    detail: 'PV output below load demand; battery reserve supports controlled DC load.',
  };
}

export function useEnterpriseTelemetry(scenario = 'auto') {
  const [thresholds, setThresholds] = useState(loadThresholdConfig);
  const [resolvedIds, setResolvedIds] = useState(() => new Set());
  const [rawState, setRawState] = useState(
    USE_API
      ? { rows: [], mode: 'connecting', lastSeen: null, totalCount: 0, energySummary: {} }
      : { rows: DEMO_SEED, mode: 'simulation', lastSeen: DEMO_SEED[DEMO_SEED.length - 1].ts, totalCount: DEMO_SEED.length, energySummary: {} }
  );

  const fetchHistory = useCallback(async () => {
    if (!USE_API) return;
    try {
      const r = await fetch(`${API_BASE}/api/telemetry/history?pit=${encodeURIComponent(PIT_ID)}&limit=240`);
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      const rows = (j.rows || []).map((x) => ({
        ...x,
        time: fmtStamp(x.ts),
        dateStr: fmtDate(x.ts),
        clockStr: fmtClock(x.ts),
      }));
      setRawState({
        rows,
        mode: !rows.length ? 'nodata' : j.stale ? 'stale' : 'live',
        lastSeen: j.last_seen,
        totalCount: j.total_count ?? rows.length,
        energySummary: j.energy_summary || {},
      });
    } catch {
      setRawState((prev) => ({ ...prev, mode: 'offline' }));
    }
  }, []);

  useEffect(() => {
    if (!USE_API) return;
    let stop = false;
    let timer;
    const loop = async () => {
      if (stop) return;
      await fetchHistory();
      if (!stop) timer = setTimeout(loop, POLL_MS);
    };
    loop();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [fetchHistory]);

  const updateThreshold = useCallback((id, field, val) => {
    const num = Number(val);
    if (Number.isNaN(num)) return;
    setThresholds((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, [field]: num } : c));
      saveThresholdConfig(next);
      return next;
    });
  }, []);

  const resetThresholds = useCallback(() => {
    setThresholds(DEFAULT_PARAM_CONFIG);
    saveThresholdConfig(DEFAULT_PARAM_CONFIG);
  }, []);

  const toggleAlertResolved = useCallback((id) => {
    setResolvedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const computed = useMemo(() => {
    const base = rawState.rows.length
      ? rawState.rows
      : rawState.mode === 'simulation'
      ? DEMO_SEED.map((x) => ({ ...x, time: fmtStamp(x.ts), dateStr: fmtDate(x.ts), clockStr: fmtClock(x.ts) }))
      : [];

    const latestRaw = base[base.length - 1] || null;
    const hasMeasuredSolar = Boolean(
      latestRaw && (latestRaw.pv_a_v != null || latestRaw.pv_b_v != null || latestRaw.batt_v != null || latestRaw.load_v != null)
    );
    const waterLive = Boolean(USE_API && rawState.rows.length > 0);

    const snapshots = (base.length ? base : DEMO_SEED).map((row, idx, arr) => {
      const stamp = row.time || fmtStamp(row.ts);
      const dateStr = row.dateStr || fmtDate(row.ts);
      const clockStr = row.clockStr || fmtClock(row.ts);
      if (hasMeasuredSolar) {
        return { ...row, time: stamp, dateStr, clockStr, solarProvenance: 'measured', waterProvenance: waterLive ? 'measured' : 'simulated' };
      }
      const sim = buildSimSolar(idx, arr.length, scenario, row.battery);
      return { ...row, ...sim, time: stamp, dateStr, clockStr, solarProvenance: 'simulated', waterProvenance: waterLive ? 'measured' : 'simulated' };
    });

    const latest = snapshots[snapshots.length - 1] || null;
    const operating = deriveOperatingState(latest);

    // Integrated energy Wh
    let pvWh = rawState.energySummary?.pv_integrated_wh;
    let loadWh = rawState.energySummary?.load_integrated_wh;
    let gridWh = rawState.energySummary?.grid_integrated_wh;
    if (pvWh == null) {
      let ap = 0, al = 0, ag = 0;
      for (let i = 1; i < snapshots.length; i++) {
        const dt = Math.min(120, Math.max(5, (snapshots[i].ts || i * 15) - (snapshots[i - 1].ts || (i - 1) * 15)));
        ap += (snapshots[i].pv_total_w || 0) * (dt / 3600);
        al += (snapshots[i].load_w || 0) * (dt / 3600);
        ag += (snapshots[i].grid_import_w || 0) * (dt / 3600);
      }
      pvWh = +(ap + 14.8).toFixed(2);
      loadWh = +(al + 11.2).toFixed(2);
      gridWh = +ag.toFixed(2);
    }

    // Build unified parameter cards
    const parameters = thresholds.map((cfg) => {
      const isSolar = cfg.category === 'solar';
      const val = isSolar ? latest?.[cfg.id] : (latestRaw ? latestRaw[cfg.id] : latest?.[cfg.id]);
      const provenance = isSolar ? (hasMeasuredSolar ? 'measured' : 'simulated') : waterLive ? 'measured' : 'simulated';
      const status = classifyValue(cfg, val, latest?.mismatch_pct ?? 0);
      const series = snapshots.map((s) => (isSolar ? s[cfg.id] : rawState.rows.length ? s[cfg.id] : s[cfg.id]));
      return {
        ...cfg,
        value: val ?? null,
        status,
        provenance,
        series,
        lastUpdated: latest?.time || 'No data',
      };
    });

    // Build structured historical records across parameters (latest 20 snapshots * parameters)
    const historyRecords = [];
    const recentSnaps = [...snapshots].reverse().slice(0, 20);
    let recCounter = 9000 + recentSnaps.length * thresholds.length;
    recentSnaps.forEach((snap, sIdx) => {
      thresholds.forEach((cfg) => {
        const isSolar = cfg.category === 'solar';
        const val = snap[cfg.id];
        const status = classifyValue(cfg, val, snap.mismatch_pct ?? 0);
        historyRecords.push({
          id: `REC-${recCounter--}`,
          rowKey: `${snap.id || sIdx}-${cfg.id}`,
          paramId: cfg.id,
          param: cfg.name,
          value: val == null ? 'No data' : val,
          unit: cfg.unit,
          date: snap.dateStr,
          timestamp: snap.clockStr,
          fullTime: snap.time,
          deviceId: cfg.deviceId,
          status,
          provenance: isSolar ? (hasMeasuredSolar ? 'MEASURED' : 'DEMO DATA') : waterLive ? 'MEASURED' : 'DEMO DATA',
        });
      });
    });

    // Build centralized alerts from live status + backend fault checks
    const alerts = [];
    parameters.forEach((p, idx) => {
      if (p.status === 'WARNING' || p.status === 'CRITICAL' || p.status === 'OFFLINE') {
        const id = `ALT-${1040 + idx}`;
        alerts.push({
          id,
          paramId: p.id,
          param: p.name,
          recorded: p.value == null ? 'OFFLINE' : `${p.value} ${p.unit}`,
          threshold: p.status === 'OFFLINE' ? 'Signal Present' : `${p.min}–${p.max} ${p.unit} (Warn ${p.warnHigh})`,
          severity: p.status === 'WARNING' ? 'WARNING' : 'CRITICAL',
          date: latest?.dateStr || fmtDate(Date.now() / 1000),
          time: latest?.clockStr || fmtClock(Date.now() / 1000),
          deviceId: p.deviceId,
          status: resolvedIds.has(id) ? 'RESOLVED' : 'ACTIVE',
        });
      }
    });

    // Connected devices inventory
    const buoyOnline = waterLive && rawState.mode === 'live';
    const devices = [
      {
        id: 'ESP32-BUOY-01',
        name: 'Jal-Prahari Buoy Core',
        type: 'ESP-WROOM-32 + Multi-Probe Array',
        status: rawState.mode === 'simulation' ? 'ONLINE' : buoyOnline ? 'ONLINE' : rawState.mode === 'stale' ? 'MAINTENANCE' : 'OFFLINE',
        lastSeen: rawState.lastSeen ? ago(rawState.lastSeen) : 'Demo stream',
        params: 'Water Temp, pH, EC, TDS, Turbidity, DHT22, LM35, Rain',
        health: buoyOnline || rawState.mode === 'simulation' ? '96%' : '45%',
      },
      {
        id: 'PV-SENSE-NODE-A',
        name: 'Solar Channel A Shunt',
        type: 'Low-Voltage PV Measurement',
        status: hasMeasuredSolar ? 'ONLINE' : 'MAINTENANCE',
        lastSeen: hasMeasuredSolar ? ago(rawState.lastSeen) : 'Simulated feed',
        params: 'PV Channel A Voltage, Current, Power',
        health: hasMeasuredSolar ? '99%' : 'SIM',
      },
      {
        id: 'PV-SENSE-NODE-B',
        name: 'Solar Channel B Shunt',
        type: 'Peer Comparison Channel',
        status: (latest?.mismatch_pct ?? 0) >= 15 ? 'MAINTENANCE' : hasMeasuredSolar ? 'ONLINE' : 'MAINTENANCE',
        lastSeen: hasMeasuredSolar ? ago(rawState.lastSeen) : 'Simulated feed',
        params: 'PV Channel B Voltage, Current, Peer Delta',
        health: (latest?.mismatch_pct ?? 0) >= 15 ? '72%' : hasMeasuredSolar ? '98%' : 'SIM',
      },
      {
        id: 'BMS-TELEMETRY-01',
        name: 'Battery & Controlled DC Load',
        type: '1S/12V Charge & BMS Supervisory Link',
        status: hasMeasuredSolar ? 'ONLINE' : 'MAINTENANCE',
        lastSeen: hasMeasuredSolar ? ago(rawState.lastSeen) : 'Simulated feed',
        params: 'Battery V, Signed I, SOC, DC Load Demand, Grid Status',
        health: hasMeasuredSolar ? '97%' : 'SIM',
      },
    ];

    return {
      snapshots,
      rawRows: rawState.rows,
      latest,
      latestRaw,
      mode: rawState.mode,
      lastSeen: rawState.lastSeen,
      totalCount: rawState.totalCount,
      hasMeasuredSolar,
      waterLive,
      energySummary: { pvWh, loadWh, gridWh: gridWh ?? 0 },
      operating,
      parameters,
      historyRecords,
      alerts,
      devices,
    };
  }, [rawState, scenario, thresholds, resolvedIds]);

  const exportFullBackendCsv = useCallback(() => {
    if (USE_API && rawState.rows.length > 0) {
      const url = `${API_BASE}/api/telemetry/export.csv?pit=${encodeURIComponent(PIT_ID)}`;
      const a = document.createElement('a');
      a.href = url;
      a.download = `PitPass-${PIT_ID}-full-telemetry.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    const headers = [
      'Pit ID', 'Timestamp', 'Water Source', 'Solar Source',
      'Water Temp C', 'TDS ppm', 'EC uS/cm', 'Turbidity rel', 'pH',
      'Air Temp C', 'Humidity %', 'LM35 C', 'Rain', 'Buoy Battery %',
      'PV-A W', 'PV-B W', 'Mismatch %', 'Batt V', 'Batt A', 'Load W', 'Grid W',
    ];
    const rows = computed.snapshots.map((s) => [
      PIT_ID, s.time, s.waterProvenance, s.solarProvenance,
      s.temp ?? '', s.tds ?? '', s.ec ?? '', s.turbidity ?? '', s.ph ?? '',
      s.air_temp ?? '', s.humidity ?? '', s.lm35 ?? '', s.rain ?? '', s.battery ?? '',
      s.pv_a_w ?? '', s.pv_b_w ?? '', s.mismatch_pct ?? '', s.batt_v ?? '', s.batt_i ?? '', s.load_w ?? '', s.grid_import_w ?? '',
    ]);
    downloadCsv(`PitPass-${PIT_ID}-telemetry.csv`, headers, rows);
  }, [rawState.rows.length, computed.snapshots]);

  return {
    ...computed,
    thresholds,
    updateThreshold,
    resetThresholds,
    toggleAlertResolved,
    refresh: fetchHistory,
    exportFullBackendCsv,
  };
}

export function downloadCsv(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadExcelXml(filename, headers, rows) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const xmlRows = [headers, ...rows]
    .map((r) => `<Row>${r.map((v) => `<Cell><Data ss:Type="String">${esc(v)}</Data></Cell>`).join('')}</Row>`)
    .join('');
  const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="PitPass_Report"><Table>${xmlRows}</Table></Worksheet></Workbook>`;
  const blob = new Blob([xml], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
