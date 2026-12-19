// Weekly capacity, counted in the owner's time zone, Monday to Sunday.
import site from './site.mjs';
import { listOrders } from './store.mjs';
const HOLD_MIN = 35; // unpaid checkouts hold a place briefly so the week can't oversell

export function weekStart(now, tz) {
  const local = new Date(now.toLocaleString('en-US', { timeZone: tz }));
  const diff = now - local; // offset between UTC and local wall time
  const d = new Date(local); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return new Date(d.getTime() + diff);
}
export async function capacity(now = new Date()) {
  const tz = site.business.timezone, start = weekStart(now, tz), cap = site.business.weeklyCapacity;
  const orders = await listOrders();
  const used = orders.filter(o =>
    (['paid', 'in_progress', 'delivered'].includes(o.status) && new Date(o.paidAt) >= start) ||
    (o.status === 'new' && now - new Date(o.createdAt) < HOLD_MIN * 60e3)).length;
  const next = new Date(start.getTime() + 7 * 864e5);
  return { remaining: Math.max(0, cap - used), capacity: cap, reopens: next.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: tz }) };
}
