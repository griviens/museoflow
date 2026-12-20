#!/usr/bin/env python3
"""E2E smoke Identity attraverso il solo ingresso HTTP Compose."""
import json
import secrets
import sys
from concurrent.futures import ThreadPoolExecutor
import urllib.error
import urllib.request
from pathlib import Path

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3000'
origin = base.rstrip('/').replace('127.0.0.1', 'localhost')
email = f"bootstrap-{secrets.token_hex(6)}@example.test"
password = 'MuseoFlow-Test-' + secrets.token_urlsafe(16)

def call(path, method='GET', body=None, cookie=None, headers=None):
    outgoing = {'Accept': 'application/json', **(headers or {})}
    data = None
    if body is not None:
        outgoing['Content-Type'] = 'application/json'
        data = json.dumps(body).encode()
    if cookie:
        outgoing['Cookie'] = cookie
    req = urllib.request.Request(base + path, data=data, method=method, headers=outgoing)
    try:
        response = urllib.request.urlopen(req, timeout=20)
    except urllib.error.HTTPError as error:
        response = error
    payload = response.read()
    parsed = json.loads(payload) if payload else None
    set_cookie = response.headers.get('Set-Cookie', '')
    return response.status, parsed, set_cookie

def require(actual, expected, label):
    assert actual == expected, f'{label}: atteso HTTP {expected}, ricevuto {actual}'

status, profile, cookie = call('/api/v1/auth/register', 'POST', {'email': email, 'displayName': 'Identity Smoke', 'password': password})
require(status, 201, 'registrazione')
assert profile['role'] == 'VISITOR' and not cookie, 'registrazione deve creare VISITOR senza login automatico'
status, duplicate, _ = call('/api/v1/auth/register', 'POST', {'email': email.upper(), 'displayName': 'Duplicate', 'password': password})
require(status, 409, 'email duplicata')
status, _, _ = call('/api/v1/auth/register', 'POST', {'email': 'invalid', 'displayName': 'A', 'password': 'short'})
require(status, 400, 'validazione registrazione')
status, auth, first_cookie = call('/api/v1/auth/login', 'POST', {'email': email, 'password': password})
require(status, 200, 'login')
assert auth['expiresIn'] == 900 and auth['tokenType'] == 'Bearer'
assert 'HttpOnly' in first_cookie and 'SameSite=Lax' in first_cookie and 'Path=/api/v1/auth' in first_cookie
if base.startswith('https://'):
    assert 'secure' in {attribute.strip().lower() for attribute in first_cookie.split(';')[1:]}
first_cookie = first_cookie.split(';', 1)[0]
status, me, _ = call('/api/v1/auth/me', headers={'Authorization': f"Bearer {auth['accessToken']}"})
require(status, 200, 'profilo autenticato')
assert me['id'] == profile['id']
status, rotated, second_cookie = call('/api/v1/auth/refresh', 'POST', cookie=first_cookie, headers={'Origin': origin})
require(status, 200, 'refresh')
second_cookie = second_cookie.split(';', 1)[0]
assert rotated['accessToken'] != auth['accessToken'] and second_cookie != first_cookie
status, _, _ = call('/api/v1/auth/refresh', 'POST', cookie=first_cookie, headers={'Origin': origin})
require(status, 401, 'rilevamento riuso token ruotato')
status, _, _ = call('/api/v1/auth/refresh', 'POST', cookie=second_cookie, headers={'Origin': origin})
require(status, 401, 'revoca sessione dopo riuso')
status, auth, latest_cookie = call('/api/v1/auth/login', 'POST', {'email': email, 'password': password})
require(status, 200, 'secondo login')
latest_cookie = latest_cookie.split(';', 1)[0]
status, _, cleared = call('/api/v1/auth/logout', 'POST', cookie=latest_cookie, headers={'Origin': origin})
require(status, 204, 'logout')
assert 'Max-Age=0' in cleared or 'Expires=' in cleared
status, _, _ = call('/api/v1/auth/refresh', 'POST', cookie=latest_cookie, headers={'Origin': origin})
require(status, 401, 'refresh dopo logout')
status, auth, race_cookie = call('/api/v1/auth/login', 'POST', {'email': email, 'password': password})
require(status, 200, 'login test concorrenza')
race_cookie = race_cookie.split(';', 1)[0]
with ThreadPoolExecutor(max_workers=2) as pool:
    race = list(pool.map(lambda _: call('/api/v1/auth/refresh', 'POST', cookie=race_cookie, headers={'Origin': origin})[0], range(2)))
assert sorted(race) == [200, 401], f'rotazione concorrente non atomica: {race}'
status, _, _ = call('/api/v1/auth/refresh', 'POST', cookie=latest_cookie)
require(status, 403, 'Origin mancante')
status, _, _ = call('/api/v1/auth/me')
require(status, 401, 'JWT assente')
with urllib.request.urlopen(base + '/api/v1/docs/openapi.json', timeout=15) as response:
    live = json.loads(response.read())
baseline = json.loads(Path(__file__).resolve().parents[1].joinpath('docs/api/openapi.json').read_text())
for path, method, operation_id in [('/auth/register', 'post', 'api027_registrazione_visitatore'), ('/auth/login', 'post', 'api007_accesso'), ('/auth/refresh', 'post', 'api008_rinnovo_jwt'), ('/auth/logout', 'post', 'api009_logout'), ('/auth/me', 'get', 'api010_profilo_autenticato')]:
    actual = live['paths'][path][method]
    expected = baseline['paths'][path][method]
    assert actual['operationId'] == expected['operationId'] == operation_id
    assert sorted(actual['responses']) == sorted(expected['responses']), path
assert live['paths']['/auth/register']['post']['requestBody']['content']['application/json']['schema']['$ref'] == '#/components/schemas/RegisterRequest'
assert live['paths']['/auth/login']['post']['responses']['200']['content']['application/json']['schema']['$ref'] == '#/components/schemas/AuthResponse'
assert live['paths']['/auth/me']['get']['responses']['200']['content']['application/json']['schema']['$ref'] == '#/components/schemas/UserProfile'
assert live['paths']['/auth/refresh']['post']['security'] == [{'refreshCookie': []}]
assert live['paths']['/auth/me']['get']['security'] == [{'bearerAuth': []}]
print('OK: registrazione, duplicati/validazione, login, profilo, rotazione, riuso/revoca, logout, Origin, contratto Swagger e refresh concorrenti via Compose.')
