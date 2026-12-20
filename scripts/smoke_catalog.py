#!/usr/bin/env python3
"""Smoke test API catalogo via frontend/Compose; ADMIN_EMAIL/ADMIN_PASSWORD da ambiente o .env."""
from datetime import datetime, timedelta
from http.cookiejar import CookieJar
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPCookieProcessor, Request
from zoneinfo import ZoneInfo
import json, os, sys

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000').rstrip('/')

def env_file():
    values = {}
    path = Path(__file__).resolve().parents[1] / '.env'
    if path.exists():
        for line in path.read_text().splitlines():
            if '=' in line and not line.lstrip().startswith('#'):
                key, value = line.split('=', 1)
                values[key.strip()] = value.strip().strip('"\'')
    return values

configured = env_file()
email = os.environ.get('ADMIN_EMAIL') or configured.get('ADMIN_EMAIL')
password = os.environ.get('ADMIN_PASSWORD') or configured.get('ADMIN_PASSWORD')
if not email or not password:
    raise SystemExit('Configura ADMIN_EMAIL e ADMIN_PASSWORD in .env o nell’ambiente.')
opener = build_opener(HTTPCookieProcessor(CookieJar()))

def call(path, method='GET', payload=None, token=None, expected=200):
    headers = {'Accept': 'application/json'}
    data = None
    if payload is not None:
        headers['Content-Type'] = 'application/json'; data = json.dumps(payload).encode()
    if token: headers['Authorization'] = f'Bearer {token}'
    req = Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with opener.open(req, timeout=15) as response:
            status, body = response.status, response.read()
    except HTTPError as error:
        status, body = error.code, error.read()
    if status != expected:
        raise RuntimeError(f'{method} {path}: atteso {expected}, ricevuto {status}: {body[:300]!r}')
    return json.loads(body) if body else None

login = call('/api/v1/auth/login', 'POST', {'email': email, 'password': password})
token = login['accessToken']
stamp = datetime.now().strftime('%Y%m%d%H%M%S')
visit = call('/api/v1/admin/visits', 'POST', {'title': f'Smoke catalogo {stamp}', 'description': 'Test automatico incrementale', 'durationMinutes': 45, 'availableFrom': '2026-01-01T00:00:00Z', 'availableUntil': '2029-01-01T00:00:00Z'}, token, 201)
visit_id = visit['id']
assert visit['status'] == 'DRAFT'
assert all(item['id'] != visit_id for item in call('/api/v1/public/visits')['items'])

rome_start = (datetime.now(ZoneInfo('Europe/Rome')) + timedelta(days=2)).replace(hour=13, minute=0, second=0, microsecond=0)
starts_at = rome_start.astimezone(ZoneInfo('UTC')).isoformat().replace('+00:00', 'Z')
slot = call('/api/v1/admin/slots', 'POST', {'visitTypeId': visit_id, 'startsAt': starts_at, 'capacity': 8}, token, 201)
visit = call(f'/api/v1/admin/visits/{visit_id}', 'PATCH', {'status': 'PUBLISHED'}, token)
assert visit['status'] == 'PUBLISHED'
assert call(f'/api/v1/public/visits/{visit_id}')['id'] == visit_id
assert slot['endsAt'] and slot['reservedSeats'] == 0
day = rome_start.date().isoformat()
listed = call('/api/v1/admin/slots?' + urlencode({'from': day, 'to': day}), token=token)
assert any(item['id'] == slot['id'] for item in listed)
available = call(f'/api/v1/public/visits/{visit_id}/slots?' + urlencode({'date': day, 'participants': 2}))
assert len(available) == 1 and available[0]['remainingSeats'] == 8 and available[0]['isRecommended'] is True
# Both exact boundaries are valid and narrowing the range over an existing slot fails.
call(f'/api/v1/admin/visits/{visit_id}', 'PATCH',
     {'availableFrom': slot['startsAt'], 'availableUntil': slot['endsAt']}, token)
call('/api/v1/admin/slots', 'POST',
     {'visitTypeId': visit_id, 'startsAt': slot['endsAt'], 'capacity': 8}, token, 400)
call(f'/api/v1/admin/visits/{visit_id}', 'PATCH', {'availableUntil': slot['startsAt']}, token, 400)
slot = call(f"/api/v1/admin/slots/{slot['id']}", 'PATCH', {'status': 'CLOSED'}, token)
assert slot['status'] == 'CLOSED'
slot = call(f"/api/v1/admin/slots/{slot['id']}", 'PATCH', {'status': 'OPEN'}, token)
assert slot['status'] == 'OPEN'
slot = call(f"/api/v1/admin/slots/{slot['id']}", 'PATCH', {'status': 'CANCELLED'}, token)
assert slot['status'] == 'CANCELLED'
visit = call(f'/api/v1/admin/visits/{visit_id}', 'PATCH', {'status': 'ARCHIVED'}, token)
assert visit['status'] == 'ARCHIVED'
call(f'/api/v1/public/visits/{visit_id}', expected=404)
print('OK: API-001–003 e API-011–016 percorse via proxy Next/Compose; fixture smoke archiviata.')
