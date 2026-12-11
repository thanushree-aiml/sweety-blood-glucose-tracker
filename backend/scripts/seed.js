import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';

const password = 'SweetyDemo123!';
const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'];
const samplesFor = (index) => {
  const offset = index * 3;
  return [
    { daysAgo: 0, slot: slots[0], value: 88 + offset },
    { daysAgo: 0, slot: slots[1], value: 126 + offset },
    { daysAgo: 0, slot: slots[2], value: 119 + offset },
    { daysAgo: 0, slot: slots[3], value: 143 + offset },
    { daysAgo: 1, slot: slots[0], value: 93 + offset },
    { daysAgo: 1, slot: slots[2], value: 134 + offset },
    { daysAgo: 3, slot: slots[1], value: 122 + offset },
    { daysAgo: 7, slot: slots[3], value: 151 + offset },
    { daysAgo: 1, previousMonth: true, slot: slots[0], value: 97 + offset },
    { daysAgo: 5, previousMonth: true, slot: slots[2], value: 138 + offset }
  ];
};

try {
  const hash = await bcrypt.hash(password, 12);
  for (let index = 0; index < 10; index += 1) {
    const number = String(index + 1).padStart(2, '0');
    const name = `Demo Patient ${number}`;
    const email = `demo${number}@sweety.app`;
    const { rows } = await pool.query(
      'INSERT INTO users(name,email,password) VALUES($1,$2,$3) ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name,password=EXCLUDED.password RETURNING id',
      [name, email, hash]
    );

    for (const reading of samplesFor(index)) {
      await pool.query(
        `INSERT INTO readings(user_id,reading_date,time_slot,value)
         VALUES($1, CASE WHEN $2 THEN date_trunc('month', CURRENT_DATE)::date - $3::int ELSE CURRENT_DATE - $3::int END, $4, $5)
         ON CONFLICT(user_id,reading_date,time_slot) DO UPDATE SET value=EXCLUDED.value`,
        [rows[0].id, Boolean(reading.previousMonth), reading.daysAgo, reading.slot, reading.value]
      );
    }
  }
  console.log(`10 fictional demo accounts are ready. Login: demo01@sweety.app through demo10@sweety.app / ${password}`);
} finally {
  await pool.end();
}
