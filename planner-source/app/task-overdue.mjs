// Task dates are date-only; the caller supplies the current Beijing date.
export function taskOverdueLabel(date, today, done) {
 if (done || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= today) return '';
 const elapsed = (Date.parse(today + 'T00:00:00Z') - Date.parse(date + 'T00:00:00Z')) / 86400000;
 return elapsed > 0 ? `已过期 ${elapsed} 天` : '';
}
