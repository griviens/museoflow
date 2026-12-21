#!/usr/bin/env python3
"""Smoke test sul solo ingresso HTTP pubblico; eseguire con Compose healthy."""
import json
from urllib.request import urlopen

from test_environment import base_url

base = base_url()

def get(path):
    with urlopen(base + path, timeout=15) as response:
        assert response.status == 200
        return response.read().decode()

assert 'MuseoFlow' in get('/')
assert json.loads(get('/api/v1/health/ready')) == {'status': 'ok'}
assert 'swagger-ui' in get('/api/v1/docs/')
assert 'SwaggerUIBundle' in get('/api/v1/docs/swagger-ui-bundle.js')
assert 'swagger-ui' in get('/api/v1/docs/swagger-ui.css')
api = json.loads(get('/api/v1/docs/openapi.json'))
assert len(api['paths']) == 22
assert len([op for path in api['paths'].values() for op in path.values() if 'operationId' in op]) == 25
assert api['paths']['/health/ready']['get']['operationId'] == 'api022_healthcheck'
print('OK: frontend, readiness PostgreSQL, Swagger UI/assets/JSON via unico origin.')
