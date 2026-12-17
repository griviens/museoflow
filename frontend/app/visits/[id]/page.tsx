'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { apiRequest, profile } from '../../auth/auth-client';
type Visit = { id: string; title: string; description: string; durationMinutes: number };
type Slot = { id: string; startsAt: string; endsAt: string; remainingSeats: number; capacity: number; projectedOccupancy: number; isRecommended: boolean };
export default function VisitDetailPage() {
  const { id } = useParams<{ id: string }>(); const [visit, setVisit] = useState<Visit | null>(null); const [date, setDate] = useState(''); const [participants, setParticipants] = useState(1); const [preferredTime, setPreferredTime] = useState(''); const [slots, setSlots] = useState<Slot[]>([]); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [searched, setSearched] = useState(false); const [loginNeeded, setLoginNeeded] = useState(false); const [bookingSlot, setBookingSlot] = useState('');
  useEffect(() => { apiRequest<Visit>(`/public/visits/${id}`).then(setVisit).catch((e: Error) => setError(e.message)); }, [id]);
  async function loadSlots() { const preference = preferredTime ? `&preferredTime=${encodeURIComponent(preferredTime)}` : ''; setSlots(await apiRequest<Slot[]>(`/public/visits/${id}/slots?date=${encodeURIComponent(date)}&participants=${participants}${preference}`)); }
  async function search(event: FormEvent) { event.preventDefault(); setError(''); setMessage(''); setLoginNeeded(false); setSearched(true); try { await loadSlots(); } catch (e) { setError((e as Error).message); } }
  async function reserve(slotId: string) {
    setBookingSlot(slotId); setError(''); setMessage(''); setLoginNeeded(false);
    try {
      const user = await profile();
      if (!user || user.role !== 'VISITOR') { setLoginNeeded(true); throw new Error('Accedi con un account visitatore per prenotare.'); }
      const booking = await apiRequest<{ referenceCode: string }>('/me/bookings', { method: 'POST', body: JSON.stringify({ slotId, participants }) }, true);
      setMessage(`Prenotazione confermata. Riferimento: ${booking.referenceCode}`);
      await loadSlots();
    } catch (e) { setError((e as Error).message); }
    finally { setBookingSlot(''); }
  }
  return <main className="catalog"><Link href="/visits">← Tutte le visite</Link>{visit ? <><p className="label">{visit.durationMinutes} MINUTI</p><h1>{visit.title}</h1><p>{visit.description}</p><section className="availability"><h2>Controlla le disponibilità</h2><form className="search-form" onSubmit={search}><label>Data<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label><label>Partecipanti<input type="number" min="1" value={participants} onChange={(e) => setParticipants(Number(e.target.value))} required /></label><label>Orario preferito (facoltativo)<input type="time" value={preferredTime} onChange={(e) => setPreferredTime(e.target.value)} /></label><button type="submit">Cerca fasce</button></form>{error && <p role="alert">{error}{loginNeeded && <> <Link href="/auth">Accedi o registrati</Link></>}</p>}{message && <p role="status">{message} <Link href="/account/bookings">Apri le tue prenotazioni</Link></p>}{searched && !error && slots.length === 0 && <p>Nessuna fascia disponibile per i criteri selezionati.</p>}{slots.length > 0 && <p className="recommendation-note">Prima è mostrata la fascia con occupazione prevista più bassa. Puoi scegliere qualunque fascia disponibile.</p>}<ul className="slot-list">{slots.map((slot) => <li key={slot.id}><span>{new Date(slot.startsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}–{new Date(slot.endsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}{slot.isRecommended && <strong className="recommended-badge"> Suggerita</strong>}</span><span>{slot.remainingSeats} posti disponibili · {new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 0 }).format(slot.projectedOccupancy)} occupazione prevista</span><button disabled={bookingSlot === slot.id} onClick={() => reserve(slot.id)}>{bookingSlot === slot.id ? 'Attendi…' : 'Prenota'}</button></li>)}</ul></section></> : !error ? <p>Caricamento…</p> : <p role="alert">{error}</p>}</main>;
}
