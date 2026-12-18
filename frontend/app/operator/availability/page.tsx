'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { profile, apiRequest, type Profile } from '../../auth/auth-client';

type Visit = { id: string; title: string; description: string; durationMinutes: number };
type Slot = { id: string; visitTypeId: string; startsAt: string; endsAt: string; capacity: number; reservedSeats: number; status: 'OPEN' | 'CLOSED' | 'CANCELLED' };
type VisitSlots = { visit: Visit; slots: Slot[] };
function today() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; }
function time(value: string) { return new Date(value).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }); }

export default function OperatorAvailabilityPage() {
  const [user, setUser] = useState<Profile | null>(null); const [date, setDate] = useState(today); const [items, setItems] = useState<VisitSlots[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  useEffect(() => { profile().then((current) => { if (!current || !['OPERATOR', 'ADMIN'].includes(current.role)) throw new Error('Area riservata al personale.'); setUser(current); }).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => { if (!user) return; let active = true; setLoading(true); setError('');
    apiRequest<{ items: Visit[] }>('/public/visits').then(async ({ items: visits }) => {
      const rows = await Promise.all(visits.map(async (visit) => ({ visit, slots: await apiRequest<Slot[]>(`/admin/slots?from=${encodeURIComponent(date)}&to=${encodeURIComponent(date)}&visitTypeId=${encodeURIComponent(visit.id)}`, {}, true) })));
      if (active) setItems(rows);
    }).catch((e: Error) => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [date, user]);
  const dateLabel = useMemo(() => new Date(`${date}T12:00:00`).toLocaleDateString('it-IT', { dateStyle: 'full' }), [date]);
  if (error && !user) return <main className="catalog"><Link href="/">← MuseoFlow</Link><p className="notice error" role="alert">{error}</p></main>;
  return <main className="catalog admin"><Link href="/">← MuseoFlow</Link><p className="label">CONSULTAZIONE OPERATIVA</p><h1>Disponibilità visite</h1><p>Fasce pubblicate e occupazione prevista. Questa vista è in sola consultazione.</p>
    <section className="admin-section"><label>Giornata<input aria-label="Giornata" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><p>{dateLabel}</p></section>
    {error && <p className="notice error" role="alert">{error}</p>}{loading && <p role="status">Caricamento disponibilità…</p>}
    {!loading && !error && <section className="visit-grid">{items.map(({ visit, slots }) => { const available = slots.filter((slot) => slot.status === 'OPEN' && new Date(slot.startsAt) > new Date()); return <article className="visit-card" key={visit.id}><p className="label">{visit.durationMinutes} minuti</p><h2>{visit.title}</h2><p>{visit.description}</p>{available.length ? <div className="operator-slot-list"><h3>Fasce del {dateLabel}</h3>{available.map((slot) => { const occupancy = slot.capacity ? slot.reservedSeats / slot.capacity : 0; const remaining = Math.max(0, slot.capacity - slot.reservedSeats); return <div className="operator-slot" key={slot.id}><div><strong>{time(slot.startsAt)}–{time(slot.endsAt)}</strong><span>{remaining} posti disponibili su {slot.capacity}</span></div><div className="operator-occupancy"><div className="operator-occupancy-track" role="img" aria-label={`Occupazione attuale ${Math.round(occupancy * 100)} percento`}><span style={{ width: `${Math.min(100, Math.round(occupancy * 100))}%` }} /></div><small>{slot.reservedSeats}/{slot.capacity} posti · {Math.round(occupancy * 100)}% occupato</small></div></div>; })}</div> : <p className="availability-range">Nessuna fascia disponibile per questa giornata.</p>}</article>; })}</section>}
  </main>;
}
