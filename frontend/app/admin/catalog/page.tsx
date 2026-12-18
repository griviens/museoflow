'use client';
import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiRequest, profile, type Profile } from '../../auth/auth-client';

type Visit = { id: string; title: string; description: string; durationMinutes: number; availableFrom: string; availableUntil: string; status: 'DRAFT'|'PUBLISHED'|'ARCHIVED' };
type Slot = { id: string; visitTypeId: string; startsAt: string; endsAt: string; capacity: number; status: 'OPEN'|'CLOSED'|'CANCELLED'; reservedSeats: number };
type VisitForm = { title: string; description: string; durationMinutes: number; availabilityStartDate: string; availabilityEndDate: string };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function dateOffset(days: number) { const date = new Date(`${today()}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + days); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
function addDays(day: string, days: number) { const date = new Date(`${day}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); }
function startOfDay(day: string) { return romeLocalInputToIso(`${day}T00:00`); }
function dayFrom(value: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}
function romeDateTimeParts(date: Date) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((part) => [part.type, part.value]));
}
function earliestSlotInput(availableFrom: string) {
  const now = new Date();
  const parts = romeDateTimeParts(now);
  const currentDay = `${parts.year}-${parts.month}-${parts.day}`;
  const day = availableFrom > currentDay ? availableFrom : currentDay;
  if (day > currentDay) return `${day}T00:00`;
  const minutes = Number(parts.minute);
  let minuteOfDay = Number(parts.hour) * 60 + minutes;
  minuteOfDay = Math.ceil((minuteOfDay + 1) / 15) * 15;
  if (minuteOfDay >= 24 * 60) return `${addDays(day, 1)}T00:00`;
  return `${day}T${String(Math.floor(minuteOfDay / 60)).padStart(2, '0')}:${String(minuteOfDay % 60).padStart(2, '0')}`;
}
function inclusiveEnd(value: string) { return addDays(dayFrom(value), -1); }
function romeLocalInputToIso(value: string) {
  const [day, time] = value.split('T'); const [year, month, date] = day.split('-').map(Number); const [hour, minute] = time.split(':').map(Number);
  const target = Date.UTC(year, month - 1, date, hour, minute); let guess = target;
  const format = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (let i = 0; i < 3; i++) { const parts = Object.fromEntries(format.formatToParts(new Date(guess)).map((part) => [part.type, Number(part.value)])); guess += target - Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute); }
  return new Date(guess).toISOString();
}
function latestSlotInput(availableUntilDate: string, durationMinutes: number) {
  const exclusiveEnd = new Date(startOfDay(addDays(availableUntilDate, 1))).getTime();
  const latestStart = romeDateTimeParts(new Date(exclusiveEnd - durationMinutes * 60_000));
  return `${latestStart.year}-${latestStart.month}-${latestStart.day}T${latestStart.hour}:${latestStart.minute}`;
}
const emptyForm = (): VisitForm => ({ title: '', description: '', durationMinutes: 60, availabilityStartDate: dateOffset(1), availabilityEndDate: dateOffset(30) });
export default function CatalogAdminPage() {
  const [user, setUser] = useState<Profile | null>(null); const [visits, setVisits] = useState<Visit[]>([]); const [selected, setSelected] = useState<Visit | null>(null); const [form, setForm] = useState<VisitForm>(emptyForm); const [slots, setSlots] = useState<Slot[]>([]); const [slotDateTime, setSlotDateTime] = useState(''); const [capacity, setCapacity] = useState(15); const [message, setMessage] = useState(''); const [error, setError] = useState('');
  const loadVisits = useCallback(async () => { const result = await apiRequest<Visit[]>('/admin/visits', {}, true); setVisits(result); return result; }, []);
  const loadSlots = useCallback(async (visit: Visit | null) => {
    if (!visit) { setSlots([]); return; }
    const query = new URLSearchParams({ from: dayFrom(visit.availableFrom), to: inclusiveEnd(visit.availableUntil), visitTypeId: visit.id });
    setSlots(await apiRequest<Slot[]>(`/admin/slots?${query}`, {}, true));
  }, []);
  useEffect(() => { profile().then((current) => { if (!current) throw new Error('Accedi per continuare.'); if (current.role !== 'ADMIN') throw new Error('Accesso riservato agli amministratori.'); setUser(current); }).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => { if (user?.role === 'ADMIN') loadVisits().catch((e: Error) => setError(e.message)); }, [user, loadVisits]);
  useEffect(() => { if (selected) { setForm({ title: selected.title, description: selected.description, durationMinutes: selected.durationMinutes, availabilityStartDate: dayFrom(selected.availableFrom), availabilityEndDate: inclusiveEnd(selected.availableUntil) }); loadSlots(selected).catch((e: Error) => setError(e.message)); } else setSlots([]); }, [selected, loadSlots]);
  function selectVisit(visit: Visit) { setError(''); setMessage(''); setSlotDateTime(earliestSlotInput(dayFrom(visit.availableFrom))); setSelected(visit); }
  function newVisit() { setSelected(null); setForm(emptyForm()); setError(''); setMessage(''); }
  async function submitVisit(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    try {
      const request = { title: form.title, description: form.description, durationMinutes: form.durationMinutes, availableFrom: startOfDay(form.availabilityStartDate), availableUntil: startOfDay(addDays(form.availabilityEndDate, 1)) };
      if (selected) {
        const updated = await apiRequest<Visit>(`/admin/visits/${selected.id}`, { method: 'PATCH', body: JSON.stringify(request) }, true);
        setSelected(updated); await loadVisits(); setMessage('Visita aggiornata.');
      } else {
        const created = await apiRequest<Visit>('/admin/visits', { method: 'POST', body: JSON.stringify(request) }, true);
        const updatedVisits = await loadVisits(); const saved = updatedVisits.find((visit) => visit.id === created.id) ?? created;
        setSelected(saved); setMessage('Visita creata in bozza. Aggiungi le fasce e poi pubblicala.');
      }
    } catch (e) { setError((e as Error).message); }
  }
  async function changeStatus(status: 'PUBLISHED'|'ARCHIVED') {
    if (!selected) return;
    setError(''); setMessage('');
    try { const updated = await apiRequest<Visit>(`/admin/visits/${selected.id}`, { method: 'PATCH', body: JSON.stringify({ status }) }, true); setSelected(updated); await loadVisits(); setMessage(status === 'PUBLISHED' ? 'Visita pubblicata.' : 'Visita archiviata.'); }
    catch (e) { setError((e as Error).message); }
  }
  async function createSlot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    setError(''); setMessage('');
    try { await apiRequest('/admin/slots', { method: 'POST', body: JSON.stringify({ visitTypeId: selected.id, startsAt: romeLocalInputToIso(slotDateTime), capacity: Number(capacity) }) }, true); setSlotDateTime(''); await loadSlots(selected); setMessage(`Fascia creata, durata ${selected.durationMinutes} minuti.`); }
    catch (e) { setError((e as Error).message); }
  }
  async function updateSlot(slot: Slot, status: Slot['status']) {
    setError(''); setMessage('');
    try { await apiRequest(`/admin/slots/${slot.id}`, { method: 'PATCH', body: JSON.stringify({ status }) }, true); if (selected) await loadSlots(selected); setMessage(`Fascia aggiornata: ${status}.`); }
    catch (e) { setError((e as Error).message); }
  }
  async function saveSlotCapacity(slot: Slot, nextCapacity: number) {
    setError(''); setMessage('');
    try { await apiRequest(`/admin/slots/${slot.id}`, { method: 'PATCH', body: JSON.stringify({ capacity: nextCapacity }) }, true); if (selected) await loadSlots(selected); setMessage('Capienza aggiornata.'); }
    catch (e) { setError((e as Error).message); }
  }
  const canEdit = selected?.status !== 'ARCHIVED';
  return <main className="catalog admin"><Link href="/">← MuseoFlow</Link><p className="label">BACKOFFICE · ADMIN</p><h1>Visite e programmazione</h1>{error && <p className="notice error" role="alert">{error}</p>}{message && <p className="notice" role="status">{message}</p>}{user?.role === 'ADMIN' && <>
    <div className="backoffice-layout"><aside className="admin-section"><div className="section-heading"><h2>Visite guidate</h2><button type="button" onClick={newVisit}>Nuova visita</button></div>{visits.length === 0 ? <p>Nessuna visita configurata.</p> : <div className="admin-list">{visits.map((visit) => <button type="button" className={`visit-select${selected?.id === visit.id ? ' selected' : ''}`} key={visit.id} onClick={() => selectVisit(visit)}><strong>{visit.title}</strong><span>{visit.status} · {dayFrom(visit.availableFrom)} – {inclusiveEnd(visit.availableUntil)}</span><span>{visit.durationMinutes} minuti</span></button>)}</div>}</aside>
    <section className="admin-section"><h2>{selected ? 'Modifica visita' : 'Nuova visita guidata'}</h2><form className="admin-form visit-editor" onSubmit={submitVisit}><label className="visit-title-field">Titolo<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={160} disabled={!canEdit} /></label><label className="visit-duration-field">Durata (minuti)<input type="number" min="1" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} required disabled={!canEdit || slots.length > 0} /></label><label className="visit-description-field">Descrizione<textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} disabled={!canEdit} /></label>{slots.length > 0 && <p>La durata non è modificabile dopo la creazione delle fasce. Le fasce esistenti rispettano questa durata.</p>}<fieldset className="range-fields"><legend>Periodo di disponibilità</legend><label>Dal<input type="date" value={form.availabilityStartDate} max={form.availabilityEndDate} onChange={(e) => setForm({ ...form, availabilityStartDate: e.target.value })} required disabled={!canEdit} /></label><label>Al<input type="date" value={form.availabilityEndDate} min={form.availabilityStartDate} onChange={(e) => setForm({ ...form, availabilityEndDate: e.target.value })} required disabled={!canEdit} /></label>{canEdit && selected && form.availabilityStartDate > today() && form.availabilityEndDate >= today() && <button type="button" onClick={() => { setForm({ ...form, availabilityStartDate: today() }); setSlotDateTime(earliestSlotInput(today())); setMessage('Periodo impostato da oggi. Salva le modifiche alla visita prima di creare una fascia.'); }}>Includi oggi</button>}</fieldset>{canEdit && <button type="submit">{selected ? 'Salva modifiche' : 'Crea bozza'}</button>}</form>{selected && <div className="actions status-actions">{selected.status === 'DRAFT' && <button type="button" onClick={() => changeStatus('PUBLISHED')}>Pubblica</button>}{selected.status !== 'ARCHIVED' && <button type="button" onClick={() => changeStatus('ARCHIVED')}>Archivia</button>}</div>}
    {selected && <section className="slot-manager"><h2>Fasce per questa visita</h2><p>La data della fascia deve essere compresa tra {dayFrom(selected.availableFrom)} e {inclusiveEnd(selected.availableUntil)} inclusi. L’intera durata deve rientrare nel periodo.</p>{canEdit && <form className="admin-form" onSubmit={createSlot}><label>Data e ora (Europa/Roma)<input type="datetime-local" value={slotDateTime} min={earliestSlotInput(form.availabilityStartDate)} max={latestSlotInput(form.availabilityEndDate, selected.durationMinutes)} onChange={(e) => setSlotDateTime(e.target.value)} required /></label><label>Capienza<input type="number" min="1" value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} required /></label><button>Crea fascia</button></form>}{slots.length === 0 ? <p>Non ci sono fasce programmate in questo periodo.</p> : <div className="admin-list">{slots.map((slot) => <article className="admin-row" key={slot.id}><div><strong>{new Date(slot.startsAt).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}</strong><p>{slot.status} · durata {selected.durationMinutes} min · capienza {slot.capacity} · {slot.reservedSeats} posti impegnati</p><label>Modifica capienza<input aria-label={`Capienza fascia ${new Date(slot.startsAt).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}`} type="number" min={Math.max(1, slot.reservedSeats)} defaultValue={slot.capacity} onBlur={(e) => { const value = Number(e.currentTarget.value); if (value !== slot.capacity) void saveSlotCapacity(slot, value); }} disabled={!canEdit || slot.status === 'CANCELLED'} /></label></div><div className="actions">{slot.status === 'OPEN' && <button type="button" onClick={() => updateSlot(slot, 'CLOSED')}>Chiudi</button>}{slot.status === 'CLOSED' && <button type="button" onClick={() => updateSlot(slot, 'OPEN')}>Riapri</button>}{slot.status !== 'CANCELLED' && <button type="button" onClick={() => updateSlot(slot, 'CANCELLED')}>Annulla fascia</button>}</div></article>)}</div>}</section>}</section></div>
  </>}</main>;
}
