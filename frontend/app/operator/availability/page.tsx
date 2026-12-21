'use client';
import Link from 'next/link';
import { museumDay } from '../../museum-time';
import { useEffect, useMemo, useState } from 'react';
import { profile, apiRequest, type Profile } from '../../auth/auth-client';

type Visit = { id: string; title: string; description: string; durationMinutes: number; status: string };
type Slot = { id: string; visitTypeId: string; startsAt: string; endsAt: string; capacity: number; reservedSeats: number; status: 'OPEN' | 'CLOSED' | 'CANCELLED' };
type VisitSlots = { visit: Visit; slots: Slot[] };
function today() { return museumDay(new Date()); }
function time(value: string) { return new Date(value).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }); }

export default function OperatorAvailabilityPage() {
  const [user, setUser] = useState<Profile | null>(null); const [date, setDate] = useState(''); const [items, setItems] = useState<VisitSlots[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [visits, setVisits] = useState<Visit[]>([]);
  const [visitId, setVisitId] = useState('');
  // Resolve the museum date after hydration so cached HTML stays valid across midnight.
  useEffect(() => { setDate(today()); }, []);
  useEffect(() => { profile().then((current) => { if (!current || !['OPERATOR', 'ADMIN'].includes(current.role)) throw new Error('Area riservata al personale.'); setUser(current); }).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    apiRequest<Visit[]>('/admin/visits', {}, true).then((list) => {
      if (!active) return;
      setVisits(list); setVisitId(list[0]?.id ?? '');
    }).catch((e: Error) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);
  useEffect(() => {
    const visit = visits.find((item) => item.id === visitId);
    if (!visit || !date) { setItems([]); return; }
    let active = true;
    setLoading(true); setError('');
    const query = new URLSearchParams({ from: date, to: date, visitTypeId: visitId });
    apiRequest<Slot[]>(`/admin/slots?${query}`, {}, true)
      .then((slots) => { if (active) setItems([{ visit, slots }]); })
      .catch((e: Error) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [date, visitId, visits]);
  const dateLabel = useMemo(() => date ? new Date(`${date}T12:00:00`).toLocaleDateString('it-IT', { dateStyle: 'full' }) : '', [date]);
  if (error && !user) return <main className="catalog"><Link href="/">← MuseoFlow</Link><p className="notice error" role="alert">{error}</p></main>;
  return <main className="catalog admin"><Link href="/">← MuseoFlow</Link><p className="label">CONSULTAZIONE OPERATIVA</p><h1>Disponibilità visite</h1><p>Fasce pubblicate e occupazione prevista. Questa vista è in sola consultazione.</p>
    <section className="admin-section search-form"><label>Visita<select value={visitId} onChange={(event) => setVisitId(event.target.value)}>{visits.map((visit) => <option key={visit.id} value={visit.id}>{visit.title}</option>)}</select></label><label>Giornata<input aria-label="Giornata" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><p>{dateLabel}</p></section>
    {error && <p className="notice error" role="alert">{error}</p>}{loading && <p role="status">Caricamento disponibilità…</p>}
    {!loading && !error && <section className="visit-grid">{items.map(({ visit, slots }) => <article className="visit-card" key={visit.id}><p className="label">{visit.durationMinutes} minuti · {visit.status}</p><h2>{visit.title}</h2><p>{visit.description}</p>{slots.length ? <div className="operator-slot-list"><h3>Fasce del {dateLabel}</h3>{slots.map((slot) => { const occupancy = slot.capacity ? slot.reservedSeats / slot.capacity : 0; const remaining = Math.max(0, slot.capacity - slot.reservedSeats); return <div className="operator-slot" key={slot.id}><div><strong>{time(slot.startsAt)}–{time(slot.endsAt)}</strong><span>Stato {slot.status} · {remaining} residui su {slot.capacity}</span></div><div className="operator-occupancy"><div className="operator-occupancy-track" role="img" aria-label={`Occupazione prevista ${Math.round(occupancy * 100)} percento`}><span style={{ width: `${Math.min(100, Math.round(occupancy * 100))}%` }} /></div><small>{slot.reservedSeats} impegnati · {Math.round(occupancy * 100)}% occupato</small></div></div>; })}</div> : <p className="availability-range">Nessuna fascia programmata per questa giornata.</p>}</article>)}</section>}
  </main>;
}
