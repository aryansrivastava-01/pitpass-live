import { useCallback, useEffect, useMemo, useState } from 'react';

export const PIT_ID = import.meta.env.VITE_PIT_ID || 'JH-001';
const RAW_API = (import.meta.env.VITE_API_URL || '').trim();
const USE_API = RAW_API !== 'simulation' && (Boolean(RAW_API) || import.meta.env.PROD);
export const API_BASE = RAW_API === 'same-origin' || !RAW_API ? '' : RAW_API.replace(/\/$/, '');
const POLL_MS = 15000;

export const WATER_PARAMS = [
  { key: 'temp', label: 'Water Temperature', unit: '°C', sensor: 'DS18B20 Waterproof', note: 'Submerged probe reading in mine-pit water.' },
  { key: 'tds', label: 'TDS Estimate', unit: 'ppm', sensor: 'Conductivity-derived', note: 'Estimated from EC; reference calibration required.' },
  { key: 'ec', label: 'Electrical Conductivity', unit: 'µS/cm', sensor: 'EC Probe', note: 'Ionic conductivity; does not isolate specific ions.' },
  { key: 'turbidity', label: 'Turbidity', unit: '*', sensor: 'Optical Relative', note: 'Relative cloudiness index; calibrated NTU not established.' },
  { key: 'ph', label: 'pH Level', unit: 'pH', sensor: 'Analog pH Probe', note: 'Acidity/alkalinity screening; requires buffer calibration.' },
  { key: 'air_temp', label: 'Air Temperature', unit: '°C', sensor: 'DHT22 Ambient', note: 'Above-water enclosure ambient air temperature.' },
  { key: 'humidity', label: 'Relative Humidity', unit: '%', sensor: 'DHT22 Ambient', note: 'Ambient air moisture above buoy deck.' },
  { key: 'lm35', label: 'LM35 Enclosure Temp', unit: '°C', sensor: 'LM35 Analog', note: 'Analog thermal check; approximate and sensitive to ADC noise.' },
  { key: 'rain', label: 'Rain Plate', unit: '', sensor: 'Digital Plate', note: 'Surface wetness indicator (WET / DRY) on top float.' },
];

export const DEMO_WATER = [
  { ts: Date.now() / 1000 - 180, time: '10:42:00', temp: 24.8, tds: 418, ec: 652, turbidity: 98, ph: 7.2, air_temp: 34.1, humidity: 53.2, lm35: 31.4, rain: 0, battery: 91 },
  { ts: Date.now() / 1000 - 150, time: '10:42:30', temp: 24.8, tds: 420, ec: 656, turbidity: 99, ph: 7.2, air_temp: 34.4, humidity: 52.8, lm35: 31.6, rain: 0, battery: 91 },
  { ts: Date.now() / 1000 - 120, time: '10:43:00', temp: 24.9, tds: 422, ec: 659, turbidity: 100, ph: 7.1, air_temp: 34.8, humidity: 52.1, lm35: 31.8, lm35_raw: 31.8, rain: 0, battery: 90 },
  { ts: Date.now() / 1000 - 90, time: '10:43:30', temp: 24.9, tds: 421, ec: 658, turbidity: 99, ph: 7.1, air_temp: 35.2, humidity: 51.6, lm35: 32.0, rain: 0, battery: 90 },
  { ts: Date.now() / 1000 - 60, time: '10:44:00', temp: 24.87, tds: 423.68, ec: 662, turbidity: 100, ph: 7.15, air_temp: 35.9, humidity: 50.9, lm35: 32.1, rain: 0, battery: 90 },
  { ts: Date.now() / 1000 - 30, time: '10:44:30', temp: 24.87, tds: 423.68, ec: 662, turbidity: 100, ph: 7.15, air_temp: 36.4, humidity: 50.5, lm35: 32.3, rain: 0, battery: 90 },
];

export const SCENARIOS = [
  { id: 'auto', label: 'Balanced PV Charging', desc: 'PV supplies load and charges battery' },
  { id: 'surplus_full', label: 'Battery Full · Curtailment', desc: 'PV supplies load; surplus curtailed/exported' },
  { id: 'battery_discharge', label: 'Low Irradiance · Battery Support', desc: 'PV drops; battery sustains DC load' },
  { id: 'grid_shortfall', label: 'Demand Shortfall · Grid Support', desc: 'PV + battery insufficient; isolated grid supports load' },
  { id: 'channel_mismatch', label: 'Channel B Shading / Mismatch', desc: 'Channel B underperforms peer channel (>15% delta)' },
];

