import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || 'http://localhost:4000').replace(/\/$/, '');
const API = `${API_ORIGIN}/api`;
const SLOTS = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'];
const today = () => new Date().toLocaleDateString('en-CA');
const pretty = (date) => new Date(`${String(date).slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

function App() {
  const [token, setToken] = useState(localStorage.getItem('sweety-token'));
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('overview');
  const [authMode, setAuthMode] = useState('login');
  const [auth, setAuth] = useState({ name: '', email: '', password: '' });
  const [date, setDate] = useState(today());
  const [report, setReport] = useState(null);
  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, limit: 20 });
  const [form, setForm] = useState({ date: today(), timeSlot: SLOTS[0], value: '' });
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function api(path, options = {}) {
    const response = await fetch(`${API}${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } });
    const data = response.status === 204 ? null : await response.json();
    if (!response.ok) throw new Error(data?.error || 'Request failed.');
    return data;
  }

  async function refresh(currentPage = pagination.page) {
    const [reports, list] = await Promise.all([api(`/reports?date=${date}`), api(`/readings?page=${currentPage}&limit=20`)]);
    setReport(reports); setReadings(list.readings); setPagination({ page: list.page, total: list.total, limit: list.limit });
  }

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([api('/auth/me'), api(`/reports?date=${date}`), api('/readings?page=1&limit=20')]).then(([me, reports, list]) => {
      if (!active) return;
      setUser(me.user); setReport(reports); setReadings(list.readings); setPagination({ page: list.page, total: list.total, limit: list.limit });
    }).catch(() => { localStorage.removeItem('sweety-token'); setToken(null); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [token, date]);

  async function submitAuth(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const data = await api(`/auth/${authMode === 'register' ? 'register' : 'login'}`, { method: 'POST', body: JSON.stringify(auth) });
      localStorage.setItem('sweety-token', data.token); setToken(data.token); setUser(data.user); setAuth({ name: '', email: '', password: '' });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function saveReading(e) {
    e.preventDefault(); setError(''); setNotice('');
    const value = Number(form.value);
    if (!form.value) return setError('Please enter a glucose value.');
    if (!Number.isInteger(value) || value < 40 || value > 600) return setError('Value must be between 40 and 600 mg/dl.');
    if (form.date > today()) return setError('Date cannot be in the future.');
    setBusy(true);
    try {
      await api(editing ? `/readings/${editing}` : '/readings', { method: editing ? 'PUT' : 'POST', body: JSON.stringify({ ...form, value }) });
      setForm({ date: today(), timeSlot: SLOTS[0], value: '' }); setEditing(null); setNotice(editing ? 'Reading updated.' : 'Reading saved.'); await refresh(1);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  function editReading(reading) {
    setEditing(reading.id); setForm({ date: String(reading.date).slice(0, 10), timeSlot: reading.timeSlot, value: reading.value }); setPage('readings'); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function deleteReading(id) {
    if (!window.confirm('Delete this glucose reading?')) return;
    try { await api(`/readings/${id}`, { method: 'DELETE' }); setNotice('Reading deleted.'); await refresh(readings.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page); }
    catch (err) { setError(err.message); }
  }
  function logout() { localStorage.removeItem('sweety-token'); setToken(null); setUser(null); setReport(null); setReadings([]); }

  const chartData = useMemo(() => report?.chart || [], [report]);
  if (!token || !user) return <main className="auth-screen"><div className="auth-card"><div className="brand-mark">s</div><p className="eyebrow">A LITTLE MORE IN CONTROL</p><h1>Care that keeps<br/><em>you in the know.</em></h1><p className="muted">Track your blood glucose, one reading at a time.</p>
    <form onSubmit={submitAuth} className="auth-form">{authMode === 'register' && <label>Your name<input required maxLength="100" value={auth.name} onChange={(e) => setAuth({ ...auth, name: e.target.value })} placeholder="e.g. Thanushree"/></label>}<label>Email address<input required type="email" value={auth.email} onChange={(e) => setAuth({ ...auth, email: e.target.value })} placeholder="you@example.com"/></label><label>Password<input required minLength="8" type="password" value={auth.password} onChange={(e) => setAuth({ ...auth, password: e.target.value })} placeholder="At least 8 characters"/></label>{error && <p className="error">{error}</p>}<button className="primary wide" disabled={busy}>{busy ? 'Please wait…' : authMode === 'register' ? 'Create your account' : 'Log in'}</button></form>
    <p className="auth-toggle">{authMode === 'register' ? 'Already have an account?' : 'New to Sweety?'} <button onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setError(''); }}>{authMode === 'register' ? 'Log in' : 'Create account'}</button></p><p className="demo-hint">Demo: demo@sweety.app · SweetyDemo123!</p></div><div className="auth-art"><div className="sun"></div><div className="art-copy"><span>YOUR HEALTH,</span><strong>in your hands.</strong><p>A calm, clear picture of your day.</p></div><div className="art-orbit orbit-one"></div><div className="art-orbit orbit-two"></div><div className="art-dot"></div><span className="art-number">01 — 04</span></div></main>;

  return <div className="app-shell"><aside className="sidebar"><a className="logo" href="#home" onClick={() => setPage('overview')}><span className="logo-icon">s</span><span>Sweety<small>GLUCOSE CARE</small></span></a><div className="side-label">WORKSPACE</div><button className={`nav-item ${page === 'overview' ? 'selected' : ''}`} onClick={() => setPage('overview')}><span>◫</span>Overview</button><button className={`nav-item ${page === 'readings' ? 'selected' : ''}`} onClick={() => setPage('readings')}><span>⌁</span>My readings</button><div className="sidebar-bottom"><div className="care-card"><span className="care-spark">✳</span><strong>Small steps add up.</strong><p>Every reading helps you understand your patterns.</p></div><button className="profile" onClick={logout}><span className="avatar">{user.name?.[0]?.toUpperCase()}</span><span className="profile-name">{user.name}<small>Log out</small></span><span className="logout-icon">↗</span></button></div></aside>
    <main className="main-content"><header className="topbar"><div><span className="crumb">MY HEALTH</span><span className="crumb-sep">/</span><span className="crumb current">{page === 'overview' ? 'Overview' : 'My readings'}</span></div><div className="top-date"><span className="live-dot"></span> Tracking today <span className="date-divider">·</span>{pretty(today())}</div></header>
      <section className="welcome-row"><div><p className="eyebrow">{page === 'overview' ? 'YOUR DAILY SNAPSHOT' : 'YOUR HEALTH JOURNAL'}</p><h1>{page === 'overview' ? <>A good day to<br/><em>check in, {user.name.split(' ')[0]}.</em></> : <>Every reading,<br/><em>a little more insight.</em></>}</h1><p className="welcome-copy">{page === 'overview' ? 'Your health journey, thoughtfully tracked.' : 'Your glucose history, all in one place.'}</p></div><div className="date-select"><label htmlFor="report-date">REPORT DATE</label><div><span>▦</span><input id="report-date" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)}/></div></div></section>
      {error && <div className="alert error-alert">{error}<button onClick={() => setError('')}>×</button></div>}{notice && <div className="alert success-alert">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {page === 'overview' ? <>
        <div className="section-heading"><div><h2>Your overview</h2><p>Here’s how things are looking for {pretty(date)}.</p></div><button className="text-button" onClick={() => setPage('readings')}>All readings <span>↗</span></button></div>
        <div className="stats-grid"><Stat title="TODAY'S READINGS" value={report?.daily?.count ?? '—'} unit="readings" icon="◷" tone="rose"/><Stat title="DAILY AVERAGE" value={report?.daily?.average ?? '—'} unit="mg/dl" icon="⌁" tone="sage"/><Stat title="HIGHEST TODAY" value={report?.daily?.highest ?? '—'} unit="mg/dl" icon="↗" tone="peach"/><Stat title="LOWEST TODAY" value={report?.daily?.lowest ?? '—'} unit="mg/dl" icon="↘" tone="blue"/></div>
        <div className="content-grid"><section className="panel readings-panel"><div className="panel-heading"><div><h3>Today's readings</h3><p>Your check-ins for {pretty(date)}</p></div><button className="add-mini" onClick={() => {setPage('readings'); setEditing(null); setForm({ ...form, date });}}>＋ Add reading</button></div>{report?.daily?.readings?.length ? <div className="reading-list">{report.daily.readings.map((r) => <ReadingRow key={r.id} reading={r} onEdit={editReading} onDelete={deleteReading}/>)}</div> : <Empty icon="◷" title="No readings just yet" copy="Add your first reading to start seeing your daily picture." action={() => setPage('readings')}/>}</section>
          <section className="panel chart-panel"><div className="panel-heading"><div><h3>Your monthly rhythm</h3><p>Daily average · month to date</p></div><span className="chart-tag">MG/DL</span></div>{chartData.length ? <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 15, right: 12, left: -20, bottom: 2 }}><CartesianGrid stroke="#eeece5" vertical={false} strokeDasharray="3 4"/><XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#99968e', fontSize: 9 }} tickFormatter={(value) => new Date(`${value}T00:00:00`).getDate()}/><YAxis axisLine={false} tickLine={false} tick={{ fill: '#99968e', fontSize: 10 }}/><Tooltip labelFormatter={(value) => pretty(value)} formatter={(value) => [`${value} mg/dl`, 'Daily average']}/><Line type="monotone" dataKey="average" stroke="#d68172" strokeWidth={2.5} dot={{ fill: '#fff', stroke: '#d68172', strokeWidth: 2, r: 4 }}/></LineChart></ResponsiveContainer></div> : <Empty icon="⌁" title="Your chart starts here" copy="Add a reading and your monthly rhythm will appear."/>}</section></div>
        <div className="section-heading report-heading"><div><h2>Looking a little wider</h2><p>Patterns are easier to see over time.</p></div></div><div className="reports-grid"><ReportCard title="Month to date" dates={`${pretty(`${date.slice(0, 7)}-01`)} — ${pretty(date)}`} data={report?.monthToDate}/><ReportCard title="Previous month" dates={report?.previousMonth ? `${pretty(report.previousMonth.startDate)} — ${pretty(report.previousMonth.endDate)}` : ''} data={report?.previousMonth}/></div>
      </> : <>
        <div className="content-grid journal-grid"><section className="panel form-panel"><div className="panel-heading"><div><h3>{editing ? 'Edit reading' : 'Add a reading'}</h3><p>Record a check-in for your journal.</p></div><span className="form-icon">＋</span></div><form onSubmit={saveReading} className="reading-form"><label>Date<input type="date" max={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}/></label><label>Time slot<select value={form.timeSlot} onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}>{SLOTS.map((slot) => <option key={slot}>{slot}</option>)}</select></label><label>Glucose value <span className="unit-inline">MG/DL</span><div className="value-input"><input type="number" min="40" max="600" step="1" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="e.g. 105"/><span>mg/dl</span></div><small>Enter a whole number between 40 and 600.</small></label><div className="form-actions"><button className="primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Save reading'}</button>{editing && <button type="button" className="cancel-button" onClick={() => {setEditing(null); setForm({ date: today(), timeSlot: SLOTS[0], value: '' });}}>Cancel</button>}</div></form></section>
          <section className="panel history-panel"><div className="panel-heading"><div><h3>Your readings</h3><p>{pagination.total} total check-ins</p></div><span className="count-pill">{pagination.total}</span></div>{readings.length ? <><div className="history-table"><div className="table-head"><span>DATE & SLOT</span><span>GLUCOSE</span><span>ACTIONS</span></div>{readings.map((r) => <ReadingRow key={r.id} reading={r} onEdit={editReading} onDelete={deleteReading}/>)}</div><div className="pagination"><span>Showing {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.total)}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}</span><div><button disabled={pagination.page <= 1} onClick={async () => {const p = pagination.page - 1; const data = await api(`/readings?page=${p}&limit=20`); setReadings(data.readings); setPagination({ page: data.page, limit: data.limit, total: data.total });}}>←</button><button disabled={pagination.page * pagination.limit >= pagination.total} onClick={async () => {const p = pagination.page + 1; const data = await api(`/readings?page=${p}&limit=20`); setReadings(data.readings); setPagination({ page: data.page, limit: data.limit, total: data.total });}}>→</button></div></div></> : <Empty icon="⌁" title="Your journal is waiting" copy="Save your first reading and it will show up here."/>}</section></div>
      </>}
      <footer className="footer"><span>Made with care, for your health.</span><span>SWEETY <b>·</b> GLUCOSE CARE</span></footer>
    </main>
  </div>;
}

