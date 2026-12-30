import React, { useMemo, useState } from 'react';
import { DownloadIcon } from '../components/Icons.jsx';
import { downloadCsv, PIT_ID } from '../services/telemetryService.js';

export function HistoricalDataPage({ data }) {
  const { historyRecords, parameters, totalCount, exportFullBackendCsv } = data;
  const [search, setSearch] = useState('');
  const [paramFilter, setParamFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let rows = historyRecords.filter((r) => {
      if (paramFilter !== 'ALL' && r.paramId !== paramFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (dateFilter && r.date !== dateFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          r.id.toLowerCase().includes(q) ||
          r.param.toLowerCase().includes(q) ||
          r.deviceId.toLowerCase().includes(q) ||
          r.status.toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (sortAsc) rows = [...rows].reverse();
    return rows;
  }, [historyRecords, paramFilter, statusFilter, dateFilter, search, sortAsc]);

  const perPage = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const exportFiltered = () => {
    const headers = ['Record ID', 'Parameter', 'Value', 'Unit', 'Date', 'Timestamp', 'Device ID', 'Status', 'Provenance'];
    const rows = filtered.map((r) => [r.id, r.param, r.value, r.unit, r.date, r.timestamp, r.deviceId, r.status, r.provenance]);
    downloadCsv(`PitPass-${PIT_ID}-filtered-history.csv`, headers, rows);
  };

  return (
    <div className="module-stack">
      <div className="module-header">
        <div>
          <div className="eyebrow">04 / HISTORICAL DATA MANAGEMENT</div>
          <h2>Structured Parameter Records ({filtered.length})</h2>
          <p className="muted">
            Distinct historical archive separated from live cards · Database total: <span className="mono">{totalCount || historyRecords.length}</span> snapshots for <span className="mono">{PIT_ID}</span>.
          </p>
        </div>
        <div className="header-badges">
          <button className="os-btn os-btn-ghost" onClick={exportFiltered}>
            <DownloadIcon /> Export Filtered CSV
          </button>
          <button className="os-btn" onClick={exportFullBackendCsv}>
            <DownloadIcon /> Export Full DB CSV
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <input
          type="text"
          className="os-input search-grow"
          placeholder="Search Record ID, parameter, device ID, or status..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="os-select"
          value={paramFilter}
          onChange={(e) => {
            setParamFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="ALL">All Parameters</option>
          {parameters.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <select
          className="os-select"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="ALL">All Statuses</option>
          {['NORMAL', 'WARNING', 'CRITICAL', 'OFFLINE'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          className="os-input"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setPage(1);
          }}
        />
        <button className="os-btn os-btn-ghost" onClick={() => setSortAsc((v) => !v)}>
          {sortAsc ? 'Oldest ↑' : 'Newest ↓'}
        </button>
      </div>

      <section className="panel-card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 0 }}>
          <table className="os-table mono">
            <thead>
              <tr>
                <th>Record ID</th>
                <th>Parameter</th>
                <th>Measured Value</th>
                <th>Date</th>
                <th>Timestamp</th>
                <th>Device ID</th>
                <th>Status</th>
                <th>Provenance</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length ? (
                pageRows.map((r) => (
                  <tr key={r.rowKey}>
                    <td>{r.id}</td>
                    <td style={{ fontFamily: 'Inter, sans-serif', fontWeight: 500 }}>{r.param}</td>
                    <td>{r.value} {r.value !== 'No data' ? r.unit : ''}</td>
                    <td>{r.date}</td>
                    <td>{r.timestamp}</td>
                    <td className="muted">{r.deviceId}</td>
                    <td><span className={`status-badge st-${r.status.toLowerCase()}`}>{r.status}</span></td>
                    <td><span className="muted">{r.provenance}</span></td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: 28 }}>
                    No records match your current search or filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="filter-bar">
        <span className="muted mono">Page {safePage} of {totalPages} · Showing {pageRows.length} records</span>
        <div className="header-badges">
          <button
            className="os-btn os-btn-ghost"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ← Prev
          </button>
          <button
            className="os-btn os-btn-ghost"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