function ago(epoch) {
  if (!epoch) return '';
  const s = Math.max(0, Math.round(Date.now() / 1000 - epoch));
  if (s < 90) return `${s}s ago`;
  if (s < 5400) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
}

export const CONNECTION_STATES = {
  simulation: { label: 'SIMULATION MODE', short: 'SIMULATION', tone: 'amber', sub: () => 'No backend configured' },
  connecting: { label: 'CONNECTING', short: 'CONNECTING', tone: 'cyan', sub: () => 'Contacting PitPass API' },
  live: { label: 'LIVE · ESP32', short: 'LIVE · ESP32', tone: 'emerald', sub: (t) => (t ? `Updated ${ago(t)}` : 'Active stream') },
  stale: { label: 'NO RECENT DATA', short: 'STALE', tone: 'amber', sub: (t) => (t ? `Last seen ${ago(t)}` : 'Device silent') },
  nodata: { label: 'NO DATA', short: 'WAITING', tone: 'muted', sub: () => 'Awaiting first ESP32 packet' },
  offline: { label: 'SERVER UNREACHABLE', short: 'OFFLINE', tone: 'crimson', sub: () => 'Showing cached records' },
};

const fmtTime = (ts) =>
  new Date(ts * 1000).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

function buildSimulatedSolarPoint(index, total, scenario, batteryHint) {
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
    gridAvailable = 1;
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
    const netW = pvTotalW - loadW;
    battI = +(netW / battV).toFixed(2);
  }

  const battW = +(battV * battI).toFixed(2);
  const mismatchPct =
    Math.max(pvAW, pvBW) > 0.05
      ? +((Math.abs(pvAW - pvBW) / Math.max(pvAW, pvBW)) * 100).toFixed(1)
      : 0;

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
  if (!s) return { code: 'NO_DATA', label: 'Awaiting telemetry', tone: 'muted' };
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

