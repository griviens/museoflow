'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { login, logout, profile, register, scheduleRenewal, type Profile } from './auth-client';

export default function AuthPage() {
  const router = useRouter();
  const [user, setUser] = useState<Profile | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('Verifico la sessione…');
  const [busy, setBusy] = useState(false);
  useEffect(() => { let active = true; profile().then((result) => { if (!active) return; setUser(result); setMessage(result ? '' : 'Accedi o crea un account visitatore.'); }).catch(() => { if (active) setMessage('Sessione non disponibile. Accedi di nuovo.'); }); return () => { active = false; }; }, []);
  useEffect(() => { if (!user) return; return scheduleRenewal((result) => { setUser(result); if (!result) setMessage('Sessione scaduta. Accedi di nuovo.'); }); }, [user?.id]);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      if (mode === 'register') { const created = await register({ email, displayName, password }); setMessage(`Account ${created.email} creato. Ora puoi accedere.`); setMode('login'); setPassword(''); }
      else { const signedIn = await login({ email, password }); setUser(signedIn); setMessage(''); setPassword(''); router.replace('/'); }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Operazione non riuscita.'); }
    finally { setBusy(false); }
  }
  async function signOut() { setBusy(true); try { await logout(); setUser(null); setMessage('Sessione terminata.'); } catch (error) { setMessage(error instanceof Error ? error.message : 'Logout non riuscito.'); } finally { setBusy(false); } }
  const roleName = user?.role === 'ADMIN' ? 'Amministratore' : user?.role === 'OPERATOR' ? 'Operatore' : 'Visitatore';
  const actions = user?.role === 'OPERATOR' ? [
    { href: '/admin/check-in', title: 'Check-in ingressi', description: 'Verifica i titoli tramite QR o ricerca manuale.', detail: 'Apri il check-in', number: '01' },
    { href: '/operator/availability', title: 'Disponibilità visite', description: 'Consulta fasce e occupazione prevista in sola lettura.', detail: 'Consulta le fasce', number: '02' },
  ] : user?.role === 'VISITOR' ? [
    { href: '/visits', title: 'Visite guidate', description: 'Esplora i percorsi e consulta le disponibilità.', detail: 'Apri il catalogo', number: '01' },
    { href: '/account/bookings', title: 'Le mie prenotazioni', description: 'Rivedi appuntamenti e dettagli dei biglietti.', detail: 'Apri la tua area', number: '02' },
  ] : [
    { href: '/admin/catalog', title: 'Gestione visite', description: 'Aggiorna il catalogo e programma le fasce.', detail: 'Apri il backoffice', number: '01' },
    { href: '/admin/check-in', title: 'Verifica ingressi', description: 'Verifica QR e gestisci gli ingressi.', detail: 'Apri il check-in', number: '02' },
    { href: '/admin/dashboard', title: 'Dashboard affluenza', description: 'Consulta presenze e occupazione nel periodo.', detail: 'Apri la dashboard', number: '03' },
  ];
  if (user) return <main className="identity profile-page">
    <Link className="profile-back" href="/">← MuseoFlow</Link>
    <header className="profile-page-heading"><p className="chart-kicker">AREA PERSONALE</p><h1>Il tuo profilo</h1><p>Informazioni account e accesso alle tue funzioni.</p></header>
    <div className="profile-layout"><section className="chart-card profile-summary" aria-label="Informazioni profilo">
      <div className="profile-person"><span className="profile-avatar" aria-hidden="true">{user.displayName.trim().slice(0, 1).toUpperCase()}</span><div><p className="chart-kicker">ACCOUNT MUSEOFLOW</p><h2>{user.displayName}</h2><span className="profile-role-chip">{roleName}</span></div></div>
      <dl className="profile-details"><div><dt>Email</dt><dd>{user.email}</dd></div><div><dt>Ruolo</dt><dd>{roleName}</dd></div></dl>
      <button className="profile-signout" disabled={busy} onClick={() => void signOut()}>{busy ? 'Attendi…' : 'Esci dall’account'}</button>
      {message && <p className="notice" role="status">{message}</p>}
    </section><section className="chart-card profile-access"><header><p className="chart-kicker">ACCESSI DISPONIBILI</p><h2>Le tue aree</h2><p>Collegamenti in base al tuo ruolo.</p></header><nav className="profile-destinations" aria-label="Aree del profilo">{actions.map((action) => <Link className="destination-card" href={action.href} key={action.href}><span className="destination-number">{action.number}</span><span className="destination-copy"><strong>{action.title}</strong><span>{action.description}</span><small>{action.detail}<b aria-hidden="true"> ↗</b></small></span></Link>)}</nav></section></div>
  </main>;

  return <main className="identity">
    <a className="back" href="/">← MuseoFlow</a>
    <p className="label">AREA PERSONALE</p>
    <h1>{mode === 'login' ? 'Bentornato.' : 'Crea il tuo account.'}</h1>
    <div className="tabs"><button aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setMessage(''); }}>Accedi</button><button aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setMessage(''); }}>Registrati</button></div>
    <form onSubmit={submit}>
      {mode === 'register' && <label>Nome visualizzato<input autoComplete="name" required minLength={2} maxLength={120} value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></label>}
      <label>Email<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 12 : 1} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <button disabled={busy} type="submit">{busy ? 'Attendi…' : mode === 'login' ? 'Accedi' : 'Crea account'}</button>
    </form>
    <p className="feedback" role="status" aria-live="polite">{message}</p>
  </main>;
}
