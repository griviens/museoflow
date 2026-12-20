#!/usr/bin/env python3
"""HTTP smoke for booking ownership, history, cancellation and last-seat concurrency."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo
import json, os, secrets, sys

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000').rstrip('/')

def read_env():
    result = {}; path = Path(__file__).resolve().parents[1] / '.env'
    if path.exists():
        for line in path.read_text().splitlines():
            if '=' in line and not line.lstrip().startswith('#'):
                key, value = line.split('=', 1); result[key.strip()] = value.strip().strip('"\'')
    return result

env = read_env(); admin_email = os.environ.get('ADMIN_EMAIL') or env.get('ADMIN_EMAIL'); admin_password = os.environ.get('ADMIN_PASSWORD') or env.get('ADMIN_PASSWORD')
if not admin_email or not admin_password: raise SystemExit('Configura ADMIN_EMAIL e ADMIN_PASSWORD in .env o nell’ambiente.')

def call(path, method='GET', payload=None, token=None, extra_headers=None):
    headers = {'Accept': 'application/json'}; data = None
    if payload is not None: headers['Content-Type'] = 'application/json'; data = json.dumps(payload).encode()
    if token: headers['Authorization'] = f'Bearer {token}'
    if extra_headers: headers.update(extra_headers)
    req = Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urlopen(req, timeout=30) as response: status, raw, response_headers = response.status, response.read(), response.headers
    except HTTPError as error: status, raw, response_headers = error.code, error.read(), error.headers
    body = json.loads(raw) if raw else None
    return status, body, response_headers

def expect(path, expected, method='GET', payload=None, token=None, extra_headers=None):
    status, body, _ = call(path, method, payload, token, extra_headers)
    if status != expected: raise RuntimeError(f'{method} {path}: atteso {expected}, ricevuto {status}: {body!r}')
    return body

admin_status, admin_login, admin_headers = call('/api/v1/auth/login', 'POST', {'email': admin_email, 'password': admin_password})
if admin_status != 200: raise RuntimeError(f'Login ADMIN fallito: HTTP {admin_status}')
admin = admin_login['accessToken']; admin_cookie = admin_headers.get('Set-Cookie', '').split(';', 1)[0]
today = datetime.now(ZoneInfo('Europe/Rome')).date()
slot_list = expect('/api/v1/admin/slots?' + urlencode({'from': today.isoformat(), 'to': (today + timedelta(days=14)).isoformat()}), 200, token=admin)
for old_visit in expect('/api/v1/public/visits', 200)['items']:
    if old_visit['title'].startswith('Smoke booking '):
        for old_slot in [item for item in slot_list if item['visitTypeId'] == old_visit['id'] and item['reservedSeats'] == 0 and item['status'] != 'CANCELLED']:
            expect(f"/api/v1/admin/slots/{old_slot['id']}", 200, 'PATCH', {'status': 'CANCELLED'}, admin)
        expect(f"/api/v1/admin/visits/{old_visit['id']}", 200, 'PATCH', {'status': 'ARCHIVED'}, admin)
stamp = secrets.token_hex(5)
visit = expect('/api/v1/admin/visits', 201, 'POST', {'title': f'Smoke booking {stamp}', 'description': 'Test concorrenza', 'durationMinutes': 45, 'availableFrom': '2026-01-01T00:00:00Z', 'availableUntil': '2029-01-01T00:00:00Z'}, admin)
visit_id = visit['id']
local_start = (datetime.now(ZoneInfo('Europe/Rome')) + timedelta(days=3)).replace(hour=13, minute=20, second=0, microsecond=0)
start_utc = local_start.astimezone(ZoneInfo('UTC')).isoformat().replace('+00:00', 'Z')
slot = expect('/api/v1/admin/slots', 201, 'POST', {'visitTypeId': visit_id, 'startsAt': start_utc, 'capacity': 1}, admin)
expect(f'/api/v1/admin/visits/{visit_id}', 200, 'PATCH', {'status': 'PUBLISHED'}, admin)
slot_id = slot['id']; date = local_start.date().isoformat()
assert len(expect(f'/api/v1/public/visits/{visit_id}/slots?' + urlencode({'date': date, 'participants': 1}), 200)) == 1

password = secrets.token_urlsafe(18) + 'A1!'
suffix = f'{stamp}@example.test'
visitors = []
for index in (1, 2):
    email = f'inc03-{index}-{suffix}'
    expect('/api/v1/auth/register', 201, 'POST', {'email': email, 'displayName': f'Inc03 Visitor {index}', 'password': password})
    login_status, login_body, login_headers = call('/api/v1/auth/login', 'POST', {'email': email, 'password': password})
    if login_status != 200: raise RuntimeError(f'Login visitatore fallito: HTTP {login_status}')
    visitors.append((login_body['accessToken'], login_headers.get('Set-Cookie', '').split(';', 1)[0]))

def concurrent_booking(visitor):
    status, body, _ = call('/api/v1/me/bookings', 'POST', {'slotId': slot_id, 'participants': 1}, visitor[0])
    return status, body
with ThreadPoolExecutor(max_workers=2) as pool: outcomes = list(pool.map(concurrent_booking, visitors))
assert sorted(status for status, _ in outcomes) == [201, 409], f'Concorrenza inattesa: {[(s, b) for s,b in outcomes]!r}'
winner = next(i for i, (status, _) in enumerate(outcomes) if status == 201)
loser = 1 - winner; booking = outcomes[winner][1]; booking_id = booking['id']
assert booking['status'] == 'CONFIRMED' and booking['referenceCode']
assert expect('/api/v1/me/bookings?scope=upcoming&page=1&pageSize=20', 200, token=visitors[winner][0])['total'] == 1
expect(f'/api/v1/me/bookings/{booking_id}', 404, token=visitors[loser][0])
expect(f'/api/v1/me/bookings/{booking_id}/cancel', 404, 'POST', token=visitors[loser][0])
assert expect(f'/api/v1/public/visits/{visit_id}/slots?' + urlencode({'date': date, 'participants': 1}), 200) == []

cancelled = expect(f'/api/v1/me/bookings/{booking_id}/cancel', 200, 'POST', token=visitors[winner][0])
assert cancelled['status'] == 'CANCELLED' and cancelled['qrAvailable'] is False
available = expect(f'/api/v1/public/visits/{visit_id}/slots?' + urlencode({'date': date, 'participants': 1}), 200)
assert len(available) == 1 and available[0]['remainingSeats'] == 1
new_booking = expect('/api/v1/me/bookings', 201, 'POST', {'slotId': slot_id, 'participants': 1}, visitors[loser][0])
assert new_booking['status'] == 'CONFIRMED'
expect(f"/api/v1/me/bookings/{new_booking['id']}/cancel", 200, 'POST', token=visitors[loser][0])
assert expect('/api/v1/me/bookings?scope=cancelled', 200, token=visitors[winner][0])['total'] == 1
expect(f'/api/v1/admin/visits/{visit_id}', 200, 'PATCH', {'status': 'ARCHIVED'}, admin)
origin = os.environ.get('APP_ORIGIN') or env.get('APP_ORIGIN') or 'http://localhost:3000'
expect('/api/v1/auth/logout', 204, 'POST', token=admin, extra_headers={'Cookie': admin_cookie, 'Origin': origin})
for visitor in visitors: expect('/api/v1/auth/logout', 204, 'POST', token=visitor[0], extra_headers={'Cookie': visitor[1], 'Origin': origin})
print('OK: API-004/023/024/026; due visitor, ownership, storico, annullamento e concorrenza ultimo posto (1 confermata, 1 rifiutata).')
