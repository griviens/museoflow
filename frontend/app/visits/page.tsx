'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '../auth/auth-client';

type Visit = { id: string; title: string; description: string; durationMinutes: number; availableFrom: string; availableUntil: string };
export default function VisitsPage() {
  const [items, setItems] = useState<Visit[]>([]); const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  useEffect(() => { apiRequest<{ items: Visit[] }>('/public/visits').then((r) => setItems(r.items)).catch((e: Error) => setError(e.message)).finally(() => setLoading(false)); }, []);
  return <main className="catalog"><Link href="/">← MuseoFlow</Link><p className="label">CATALOGO</p><h1>Visite guidate</h1>{loading && <p>Caricamento…</p>}{error && <p role="alert">{error}</p>}{!loading && !error && !items.length && <p>Al momento non ci sono visite pubblicate.</p>}<section className="visit-grid">{items.map((visit) => <article className="visit-card" key={visit.id}><p className="label">{visit.durationMinutes} minuti</p><h2>{visit.title}</h2><p>{visit.description}</p><p className="availability-range">Disponibile dal <time dateTime={visit.availableFrom}>{new Date(visit.availableFrom).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })}</time> al <time dateTime={visit.availableUntil}>{new Date(new Date(visit.availableUntil).getTime() - 1).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })}</time></p><Link href={`/visits/${visit.id}`}>Scegli data e partecipanti →</Link></article>)}</section></main>;
}
