import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';
import { authenticate, issueToken } from './auth.js';
import { validateReading } from './validation.js';

export const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name || name.length > 100) return res.status(400).json({ error: 'Please enter your name (up to 100 characters).' });
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 150) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    const hash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query('INSERT INTO users(name,email,password) VALUES($1,$2,$3) RETURNING id,name,email', [name, email, hash]);
    res.status(201).json({ user: rows[0], token: issueToken(rows[0]) });
  } catch (err) { if (err.code === '23505') return res.status(409).json({ error: 'An account with this email already exists.' }); next(err); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const { rows } = await pool.query('SELECT id,name,email,password FROM users WHERE email=$1', [email]);
    if (!rows[0] || !(await bcrypt.compare(String(req.body.password || ''), rows[0].password))) return res.status(401).json({ error: 'Email or password is incorrect.' });
    const { password: _password, ...user } = rows[0];
    res.json({ user, token: issueToken(user) });
  } catch (err) { next(err); }
});
app.get('/api/auth/me', authenticate, async (req, res, next) => {
  try { const { rows } = await pool.query('SELECT id,name,email FROM users WHERE id=$1', [req.user.id]); if (!rows[0]) return res.status(401).json({ error: 'Account not found.' }); res.json({ user: rows[0] }); } catch (err) { next(err); }
});

app.get('/api/readings', authenticate, async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const [{ rows }, count] = await Promise.all([
      pool.query('SELECT id,reading_date AS date,time_slot AS "timeSlot",value FROM readings WHERE user_id=$1 ORDER BY reading_date DESC, CASE time_slot WHEN \'Morning (fasting)\' THEN 1 WHEN \'After breakfast\' THEN 2 WHEN \'After lunch\' THEN 3 ELSE 4 END LIMIT $2 OFFSET $3', [req.user.id, limit, (page - 1) * limit]),
      pool.query('SELECT COUNT(*)::int AS total FROM readings WHERE user_id=$1', [req.user.id])
    ]);
    res.json({ readings: rows, page, limit, total: count.rows[0].total });
  } catch (err) { next(err); }
});
app.post('/api/readings', authenticate, async (req, res, next) => {
  const error = validateReading(req.body); if (error) return res.status(400).json({ error });
  try {
    const { date, timeSlot, value } = req.body;
    const { rows } = await pool.query('INSERT INTO readings(user_id,reading_date,time_slot,value) VALUES($1,$2,$3,$4) RETURNING id,reading_date AS date,time_slot AS "timeSlot",value', [req.user.id, date, timeSlot, Number(value)]);
    res.status(201).json({ reading: rows[0] });
  } catch (err) { if (err.code === '23505') return res.status(409).json({ error: `You already have a ${req.body.timeSlot} reading for this date.` }); next(err); }
});
app.get('/api/readings/:id', authenticate, async (req, res, next) => {
  try { const { rows } = await pool.query('SELECT id,reading_date AS date,time_slot AS "timeSlot",value FROM readings WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]); if (!rows[0]) return res.status(404).json({ error: 'Reading not found.' }); res.json({ reading: rows[0] }); } catch (err) { next(err); }
});
app.put('/api/readings/:id', authenticate, async (req, res, next) => {
  const error = validateReading(req.body); if (error) return res.status(400).json({ error });
  try {
    const { date, timeSlot, value } = req.body;
    const { rows } = await pool.query('UPDATE readings SET reading_date=$1,time_slot=$2,value=$3,updated_at=NOW() WHERE id=$4 AND user_id=$5 RETURNING id,reading_date AS date,time_slot AS "timeSlot",value', [date, timeSlot, Number(value), req.params.id, req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Reading not found.' });
    res.json({ reading: rows[0] });
  } catch (err) { if (err.code === '23505') return res.status(409).json({ error: `You already have a ${req.body.timeSlot} reading for this date.` }); next(err); }
});
app.delete('/api/readings/:id', authenticate, async (req, res, next) => {
  try { const result = await pool.query('DELETE FROM readings WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]); if (!result.rowCount) return res.status(404).json({ error: 'Reading not found.' }); res.status(204).end(); } catch (err) { next(err); }
});

app.get('/api/reports', authenticate, async (req, res, next) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date || date > new Date().toISOString().slice(0, 10)) return res.status(400).json({ error: 'Please choose a valid date that is not in the future.' });
  const monthStart = `${date.slice(0, 7)}-01`;
  const prevEnd = new Date(`${monthStart}T00:00:00Z`); prevEnd.setUTCDate(0);
  const previousStart = new Date(Date.UTC(prevEnd.getUTCFullYear(), prevEnd.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const previousEnd = prevEnd.toISOString().slice(0, 10);
  try {
    const { rows } = await pool.query('SELECT id,reading_date AS date,time_slot AS "timeSlot",value FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3 ORDER BY reading_date, CASE time_slot WHEN \'Morning (fasting)\' THEN 1 WHEN \'After breakfast\' THEN 2 WHEN \'After lunch\' THEN 3 ELSE 4 END', [req.user.id, previousStart, date]);
    const summarize = (list) => ({ count: list.length, highest: list.length ? Math.max(...list.map((r) => Number(r.value))) : null, lowest: list.length ? Math.min(...list.map((r) => Number(r.value))) : null, average: list.length ? Math.round(list.reduce((sum, r) => sum + Number(r.value), 0) / list.length * 10) / 10 : null });
    const daily = rows.filter((r) => String(r.date).slice(0, 10) === date);
    const monthToDate = rows.filter((r) => String(r.date).slice(0, 10) >= monthStart);
    const previousMonth = rows.filter((r) => String(r.date).slice(0, 10) >= previousStart && String(r.date).slice(0, 10) <= previousEnd);
    const chartByDate = new Map();
    for (const reading of monthToDate) {
      const day = String(reading.date).slice(0, 10);
      const values = chartByDate.get(day) || [];
      values.push(Number(reading.value));
      chartByDate.set(day, values);
    }
    const chart = [...chartByDate].map(([day, values]) => ({ date: day, average: Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10 }));
    res.json({ date, daily: { ...summarize(daily), readings: daily }, monthToDate: summarize(monthToDate), previousMonth: { ...summarize(previousMonth), startDate: previousStart, endDate: previousEnd }, chart });
  } catch (err) { next(err); }
});

app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Something went wrong. Please try again.' }); });
