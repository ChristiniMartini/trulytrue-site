// Runs daily. Deletes unpaid checkouts and removes private content on the schedule in site.json.
import site from '../lib/site.mjs';
import { listOrders, putOrder, deleteOrder, deleteAudio } from '../lib/store.mjs';
import { deleteFiles, keepDays } from '../lib/delivery.mjs';
const days = d => d * 864e5;
export default async () => {
  const now = Date.now(), r = site.retention;
  for (const o of await listOrders()) {
    const age = now - new Date(o.createdAt);
    if (['new', 'expired'].includes(o.status) && age > days(2)) { if (o.hasVoice) await deleteAudio(o.id); await deleteFiles(o.id); await deleteOrder(o.id); continue; }
    const done = o.deliveredAt || o.refundedAt;
    if (!done) continue;
    const since = now - new Date(done);
    let changed = false;
    if (o.hasVoice && since > days(r.deleteVoiceNoteDaysAfterDelivery)) { await deleteAudio(o.id); o.hasVoice = false; changed = true; }
    if (o.question && since > days(r.deleteQuestionDaysAfterDelivery)) { o.question = ''; changed = true; }
    if (o.delivery && !o.delivery.removedAt && since > days(keepDays())) { await deleteFiles(o.id); o.delivery = { removedAt: new Date().toISOString() }; changed = true; }
    if (changed) { o.history.push({ status: 'retention cleanup', at: new Date().toISOString() }); await putOrder(o); }
  }
};
export const config = { schedule: '@daily' };
