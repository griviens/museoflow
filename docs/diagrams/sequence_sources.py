# -*- coding: utf-8 -*-
# Diagrammi di sequenza UML MuseoFlow – sorgenti riproducibili.
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, FancyArrowPatch
from matplotlib import rcParams
rcParams['font.family']='Carlito'
OUT=Path(__file__).parent

def seq(name,title,actors,steps):
    n=len(actors); height=2.2+0.57*len(steps);fig,ax=plt.subplots(figsize=(max(10,2.4*n),height))
    fig.patch.set_facecolor('white');ax.set_facecolor('white');ax.set_xlim(-.4,n-.6);ax.set_ylim(len(steps)+1.2,-1.2);ax.axis('off')
    for i,actor in enumerate(actors):
        ax.add_patch(Rectangle((i-.41,-.92),.82,.52,edgecolor='#7793a9',facecolor='#eaf2f8',linewidth=1))
        ax.text(i,-.66,actor,ha='center',va='center',fontsize=11,color='#1f3447',fontweight='bold')
        ax.plot([i,i],[0,len(steps)+.63],linestyle='--',linewidth=.9,color='#b5c5d3')
    for row,(a,b,label,kind) in enumerate(steps):
        y=row+.58
        style='--' if kind=='return' else '-'
        color='#7a8b99' if kind=='return' else '#3f637c'
        if a==b:
            ax.annotate('',xy=(b+.23,y+.23),xytext=(a,y),arrowprops={'arrowstyle':'->','connectionstyle':'arc3,rad=-0.65','color':color,'linewidth':1.25})
            ax.text(a+.10,y-.10,label,fontsize=9.6,color='#24374a',ha='left',va='bottom')
        else:
            x0=a+(.08 if b>a else -.08);x1=b-(.08 if b>a else -.08)
            ax.annotate('',xy=(x1,y),xytext=(x0,y),arrowprops={'arrowstyle':'->','color':color,'linestyle':style,'linewidth':1.15})
            ax.text((a+b)/2,y-.13,label,fontsize=9.6,color='#24374a',ha='center',va='bottom',bbox={'facecolor':'white','alpha':.98,'edgecolor':'none','pad':1.5})
    ax.text(-.4,-1.09,title,fontsize=14,weight='bold',color='#203448')
    fig.tight_layout(pad=1.5)
    fig.savefig(OUT/f'{name}.png',dpi=180,bbox_inches='tight',facecolor='white')
    plt.close(fig)

seq('15_seq_refresh','Rinnovo JWT e rotazione del refresh token opaco',
 ['Browser','Next.js','NestJS Auth','PostgreSQL'],[
 (0,1,'POST /api/v1/auth/refresh (cookie)','call'),
 (1,2,'Proxy sullo stesso origin','call'),
 (2,2,'Calcola hash SHA-256 del token opaco','call'),
 (2,3,'BEGIN; cerca sessione per hash e acquisisci lock','call'),
 (3,2,'Hash attuale, scadenza, stato','return'),
 (2,2,'Verifica hash e account attivo','call'),
 (2,3,'Se hash già ruotato: revoca sessione e restituisci 401','call'),
 (2,3,'Se valido: storicizza hash e ruota token nella transazione','call'),
 (3,2,'Rotazione completata','return'),
 (2,1,'200 access JWT + Set-Cookie nuovo token','return'),
 (1,0,'Access JWT in memoria','return')])
seq('16_seq_booking','Prenotazione: controllo transazionale capienza',
 ['Browser VISITOR','Next.js','NestJS API','PostgreSQL'],[
 (0,1,'POST /me/bookings + Bearer JWT','call'),
 (1,2,'Proxy /api/v1','call'),
 (2,2,'JwtAuthGuard + ruolo VISITOR','call'),
 (2,3,'BEGIN; lock visita, quindi lock fascia','call'),
 (3,2,'Fascia, stato e periodo aggiornati','return'),
 (2,3,'SUM(participants) booking attive','call'),
 (3,2,'Posti già impegnati','return'),
 (2,2,'Capienza sufficiente?','call'),
 (2,3,'INSERT booking + evento; COMMIT','call'),
 (3,2,'Prenotazione confermata','return'),
 (2,1,'201 BookingDetail','return'),
 (1,0,'Conferma + link QR personale','return')])
seq('17_seq_checkin','Check-in: validazione QR e unicità del gruppo',
 ['Browser OPERATOR','Next.js','NestJS API','PostgreSQL'],[
 (0,1,'POST /admin/qr/resolve + Bearer','call'),
 (1,2,'Proxy','call'),
 (2,2,'Verify HMAC QR + JwtAuthGuard','call'),
 (2,3,'SELECT booking / slot / user','call'),
 (3,2,'Dati per riepilogo','return'),
 (2,1,'200 QrResolution','return'),
 (1,0,'Mostra partecipanti / visita','return'),
 (0,1,'POST /admin/check-ins','call'),
 (1,2,'Richiesta check-in con qrPayload','call'),
 (2,3,'BEGIN; SELECT booking FOR UPDATE','call'),
 (3,2,'Stato e fascia correnti','return'),
 (2,2,'Ripeti HMAC + stato + time window','call'),
 (2,3,'INSERT check_in (UNIQUE booking_id)','call'),
 (2,3,'UPDATE booking; INSERT evento; COMMIT','call'),
 (3,2,'Check-in registrato','return'),
 (2,0,'201 CheckInDetail','return')])
print('sequence diagrams done')
