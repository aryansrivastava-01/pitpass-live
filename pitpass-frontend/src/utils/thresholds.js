export const DEFAULT_PARAM_CONFIG = [
  {
    id: 'temp',
    name: 'Water Temperature',
    unit: '°C',
    deviceId: 'ESP32-BUOY-01',
    sensor: 'DS18B20 Waterproof Probe',
    category: 'water',
    min: 10,
    warnLow: 14,
    warnHigh: 30,
    max: 35,
    observation: 'Submerged DS18B20 probe measuring surface reservoir thermal stability.',
  },
  {
    id: 'ph',
    name: 'Water pH Level',
    unit: 'pH',
    deviceId: 'ESP32-BUOY-01',
    sensor: 'Analog pH Electrode',
    category: 'water',
    min: 6.0,
    warnLow: 6.5,
    warnHigh: 8.3,
    max: 9.0,
    observation: 'Acidity/alkalinity screening indicator; periodic buffer calibration required before site grading.',
  },
  {
    id: 'ec',
    name: 'Electrical Conductivity',
    unit: 'µS/cm',
    deviceId: 'ESP32-BUOY-01',
    sensor: 'EC Probe',
    category: 'water',
    min: 50,
    warnLow: 100,
    warnHigh: 850,
    max: 1500,
    observation: 'Ionic conductivity screening value; does not isolate individual dissolved ions.',
  },
  {
    id: 'tds',
    name: 'TDS Estimate',
    unit: 'ppm',
    deviceId: 'ESP32-BUOY-01',
    sensor: 'EC-Derived Estimate',
    category: 'water',
    min: 30,
    warnLow: 60,
    warnHigh: 550,
    max: 1000,
    observation: 'Calculated from conductivity; laboratory TDS validation required prior to reuse approval.',
  },
  {
    id: 'turbidity',
    name: 'Turbidity Index',
    unit: 'NTU*',
    deviceId: 'ESP32-BUOY-01',
    sensor: 'Optical Relative Probe',
    category: 'water',
    min: 0,
    warnLow: 0,
    warnHigh: 95,
    max: 150,
    observation: 'Relative suspended particulate cloudiness (*uncalibrated NTU index).',
  },
  {
    id: 'air_temp',
    name: 'Ambient Air Temp',
    unit: '°C',
    deviceId: 'ESP32-BUOY-01',
    sensor: 'DHT22 Ambient',
    category: 'ambient',
    min: 5,
    warnLow: 10,
    warnHigh: 42,
    max: 50,
    observation: 'Above-deck ambient air temperature affecting PV module cell efficiency.',
  },
  {
    id: 'humidity',
    name: 'Relative Humidity',
    unit: '%',
    deviceId: 'ESP32-BUOY-01',
    sensor: 'DHT22 Ambient',
    category: 'ambient',
    min: 15,
    warnLow: 20,
    warnHigh: 88,
    max: 98,
    observation: 'Enclosure-vicinity atmospheric moisture around buoy solar deck.',
  },
  {
    id: 'lm35',
    name: 'Enclosure Temp (LM35)',
    unit: '°C',
    deviceId: 'ESP32-BUOY-01',
    sensor: 'LM35 Analog',
    category: 'ambient',
    min: 5,
    warnLow: 10,
    warnHigh: 48,
    max: 60,
    observation: 'Internal enclosure thermal check; analog ADC reading may read null when unplugged.',
  },
  {
    id: 'pv_a_w',
    name: 'PV Channel A Power',
    unit: 'W',
    deviceId: 'PV-SENSE-NODE-A',
    sensor: 'Channel A Voltage/Current',
    category: 'solar',
    min: 0.5,
    warnLow: 5,
    warnHigh: 38,
    max: 45,
    observation: 'Primary instrumented PV channel used as peer baseline for string health comparison.',
  },
  {
    id: 'pv_b_w',
    name: 'PV Channel B Power',
    unit: 'W',
    deviceId: 'PV-SENSE-NODE-B',
    sensor: 'Channel B Voltage/Current',
    category: 'solar',
    min: 0.5,
    warnLow: 5,
    warnHigh: 38,
    max: 45,
    observation: 'Secondary PV channel compared against Channel A to flag shading, soiling, or wiring loss.',
  },
  {
    id: 'batt_v',
    name: 'Battery Pack Voltage',
    unit: 'V',
    deviceId: 'BMS-TELEMETRY-01',
    sensor: 'Pack / BMS Telemetry',
    category: 'solar',
    min: 11.2,
    warnLow: 11.8,
    warnHigh: 13.9,
    max: 14.4,
    observation: 'Storage pack terminal voltage; positive current indicates charging, negative indicates discharge.',
  },
  {
    id: 'load_w',
    name: 'DC Load Demand',
    unit: 'W',
    deviceId: 'BMS-TELEMETRY-01',
    sensor: 'Controlled DC Load',
    category: 'solar',
    min: 0,
    warnLow: 0,
    warnHigh: 35,
    max: 45,
    observation: 'Connected bench/site DC demand evaluated against local PV + battery availability.',
  },
];

const STORAGE_KEY = 'pitpass_thresholds_v2';

export function loadThresholdConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PARAM_CONFIG;
    const saved = JSON.parse(raw);
    return DEFAULT_PARAM_CONFIG.map((cfg) => (saved[cfg.id] ? { ...cfg, ...saved[cfg.id] } : cfg));
  } catch {
    return DEFAULT_PARAM_CONFIG;
  }
}

export function saveThresholdConfig(configs) {
  try {
    const map = {};
    configs.forEach((c) => {
      map[c.id] = { min: c.min, warnLow: c.warnLow, warnHigh: c.warnHigh, max: c.max };
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function classifyValue(cfg, value, peerMismatchPct = 0) {
  if (value == null || Number.isNaN(Number(value))) return 'OFFLINE';
  const v = Number(value);
  if (v < cfg.min || v > cfg.max) return 'CRITICAL';
  if (cfg.id === 'pv_b_w' && peerMismatchPct >= 25) return 'CRITICAL';
  if (cfg.id === 'pv_b_w' && peerMismatchPct >= 15) return 'WARNING';
  if (v < cfg.warnLow || v > cfg.warnHigh) return 'WARNING';
  return 'NORMAL';
}
