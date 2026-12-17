'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { apiRequest, profile } from '../../auth/auth-client';

type Visit = { id: string; title: string; description: string; durationMinutes: number; availabilityStartDate: string; availabilityEndDate: string };
type Slot = { id: string; startsAt: string; endsAt: string; remainingSeats: number; capacity: number; projectedOccupancy: number; isRecommended: boolean };
const museumToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export default function VisitDetailPage() {
  const { id } = useParams<{ id: string }>(); const [visit, setVisit] = useState<Visit | null>(null); const [date, setDate] = useState(''); const [participants, setParticipants] = useState(1); const [preferredTime, setPreferredTime] = useState(''); const [slots, setSlots] = useState<Slot[]>([]); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [searched, setSearched] = useState(false); const [loginNeeded, setLoginNeeded] = useState(false); const [bookingSlot, setBookingSlot] = useState('');
  useEffect(() => { apiRequest<Visit>(`/public/visits/${id}`).then((item) => { setVisit(item); const firstDate = museumToday() > item.availabilityStartDate ? museumToday() : item.availabilityStartDate; setDate(firstDate <= item.availabilityEndDate ? firstDate : item.availabilityEndDate); }).catch((e: Error) => setError(e.message)); }, [id]);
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
  return <main className="catalog"><Link href="/visits">← Tutte le visite</Link>{visit ? <><p className="label">{visit.durationMinutes} MINUTI</p><h1>{visit.title}</h1><p>{visit.description}</p><p className="availability-range">Disponibilità dal <time dateTime={visit.availabilityStartDate}>{new Date(`${visit.availabilityStartDate}T12:00:00`).toLocaleDateString('it-IT')}</time> al <time dateTime={visit.availabilityEndDate}>{new Date(`${visit.availabilityEndDate}T12:00:00`).toLocaleDateString('it-IT')}</time></p><section className="availability"><h2>Scegli data e partecipanti</h2><form className="search-form" onSubmit={search}><label>Data<input type="date" value={date} min={visit.availabilityStartDate} max={visit.availabilityEndDate} onChange={(e) => setDate(e.target.value)} required /></label><label>Numero di visitatori<input type="number" min="1" value={participants} onChange={(e) => setParticipants(Number(e.target.value))} required /></label><label>Orario preferito (facoltativo)<input type="time" value={preferredTime} onChange={(e) => setPreferredTime(e.target.value)} /></label><button type="submit">Proponi fasce disponibili</button></form>{error && <p role="alert">{error}{loginNeeded && <> <Link href="/auth">Accedi o registrati</Link></>}</p>}{message && <p role="status">{message} <Link href="/account/bookings">Apri le tue prenotazioni</Link></p>}{searched && !error && slots.length === 0 && <p>Nessuna fascia disponibile per {participants} visitatori nella data selezionata.</p>}{slots.length > 0 && <><p className="recommendation-note">Smart Booking ordina le fasce prenotabili per occupazione prevista. Puoi scegliere quella suggerita o un’altra fascia disponibile.</p><ul className="slot-list">{slots.map((slot) => <li key={slot.id}><span>{new Date(slot.startsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}–{new Date(slot.endsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}{slot.isRecommended && <strong className="recommended-badge"> Suggerita</strong>}</span><span>{slot.remainingSeats} posti disponibili · {new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 0 }).format(slot.projectedOccupancy)} occupazione prevista</span><button disabled={bookingSlot === slot.id} onClick={() => reserve(slot.id)}>{bookingSlot === slot.id ? 'Attendi…' : 'Scegli questa fascia'}</button></li>)}</ul></>}</section></> : !error ? <p>Caricamento…</p> : <p role="alert">{error}</p>}</main>;
}
