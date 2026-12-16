'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, profile, type Profile } from '../../auth/auth-client';
import { QRCodeSVG } from 'qrcode.react';

type Booking = { id: string; referenceCode: string; visitTitle: string; slotId: string; startsAt: string; endsAt: string; participants: number; status: 'CONFIRMED'|'CANCELLED'|'CHECKED_IN'; createdAt: string; qrAvailable: boolean };
type PageResponse = { items: Booking[]; page: number; pageSize: number; total: number };
type BookingQr = { bookingId: string; referenceCode: string; qrPayload: string; validUntil: string };
type Scope = 'all'|'upcoming'|'history'|'cancelled';
const label: Record<Booking['status'], string> = { CONFIRMED: 'Confermata', CANCELLED: 'Annullata', CHECKED_IN: 'Visitata' };
export default function MyBookingsPage() {
  const [user, setUser] = useState<Profile|null>(null); const [scope, setScope] = useState<Scope>('upcoming'); const [page, setPage] = useState(1); const [data, setData] = useState<PageResponse|null>(null); const [selected, setSelected] = useState<Booking|null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { const result = await apiRequest<PageResponse>(`/me/bookings?scope=${scope}&page=${page}&pageSize=20`, {}, true); setData(result); if (selected) setSelected(result.items.find((item) => item.id === selected.id) ?? null); }, [scope, page, selected?.id]);
  useEffect(() => { profile().then((current) => { if (!current) throw new Error('Accedi per consultare le tue prenotazioni.'); if (current.role !== 'VISITOR') throw new Error('Questa area è riservata ai visitatori.'); setUser(current); }).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => { if (!user) return; setBusy(true); load().catch((e: Error) => setError(e.message)).finally(() => setBusy(false)); }, [user, load]);
  async function details(id: string) { setError(''); try { setSelected(await apiRequest<Booking>(`/me/bookings/${id}`, {}, true)); } catch (e) { setError((e as Error).message); } }
  async function cancel(booking: Booking) {
    if (!window.confirm(`Annullare la prenotazione ${booking.referenceCode}?`)) return;
    setError(''); setBusy(true);
    try { setSelected(await apiRequest<Booking>(`/me/bookings/${booking.id}/cancel`, { method: 'POST' }, true)); await load(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 20));
  return <main className="catalog"><Link href="/">← MuseoFlow</Link><p className="label">AREA PERSONALE</p><h1>Le tue prenotazioni</h1>{error && <p role="alert">{error} <Link href="/auth">Accedi</Link></p>}{user && <>
    <p>Ciao {user.displayName}. Qui trovi le prenotazioni future e lo storico.</p>
    <label className="scope-filter">Mostra<select value={scope} onChange={(e) => { setScope(e.target.value as Scope); setPage(1); setSelected(null); }}><option value="upcoming">Future</option><option value="history">Passate</option><option value="cancelled">Annullate</option><option value="all">Tutte</option></select></label>
    {busy && <p>Caricamento…</p>}{!busy && data?.items.length === 0 && <section className="empty-state"><p>Non ci sono prenotazioni in questa sezione.</p><Link href="/visits">Esplora il catalogo</Link></section>}
    <section className="booking-layout"><div className="booking-list">{data?.items.map((booking) => <article className="booking-card" key={booking.id}><p className="label">{label[booking.status]} · {booking.referenceCode}</p><h2>{booking.visitTitle}</h2><p>{new Date(booking.startsAt).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Rome' })}</p><p>{booking.participants} partecipanti</p><div className="actions"><button onClick={() => details(booking.id)}>Dettagli</button>{booking.status === 'CONFIRMED' && new Date(booking.startsAt) > new Date() && <button disabled={busy} onClick={() => cancel(booking)}>Annulla</button>}</div></article>)}</div>
      {selected && <BookingDetail booking={selected} onClose={() => setSelected(null)} />}
    </section>
    {data && pages > 1 && <nav aria-label="Pagine prenotazioni" className="pagination"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>← Precedente</button><span>Pagina {page} di {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)}>Successiva →</button></nav>}
  </>}</main>;
}

function BookingDetail({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const [qr, setQr] = useState<BookingQr | null>(null); const [error, setError] = useState('');
  useEffect(() => { let active = true; if (booking.qrAvailable) apiRequest<BookingQr>(`/me/bookings/${booking.id}/qr`, {}, true).then((value) => { if (active) setQr(value); }).catch((e: Error) => { if (active) setError(e.message); }); return () => { active = false; }; }, [booking.id, booking.qrAvailable]);
  return <aside className="booking-detail"><button className="close-detail" onClick={onClose} aria-label="Chiudi dettaglio">×</button><p className="label">RIEPILOGO</p><h2>{booking.visitTitle}</h2><p>Riferimento: <strong>{booking.referenceCode}</strong></p><p>Stato: {label[booking.status]}</p><p>Inizio: {new Date(booking.startsAt).toLocaleString('it-IT', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Europe/Rome' })}</p><p>Fine: {new Date(booking.endsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}</p><p>Partecipanti: {booking.participants}</p>{booking.qrAvailable && <section aria-label="QR della prenotazione"><h3>Biglietto QR</h3>{qr ? <><QRCodeSVG value={qr.qrPayload} size={220} level="M" title={`Prenotazione ${qr.referenceCode}`} /><p>Valido fino al {new Date(qr.validUntil).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Rome' })}</p><button onClick={() => window.print()}>Stampa QR</button></> : error ? <p role="alert">{error}</p> : <p>Caricamento QR…</p>}</section>}</aside>;
}