function Stat({ title, value, unit, icon, tone }) { return <div className="stat-card"><div className="stat-top"><span>{title}</span><span className={`stat-icon ${tone}`}>{icon}</span></div><div className="stat-value">{value}<small>{unit}</small></div><span className="stat-note">{value === 0 ? 'A fresh start today' : 'Based on your readings'}</span></div>; }
function ReadingRow({ reading, onEdit, onDelete }) { return <div className="reading-row"><span className="slot-dot"></span><div className="reading-info"><strong>{reading.timeSlot}</strong><small>{pretty(reading.date)}</small></div><span className="reading-value">{reading.value}<small> mg/dl</small></span><div className="row-actions"><button aria-label="Edit reading" onClick={() => onEdit(reading)}>✎</button><button aria-label="Delete reading" onClick={() => onDelete(reading.id)}>⌫</button></div></div>; }
function Empty({ icon, title, copy, action }) { return <div className="empty-state"><span>{icon}</span><strong>{title}</strong><p>{copy}</p>{action && <button className="text-button" onClick={action}>Add a reading <span>→</span></button>}</div>; }
function ReportCard({ title, dates, data }) { return <section className="panel report-card"><div className="report-title"><div><h3>{title}</h3><p>{dates}</p></div><span className="report-arrow">↗</span></div>{data?.count ? <><div className="report-average">{data.average}<small> mg/dl average</small></div><div className="report-metrics"><div><small>HIGHEST</small><strong>{data.highest}<i> mg/dl</i></strong></div><div><small>LOWEST</small><strong>{data.lowest}<i> mg/dl</i></strong></div><div><small>READINGS</small><strong>{data.count}</strong></div></div></> : <p className="report-empty">No readings in this period yet.</p>}</section>; }

export default App;
