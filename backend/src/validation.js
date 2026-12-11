export const SLOTS = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'];

export function validateReading({ date, timeSlot, value }) {
  if (value === undefined || value === null || value === '') return 'Please enter a glucose value.';
  const number = Number(value);
  if (!Number.isInteger(number) || number < 40 || number > 600) return 'Value must be between 40 and 600 mg/dl.';
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) return 'Please enter a valid date.';
  const today = new Date().toISOString().slice(0, 10);
  if (date > today) return 'Date cannot be in the future.';
  if (!SLOTS.includes(timeSlot)) return 'Please choose a valid time slot.';
  return null;
}
