import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';

try {
  const password = await bcrypt.hash('SweetyDemo123!', 12);
  const { rows } = await pool.query('INSERT INTO users(name,email,password) VALUES($1,$2,$3) ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name RETURNING id', ['Demo Patient', 'demo@sweety.app', password]);
  const userId = rows[0].id;
  await pool.query('DELETE FROM readings WHERE user_id=$1', [userId]);
  await pool.query(`INSERT INTO readings(user_id,reading_date,time_slot,value) VALUES
    ($1,CURRENT_DATE,'Morning (fasting)',98),($1,CURRENT_DATE,'After breakfast',132),
    ($1,CURRENT_DATE - INTERVAL '1 day','Morning (fasting)',104),($1,CURRENT_DATE - INTERVAL '1 day','After dinner',145),
    ($1,date_trunc('month',CURRENT_DATE)::date - INTERVAL '2 days','After lunch',126)`, [userId]);
  console.log('Demo account ready: demo@sweety.app / SweetyDemo123!');
} finally { await pool.end(); }
