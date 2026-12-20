#!/usr/bin/env python3
"""Verifica strutturale della documentazione iniziale MuseoFlow (stdlib only)."""
from pathlib import Path
import json, csv
ROOT = Path(__file__).resolve().parents[1]
api = json.loads((ROOT / 'docs/api/openapi.json').read_text(encoding='utf-8'))
operations = {}
for path, definition in api['paths'].items():
    for method, operation in definition.items():
        if method.lower() in ('get','post','patch','put','delete'):
            opid = operation.get('operationId')
            assert opid and opid not in operations, f'operationId mancante/duplicato: {path} {method}'
            assert operation.get('responses'), f'Response assente: {opid}'
            operations[opid] = (path, method.upper())
assert len(operations) == 25, f'Attese 25 operazioni, trovate {len(operations)}'
# The approved OpenAPI is the inventory. Check stable IDs directly.
expected_ids = {f'api{i:03d}' for i in range(1, 28) if i not in (5, 6)}
actual_ids = {operation_id.split('_', 1)[0].lower() for operation_id in operations}
assert actual_ids == expected_ids, 'Identificativi API inattesi'
by_id = {operation.get('summary', '').split(' · ')[0]: operation for path in api['paths'].values() for operation in path.values() if isinstance(operation, dict) and operation.get('operationId')}
for api_id, expected_roles in {
    'API-011': ['OPERATOR', 'ADMIN'], 'API-012': ['ADMIN'], 'API-013': ['ADMIN'],
    'API-014': ['OPERATOR', 'ADMIN'], 'API-015': ['ADMIN'], 'API-016': ['ADMIN'],
    'API-017': ['OPERATOR', 'ADMIN'], 'API-018': ['OPERATOR', 'ADMIN'],
    'API-019': ['OPERATOR', 'ADMIN'], 'API-020': ['OPERATOR', 'ADMIN'], 'API-021': ['ADMIN'],
}.items():
    assert by_id.get(api_id, {}).get('x-required-roles') == expected_roles, f'Ruoli OpenAPI incongruenti: {api_id}'
assert api['openapi'] == '3.0.3', 'Versione OpenAPI inattesa'
assert api['info']['version'] == '1.5.2', 'Versione API inattesa'
known = set(api.get('components', {}).get('schemas', {}))
def walk(obj):
    if isinstance(obj, dict):
        if '$ref' in obj and obj['$ref'].startswith('#/components/schemas/'):
            name = obj['$ref'].split('/')[-1]
            assert name in known, f'Schema OpenAPI non risolto: {name}'
        for val in obj.values(): walk(val)
    elif isinstance(obj, list):
        for val in obj:walk(val)
walk(api)
with (ROOT/'docs/traceability.csv').open(encoding='utf-8-sig', newline='') as f:
    trace = list(csv.DictReader(f))
assert {r['use_case'] for r in trace} == {f'UC-{i:02d}' for i in range(1,10)}, 'Tracciabilità UC incompleta'
for name in ['docs/specs/MuseoFlow_Analisi_Funzionale_v1.7.docx','docs/specs/MuseoFlow_Progettazione_Tecnica_v2.0.docx','docs/database/schema.reference.sql','AGENTS.md']:
    assert (ROOT/name).is_file(), f'File mancante: {name}'
print('OK: 25 operazioni univoche, riferimenti agli schemi, ID stabili, 9 UC e baseline presenti.')
