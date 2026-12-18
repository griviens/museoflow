'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { logout, profile, scheduleRenewal, type Profile } from './auth/auth-client';

export default function Home() {
  const [user, setUser] = useState<Profile | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  useEffect(() => {
    let active = true;
    profile().then((current) => { if (active) { setUser(current); setSessionChecked(true); } })
      .catch(() => { if (active) { setUser(null); setSessionChecked(true); } });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!user) return;
    return scheduleRenewal((current) => setUser(current));
  }, [user?.id]);
  async function signOut() {
    await logout();
    setUser(null);
  }

  const firstName = user?.displayName.trim().split(/\s+/)[0];
  const items = !sessionChecked ? [] : !user ? [
    { href: '/visits', title: 'Visite guidate', description: 'Scopri i percorsi e trova una data che fa per te.', detail: 'Esplora il catalogo', number: '01' },
    { href: '/auth', title: 'Accedi o registrati', description: 'Entra nella tua area personale per prenotare e consultare le visite.', detail: 'Vai all’accesso', number: '02' },
  ] : [
    ...(user.role === 'OPERATOR' ? [] : [{ href: '/visits', title: 'Visite guidate', description: 'Esplora i percorsi e consulta le disponibilità.', detail: 'Apri il catalogo', number: '01' }]),
    ...(user.role === 'VISITOR' ? [{ href: '/account/bookings', title: 'Le mie prenotazioni', description: 'Rivedi i tuoi appuntamenti e i dettagli dei biglietti.', detail: 'Apri la tua area', number: '02' }] : []),
    ...(user.role === 'OPERATOR' ? [
      { href: '/admin/check-in', title: 'Check-in ingressi', description: 'Verifica i titoli tramite QR o ricerca manuale.', detail: 'Apri il check-in', number: '01' },
      { href: '/operator/availability', title: 'Disponibilità visite', description: 'Consulta fasce e occupazione prevista senza modificare il programma.', detail: 'Consulta le fasce', number: '02' },
    ] : []),
    ...(user.role === 'ADMIN' ? [{ href: '/admin/check-in', title: 'Verifica ingressi', description: 'Verifica QR e gestisci gli ingressi dei visitatori.', detail: 'Apri il check-in', number: '02' }] : []),
    ...(user.role === 'ADMIN' ? [
      { href: '/admin/catalog', title: 'Gestione visite', description: 'Aggiorna il catalogo e programma le fasce disponibili.', detail: 'Apri il backoffice', number: '03' },
      { href: '/admin/dashboard', title: 'Dashboard affluenza', description: 'Consulta andamento, presenze e occupazione nel periodo.', detail: 'Apri la dashboard', number: '04' },
    ] : []),
  ];

  return <main className="landing">
    <header className="landing-topbar"><Link href="/" className="landing-brand" aria-label="MuseoFlow, pagina iniziale"><span className="brand-mark" aria-hidden="true">M</span><span>MuseoFlow</span></Link>
      {user ? <div className="session-chip"><span className="session-avatar" aria-hidden="true">{firstName?.[0]?.toUpperCase()}</span><span><strong>{user.displayName}</strong><small>{user.role === 'ADMIN' ? 'Amministratore' : user.role === 'OPERATOR' ? 'Operatore' : 'Visitatore'}</small></span><Link href="/auth">Profilo</Link><button type="button" onClick={() => void signOut()}>Esci</button></div> : sessionChecked ? <Link className="topbar-login" href="/auth">Accedi</Link> : <span className="session-check" role="status">Verifica accesso…</span>}
    </header>
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-copy"><p className="landing-eyebrow">MUSEO · PERCORSI · INCONTRI</p><h1 id="landing-title">{user ? `Ciao, ${firstName}.` : 'Le storie del museo ti aspettano.'}</h1><p className="landing-intro">{user?.role === 'ADMIN' ? 'Organizza le visite, accogli i visitatori e segui l’andamento del museo.' : user?.role === 'OPERATOR' ? 'Gestisci gli ingressi con QR o ricerca manuale e consulta le disponibilità delle visite.' : user?.role === 'VISITOR' ? 'Ritrova le tue visite oppure lasciati ispirare da un nuovo percorso.' : 'Esplora le collezioni attraverso visite guidate pensate per guardare il museo da nuove prospettive.'}</p>
        {!sessionChecked && <p className="session-check" role="status">Verifica della sessione in corso…</p>}
      </div>
      <div className="landing-art" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-arch"><span className="arch-inner" /><span className="art-sun" /><span className="art-caption">STORIE<br />DA SCOPRIRE</span></div><span className="art-side-note">MUSEO · ITALIA</span></div>
    </section>
    <section className="landing-destinations" aria-labelledby="destinations-title"><div className="destination-heading"><div><p className="landing-eyebrow">{user ? 'LA TUA AREA' : 'INIZIA DA QUI'}</p><h2 id="destinations-title">{user ? 'Cosa vuoi fare?' : 'Entra nel museo.'}</h2></div><span>{sessionChecked && user ? `Area ${user.role === 'ADMIN' ? 'amministrativa' : user.role === 'OPERATOR' ? 'operativa' : 'visitatore'}` : 'Visite e servizi'}</span></div>
      <nav className="landing-nav" aria-label="Navigazione">{items.map((item) => <Link className="destination-card" href={item.href} key={item.href}><span className={`destination-number checkin-step${item.number === '02' ? ' muted' : ''}`}>{item.number}</span><span className="destination-copy"><strong>{item.title}</strong><span>{item.description}</span><small>{item.detail}<b aria-hidden="true"> ↗</b></small></span></Link>)}{sessionChecked && !user && <span className="public-note">Puoi consultare il catalogo senza accedere. Per prenotare, crea o usa un account visitatore.</span>}</nav>
    </section>
    <footer className="landing-footer"><span>Un museo, tante prospettive.</span><span>Visite guidate · Prenotazioni · Accoglienza</span></footer>
  </main>;
}
