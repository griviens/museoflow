#!/usr/bin/env python3
"""HTTP smoke for QR ownership, operator validation, check-in and cancellation."""
from datetime import datetime, timedelta
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo
import json, os, secrets, sys

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000').rstrip('/')

def env_file():
    values = {}; path = Path(__file__).resolve().parents[1] / '.env'
    if path.exists():
        for line in path.read_text().splitlines():
            if '=' in line and not line.lstrip().startswith('#'):
                key, value = line.split('=', 1); values[key.strip()] = value.strip().strip('"\'')
    return values

env = env_file()
def secret(name):
    value = os.environ.get(name) or env.get(name)
    if not value: raise SystemExit(f'Configura {name} in .env o nell’ambiente.')
    return value

def call(path, method='GET', payload=None, token=None):
    headers = {'Accept': 'application/json'}; data = None
    if payload is not None: headers['Content-Type'] = 'application/json'; data = json.dumps(payload).encode()
    if token: headers['Authorization'] = f'Bearer {token}'
    req = Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urlopen(req, timeout=30) as response: status, raw = response.status, response.read()
    except HTTPError as error: status, raw = error.code, error.read()
    return status, json.loads(raw) if raw else None

def expect(path, wanted, method='GET', payload=None, token=None):
    status, body = call(path, method, payload, token)
    if status != wanted: raise RuntimeError(f'{method} {path}: atteso {wanted}, ottenuto {status}: {body!r}')
    return body

admin = expect('/api/v1/auth/login', 200, 'POST', {'email': secret('ADMIN_EMAIL'), 'password': secret('ADMIN_PASSWORD')})['accessToken']
stamp = secrets.token_hex(5)
visit = expect('/api/v1/admin/visits', 201, 'POST', {'title': f'Smoke check-in {stamp}', 'description': 'Verifica QR/check-in', 'durationMinutes': 45, 'availableFrom': '2026-01-01T00:00:00Z', 'availableUntil': '2029-01-01T00:00:00Z'}, admin)
def make_slot(days=0):
    local = datetime.now(ZoneInfo('Europe/Rome')) + timedelta(days=days, minutes=15)
    local = local.replace(second=0, microsecond=0)
    return expect('/api/v1/admin/slots', 201, 'POST', {'visitTypeId': visit['id'], 'startsAt': local.astimezone(ZoneInfo('UTC')).isoformat().replace('+00:00', 'Z'), 'capacity': 5}, admin)
password = secrets.token_urlsafe(18) + 'A1!'; email = f'inc04-{stamp}@example.test'
expect('/api/v1/auth/register', 201, 'POST', {'email': email, 'displayName': 'QR Test Visitor', 'password': password})
visitor = expect('/api/v1/auth/login', 200, 'POST', {'email': email, 'password': password})['accessToken']
other_email = f'inc04-other-{stamp}@example.test'
expect('/api/v1/auth/register', 201, 'POST', {'email': other_email, 'displayName': 'Other Visitor', 'password': password})
other = expect('/api/v1/auth/login', 200, 'POST', {'email': other_email, 'password': password})['accessToken']
slot = make_slot()
expect(f"/api/v1/admin/visits/{visit['id']}", 200, 'PATCH', {'status': 'PUBLISHED'}, admin)
booking = expect('/api/v1/me/bookings', 201, 'POST', {'slotId': slot['id'], 'participants': 2}, visitor)
qr = expect(f"/api/v1/me/bookings/{booking['id']}/qr", 200, token=visitor)
assert qr['qrPayload'].startswith(f"MF1.{booking['id']}.") and 'QR Test Visitor' not in qr['qrPayload']
expect(f"/api/v1/me/bookings/{booking['id']}/qr", 404, token=other)
expect('/api/v1/admin/bookings', 403, token=visitor)
expect('/api/v1/admin/qr/resolve', 403, 'POST', {'qrPayload': qr['qrPayload']}, visitor)
expect('/api/v1/admin/qr/resolve', 200, 'POST', {'qrPayload': qr['qrPayload']}, admin)
expect('/api/v1/admin/qr/resolve', 400, 'POST', {'qrPayload': qr['qrPayload'][:-1] + ('A' if qr['qrPayload'][-1] != 'A' else 'B')}, admin)
expect('/api/v1/admin/check-ins', 400, 'POST', {'method': 'QR', 'qrPayload': qr['qrPayload'], 'bookingId': booking['id']}, admin)
records = expect(f"/api/v1/admin/bookings?reference={booking['referenceCode']}", 200, token=admin)
assert records['total'] == 1 and records['items'][0]['id'] == booking['id']
checkin = expect('/api/v1/admin/check-ins', 201, 'POST', {'method': 'QR', 'qrPayload': qr['qrPayload']}, admin)
assert checkin['method'] == 'QR' and checkin['bookingId'] == booking['id']
expect('/api/v1/admin/check-ins', 409, 'POST', {'method': 'QR', 'qrPayload': qr['qrPayload']}, admin)
expect(f"/api/v1/me/bookings/{booking['id']}/qr", 409, token=visitor)
manual_booking = expect('/api/v1/me/bookings', 201, 'POST', {'slotId': slot['id'], 'participants': 1}, visitor)
expect('/api/v1/admin/check-ins', 201, 'POST', {'method': 'MANUAL', 'bookingId': manual_booking['id']}, admin)
concurrent_booking = expect('/api/v1/me/bookings', 201, 'POST', {'slotId': slot['id'], 'participants': 1}, visitor)
concurrent_qr = expect(f"/api/v1/me/bookings/{concurrent_booking['id']}/qr", 200, token=visitor)['qrPayload']
def concurrent_checkin(_): return call('/api/v1/admin/check-ins', 'POST', {'method': 'QR', 'qrPayload': concurrent_qr}, admin)[0]
with ThreadPoolExecutor(max_workers=2) as pool: checkin_statuses = sorted(pool.map(concurrent_checkin, range(2)))
assert checkin_statuses == [201, 409], f'Concorrenza check-in inattesa: {checkin_statuses}'
cancel_slot = make_slot(2); cancel_booking = expect('/api/v1/me/bookings', 201, 'POST', {'slotId': cancel_slot['id'], 'participants': 1}, visitor)
cancel_qr = expect(f"/api/v1/me/bookings/{cancel_booking['id']}/qr", 200, token=visitor)['qrPayload']
cancelled = expect(f"/api/v1/admin/bookings/{cancel_booking['id']}/cancel", 200, 'POST', token=admin)
assert cancelled['status'] == 'CANCELLED' and cancelled['qrAvailable'] is False
expect(f"/api/v1/me/bookings/{cancel_booking['id']}/qr", 409, token=visitor)
expect('/api/v1/admin/qr/resolve', 409, 'POST', {'qrPayload': cancel_qr}, admin)
expect(f"/api/v1/admin/visits/{visit['id']}", 200, 'PATCH', {'status': 'ARCHIVED'}, admin)
print('OK: API-017/018/019/020/025; QR owner/tampering, modalità QR/manuale, doppio ingresso sequenziale e concorrente, annullamento operativo.')
