'use client';
import Link from 'next/link';
import { inclusiveEnd, museumDay } from '../../museum-time';
import { useParams } from 'next/navigation';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { apiRequest, profile } from '../../auth/auth-client';

type Visit = { id: string; title: string; description: string; durationMinutes: number; availableFrom: string; availableUntil: string };
type Slot = { id: string; startsAt: string; endsAt: string; remainingSeats: number; capacity: number; projectedOccupancy: number | null; isRecommended: boolean };
export default function VisitDetailPage() {
  const { id } = useParams<{ id: string }>(); const [visit, setVisit] = useState<Visit | null>(null); const [date, setDate] = useState(''); const [participants, setParticipants] = useState(1); const [slots, setSlots] = useState<Slot[]>([]); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [appliedSearch, setAppliedSearch] = useState(''); const [loginNeeded, setLoginNeeded] = useState(false); const [bookingSlot, setBookingSlot] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const resultRevision = useRef(0);
  const query = new URLSearchParams({ participants: String(participants) });
  if (date) query.set('date', date);
  if (preferredTime) query.set('preferredTime', preferredTime);
  const filters = query.toString();
  const searchKey = `${id}?${filters}`;
  const searched = appliedSearch === searchKey;
  useEffect(() => {
    let active = true;
    const revision = ++resultRevision.current;
    apiRequest<Visit>(`/public/visits/${id}`).then(async (item) => {
      if (!active) return;
      setVisit(item);
      setDate('');
      const initial = await apiRequest<Slot[]>(`/public/visits/${id}/slots`);
      if (active && revision === resultRevision.current) setSlots(initial);
    }).catch((e: Error) => { if (active && revision === resultRevision.current) setError(e.message); });
    return () => { active = false; resultRevision.current++; };
  }, [id]);
  async function loadSlots() {
    const revision = ++resultRevision.current;
    try {
      const results = await apiRequest<Slot[]>(`/public/visits/${id}/slots?${filters}`);
      if (revision !== resultRevision.current) return;
      setSlots(results);
      setAppliedSearch(searchKey);
    } catch (e) {
      if (revision === resultRevision.current) setError((e as Error).message);
    }
  }
  async function search(event: FormEvent) {
    event.preventDefault();
    setError(''); setMessage(''); setLoginNeeded(false); setAppliedSearch('');
    await loadSlots();
  }
  async function reserve(slotId: string) {
    if (!searched || bookingSlot) return;
    const revisionAtBooking = resultRevision.current;
    setBookingSlot(slotId); setError(''); setMessage(''); setLoginNeeded(false);
    try {
      const user = await profile();
      if (!user || user.role !== 'VISITOR') { setLoginNeeded(true); throw new Error('Accedi con un account visitatore per prenotare.'); }
      const booking = await apiRequest<{ referenceCode: string }>('/me/bookings', { method: 'POST', body: JSON.stringify({ slotId, participants }) }, true);
      setMessage(`Prenotazione confermata. Riferimento: ${booking.referenceCode}`);
      // A newer search owns the list and must not be overwritten by this refresh.
      if (appliedSearch === searchKey && revisionAtBooking === resultRevision.current) await loadSlots();
    } catch (e) { setError((e as Error).message); }
    finally { setBookingSlot(''); }
  }
  const fromDay = visit ? museumDay(visit.availableFrom) : '';
  const untilDay = visit ? inclusiveEnd(visit.availableUntil) : '';
  return <main className="catalog"><Link href="/visits">← Tutte le visite</Link>{visit ? <><p className="label">{visit.durationMinutes} MINUTI</p><h1>{visit.title}</h1><p>{visit.description}</p><p className="availability-range">Disponibilità dal <time dateTime={visit.availableFrom}>{new Date(visit.availableFrom).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })}</time> al <time dateTime={visit.availableUntil}>{new Date(new Date(visit.availableUntil).getTime() - 1).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })}</time></p><section className="availability"><div className="availability-heading"><span className="availability-icon" aria-hidden="true">◷</span><div><p className="chart-kicker">ORARI E PRENOTAZIONI</p><h2>Fasce disponibili</h2><p>Consulta gli orari e indica quante persone verranno. Potrai scegliere qualsiasi fascia con posti sufficienti.</p></div></div><form className="availability-search" onSubmit={search} aria-label="Filtra fasce disponibili"><label htmlFor="availability-date"><span className="field-label">Giorno <small className="optional-label">facoltativo</small></span><input id="availability-date" name="date" type="date" value={date} min={fromDay} max={untilDay} onChange={(e) => { resultRevision.current++; setAppliedSearch(''); setDate(e.target.value); }} /></label><label htmlFor="availability-participants"><span className="field-label">Numero di visitatori</span><input id="availability-participants" name="participants" type="number" inputMode="numeric" min="1" value={participants} onChange={(e) => { resultRevision.current++; setAppliedSearch(''); setParticipants(Number(e.target.value)); }} required /></label><label>Orario preferito (facoltativo)<input type="time" value={preferredTime} onChange={(e) => { resultRevision.current++; setAppliedSearch(''); setPreferredTime(e.target.value); }} /></label><button className="button-primary" type="submit">Cerca fasce disponibili</button></form>{error && <p role="alert" className="availability-feedback error">{error}{loginNeeded && <> <Link href="/auth">Accedi o registrati</Link></>}</p>}{message && <p role="status" className="availability-feedback">{message} <Link href="/account/bookings">Apri le tue prenotazioni</Link></p>}{searched && !error && slots.length === 0 && <p className="availability-feedback">Nessuna fascia disponibile per {participants} visitatori nella selezione indicata.</p>}{slots.length > 0 && <><p className="recommendation-note">{searched ? 'Le fasce sono ordinate per occupazione prevista. La prima è suggerita, ma puoi scegliere qualsiasi fascia disponibile.' : 'Aggiorna la ricerca per scegliere una fascia con i filtri indicati.'}</p><ul className="slot-list">{slots.map((slot) => { const occupancy = slot.projectedOccupancy ?? (slot.capacity ? (slot.capacity - slot.remainingSeats) / slot.capacity : 0); return <li key={slot.id}><span>{new Date(slot.startsAt).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: 'short' })} · {new Date(slot.startsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}–{new Date(slot.endsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}{slot.isRecommended && <strong className="recommended-badge"> Suggerita</strong>}</span><span>{slot.remainingSeats} posti disponibili · {new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 0 }).format(occupancy)} {searched ? 'occupazione prevista' : 'occupati'}</span>{searched && <button disabled={bookingSlot !== ''} onClick={() => reserve(slot.id)}>{bookingSlot === slot.id ? 'Attendi…' : 'Scegli questa fascia'}</button>}</li>; })}</ul></>}</section></> : !error ? <p>Caricamento…</p> : <p role="alert">{error}</p>}</main>;
}
