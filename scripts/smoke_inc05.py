#!/usr/bin/env python3
"""Smoke API-003/API-021 through the local Next.js proxy and Compose stack."""
from datetime import datetime, timedelta
from http.cookiejar import CookieJar
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPCookieProcessor, Request
from zoneinfo import ZoneInfo
import json, os, secrets, sys

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000').rstrip('/')
API = BASE + '/api/v1'
env = dict(os.environ)
env_path = Path(__file__).resolve().parents[1] / '.env'
if env_path.exists():
    for line in env_path.read_text().splitlines():
        if '=' in line and not line.lstrip().startswith('#'):
            key, value = line.split('=', 1)
            env.setdefault(key.strip(), value.strip().strip('"\''))
if not env.get('ADMIN_EMAIL') or not env.get('ADMIN_PASSWORD'):
    raise SystemExit('Configura ADMIN_EMAIL e ADMIN_PASSWORD in .env o nell’ambiente.')

opener = build_opener(HTTPCookieProcessor(CookieJar()))

def call(path, method='GET', payload=None, token=None, expected=200):
    headers = {'Accept': 'application/json'}
    data = None
    if payload is not None:
        headers['Content-Type'] = 'application/json'
        data = json.dumps(payload).encode()
    if token:
        headers['Authorization'] = f'Bearer {token}'
    request = Request(API + path, data=data, headers=headers, method=method)
    try:
        with opener.open(request, timeout=20) as response:
            status, body = response.status, response.read()
    except HTTPError as error:
        status, body = error.code, error.read()
    if status != expected:
        raise RuntimeError(f'{method} {path}: atteso {expected}, ricevuto {status}: {body[:300]!r}')
    return json.loads(body) if body else None

def local_iso(day, hour):
    local = datetime.fromisoformat(f'{day}T{hour}:00').replace(tzinfo=ZoneInfo('Europe/Rome'))
    return local.astimezone(ZoneInfo('UTC')).isoformat().replace('+00:00', 'Z')

stamp = secrets.token_hex(5)
admin = call('/auth/login', 'POST', {'email': env['ADMIN_EMAIL'], 'password': env['ADMIN_PASSWORD']})
admin_token = admin['accessToken']
date = (datetime.now(ZoneInfo('Europe/Rome')) + timedelta(days=3)).date().isoformat()
visit = call('/admin/visits', 'POST', {'title': f'Smoke INC-05 {stamp}', 'description': 'Verifica Smart Booking e dashboard', 'durationMinutes': 45, 'availableFrom': '2026-01-01T00:00:00Z', 'availableUntil': '2029-01-01T00:00:00Z'}, admin_token, 201)
early = call('/admin/slots', 'POST', {'visitTypeId': visit['id'], 'startsAt': local_iso(date, '09:00'), 'capacity': 10}, admin_token, 201)
late = call('/admin/slots', 'POST', {'visitTypeId': visit['id'], 'startsAt': local_iso(date, '15:00'), 'capacity': 10}, admin_token, 201)
call(f"/admin/visits/{visit['id']}", 'PATCH', {'status': 'PUBLISHED'}, admin_token)

visitor_email = f'inc05-{stamp}@example.test'
visitor_password = secrets.token_urlsafe(24) + 'Aa1!'
call('/auth/register', 'POST', {'email': visitor_email, 'displayName': 'Smoke Visitor', 'password': visitor_password}, expected=201)
visitor = call('/auth/login', 'POST', {'email': visitor_email, 'password': visitor_password})
booking = call('/me/bookings', 'POST', {'slotId': early['id'], 'participants': 2}, visitor['accessToken'], 201)
available = call(f"/public/visits/{visit['id']}/slots?{urlencode({'date': date, 'participants': 2, 'preferredTime': '15:00'})}")
assert len(available) == 2 and available[0]['id'] == late['id'] and available[0]['isRecommended'] is True
call(f"/me/bookings/{booking['id']}/cancel", 'POST', token=visitor['accessToken'])

# With equal occupancy, the preference changes the winner. Without it, start time wins.
for preference, expected in [('15:00', late), ('09:00', early), ('', early)]:
    filters = {'date': date, 'participants': 2}
    if preference:
        filters['preferredTime'] = preference
    result = call(f"/public/visits/{visit['id']}/slots?{urlencode(filters)}")
    assert result[0]['id'] == expected['id']

dashboard = call(f"/admin/dashboard?{urlencode({'from': date, 'to': date})}", token=admin_token)
fixture_slots = [slot for slot in dashboard['slots'] if slot['slotId'] in {early['id'], late['id']}]
assert len(fixture_slots) == 2
assert all(slot['reservedParticipants'] == 0 and slot['occupancyRate'] == 0 for slot in fixture_slots)
call(f"/admin/dashboard?{urlencode({'from': date, 'to': date})}", token=visitor['accessToken'], expected=403)
call(f"/admin/visits/{visit['id']}", 'PATCH', {'status': 'ARCHIVED'}, admin_token)
print('OK: API-003 ordina per preferenza oraria e mantiene l’idoneità; API-021 è riservata ad ADMIN ed esclude la prenotazione annullata dai dati delle fasce.')