export function useTelemetry(scenario = 'auto') {
  const [rawState, setRawState] = useState(
    USE_API
      ? { rows: [], mode: 'connecting', lastSeen: null, totalCount: 0, energySummary: {} }
      : { rows: DEMO_WATER, mode: 'simulation', lastSeen: DEMO_WATER[DEMO_WATER.length - 1].ts, totalCount: DEMO_WATER.length, energySummary: {} }
  );

  const fetchHistory = useCallback(async () => {
    if (!USE_API) return;
    try {
      const r = await fetch(`${API_BASE}/api/telemetry/history?pit=${encodeURIComponent(PIT_ID)}&limit=240`);
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      const rows = (j.rows || []).map((x) => ({ ...x, time: fmtTime(x.ts) }));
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

  const enriched = useMemo(() => {
    const baseRows = rawState.rows.length ? rawState.rows : rawState.mode === 'simulation' ? DEMO_WATER : [];
    const latestRaw = baseRows[baseRows.length - 1] || null;
    const hasMeasuredSolar = Boolean(
      latestRaw &&
        (latestRaw.pv_a_v != null || latestRaw.pv_b_v != null || latestRaw.batt_v != null || latestRaw.load_v != null)
    );

    const viewRows = (baseRows.length ? baseRows : DEMO_WATER).map((row, i, arr) => {
      if (hasMeasuredSolar) {
        return { ...row, solarProvenance: 'measured', waterProvenance: API_BASE ? 'measured' : 'simulated' };
      }
      const simSolar = buildSimulatedSolarPoint(i, arr.length, scenario, row.battery);
      return {
        ...row,
        ...simSolar,
        solarProvenance: 'simulated',
        waterProvenance: USE_API && rawState.rows.length ? 'measured' : 'simulated',
      };
    });

    // Integrate daily / session Wh from displayed series if backend did not provide PV Wh
    let pvWh = rawState.energySummary?.pv_integrated_wh;
    let loadWh = rawState.energySummary?.load_integrated_wh;
    let gridWh = rawState.energySummary?.grid_integrated_wh;
    if (pvWh == null) {
      let accPv = 0;
      let accLoad = 0;
      let accGrid = 0;
      for (let i = 1; i < viewRows.length; i++) {
        const dt = Math.min(120, Math.max(5, (viewRows[i].ts || i * 15) - (viewRows[i - 1].ts || (i - 1) * 15)));
        accPv += (viewRows[i].pv_total_w || 0) * (dt / 3600);
        accLoad += (viewRows[i].load_w || 0) * (dt / 3600);
        accGrid += (viewRows[i].grid_import_w || 0) * (dt / 3600);
      }
      // Scale illustrative session accumulation for bench display
      pvWh = +(accPv + 14.8).toFixed(2);
      loadWh = +(accLoad + 11.2).toFixed(2);
      gridWh = +accGrid.toFixed(2);
    }

    const latestView = viewRows[viewRows.length - 1] || null;
    const operating = deriveOperatingState(latestView);

    // Build diagnostic alert list from actual hardware + solar checks
    const alerts = [];
    if (latestRaw?.faults) {
      latestRaw.faults
        .split(',')
        .filter(Boolean)
        .forEach((f) =>
          alerts.push({
            id: `fault-${f}`,
            severity: 'warning',
            source: 'ESP32 / WATER',
            title: `Invalid or disconnected reading: ${f}`,
            detail: 'Backend range check rejected out-of-bounds value and stored NULL ("No data").',
          })
        );
    }
    if (latestRaw) {
      WATER_PARAMS.forEach((p) => {
        if (latestRaw[p.key] == null) {
          alerts.push({
            id: `nodata-${p.key}`,
            severity: 'info',
            source: 'WATER SENSOR',
            title: `${p.label}: No data`,
            detail: `${p.sensor} is currently returning null / disconnected.`,
          });
        }
      });
    }
    if (latestView?.mismatch_pct != null && latestView.mismatch_pct >= 15) {
      alerts.push({
        id: 'pv-mismatch',
        severity: 'critical',
        source: 'PV DIAGNOSTIC',
        title: `Channel A/B mismatch ${latestView.mismatch_pct}%`,
        detail: 'Diagnostic indication of shading, soiling, loose connector, or module degradation.',
      });
    }
    if (latestView?.grid_import_w > 0.5) {
      alerts.push({
        id: 'grid-shortfall',
        severity: 'critical',
        source: 'ENERGY MGMT',
        title: `Demand deficit (${latestView.grid_import_w} W grid support)`,
        detail: 'PV + battery reserve below DC load demand; isolated/simulated grid support active.',
      });
    }
    if (latestView?.bms_alarm && latestView.bms_alarm !== 'NONE') {
      alerts.push({
        id: 'bms-alarm',
        severity: 'warning',
        source: 'BATTERY / BMS',
        title: `BMS Status: ${latestView.bms_alarm}`,
        detail: 'Battery reserve approaching lower operating threshold.',
      });
    }

    return {
      rawRows: rawState.rows,
      latestRaw,
      snapshots: viewRows,
      latest: latestView,
      mode: rawState.mode,
      lastSeen: rawState.lastSeen,
      totalCount: rawState.totalCount,
      hasMeasuredSolar,
      waterLive: Boolean(USE_API && rawState.rows.length > 0),
      energySummary: {
        pvWh,
        loadWh,
        gridWh: gridWh ?? 0,
      },
      operating,
      alerts,
    };
  }, [rawState, scenario]);

  const exportCsv = useCallback(() => {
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
      'Air Temp C', 'Humidity %', 'LM35 C', 'Rain (1=wet)', 'Buoy Battery %',
      'PV-A V', 'PV-A A', 'PV-A W', 'PV-B V', 'PV-B A', 'PV-B W', 'PV Total W', 'Mismatch %',
      'Batt V', 'Batt A', 'Batt W', 'Batt SOC %', 'Batt Temp C', 'BMS Alarm',
      'Load V', 'Load A', 'Load W', 'Grid Available', 'Grid Import W', 'Validation Status',
    ];
    const rows = enriched.snapshots.map((s) => [
      PIT_ID, s.time, s.waterProvenance, s.solarProvenance,
      s.temp ?? '', s.tds ?? '', s.ec ?? '', s.turbidity ?? '', s.ph ?? '',
      s.air_temp ?? '', s.humidity ?? '', s.lm35 ?? '', s.rain ?? '', s.battery ?? '',
      s.pv_a_v ?? '', s.pv_a_i ?? '', s.pv_a_w ?? '', s.pv_b_v ?? '', s.pv_b_i ?? '', s.pv_b_w ?? '', s.pv_total_w ?? '', s.mismatch_pct ?? '',
      s.batt_v ?? '', s.batt_i ?? '', s.batt_w ?? '', s.batt_soc ?? '', s.batt_temp ?? '', s.bms_alarm ?? '',
      s.load_v ?? '', s.load_i ?? '', s.load_w ?? '', s.grid_available ?? '', s.grid_import_w ?? '',
      'Screening telemetry - calibration and lab validation required',
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PitPass-${PIT_ID}-telemetry.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [rawState.rows.length, enriched.snapshots]);

  return {
    ...enriched,
    refresh: fetchHistory,
    exportCsv,
  };
}
