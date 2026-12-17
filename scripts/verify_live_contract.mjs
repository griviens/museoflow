import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const baseUrl = (process.env.BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const require = createRequire(join(root, 'backend/package.json'));
const yaml = require('js-yaml');
const sourceYaml = await readFile(join(root, 'docs/api/openapi.yaml'), 'utf8');
const staticYaml = yaml.load(sourceYaml);
const staticJson = JSON.parse(await readFile(join(root, 'docs/api/openapi.json'), 'utf8'));
assert.deepStrictEqual(staticYaml, staticJson, 'openapi.yaml e openapi.json devono descrivere lo stesso contratto');

const response = await fetch(`${baseUrl}/api/v1/docs/openapi.json`);
assert.equal(response.status, 200, `Swagger live non raggiungibile: HTTP ${response.status}`);
const live = await response.json();
assert.equal(live.info.version, staticJson.info.version, 'Versione API live diversa dalla baseline');
assert.deepStrictEqual(live.servers?.map(({ url }) => url), staticJson.servers?.map(({ url }) => url));

const operationMethods = new Set(['get', 'post', 'patch', 'put', 'delete']);
function resolvePointer(document, ref) {
  assert.ok(ref.startsWith('#/'), `Riferimento esterno inatteso ${ref}`);
  return ref.slice(2).split('/').reduce((value, part) => value?.[part.replaceAll('~1', '/').replaceAll('~0', '~')], document);
}
function dereferenceResponse(document, value) {
  let current = value;
  while (current?.$ref) current = resolvePointer(document, current.$ref);
  return current;
}
function normalizeSchema(document, schema, seen = new Set()) {
  if (!schema) return null;
  if (schema.$ref) {
    if (seen.has(schema.$ref)) return { $ref: schema.$ref };
    return normalizeSchema(document, resolvePointer(document, schema.$ref), new Set([...seen, schema.$ref]));
  }
  const result = {};
  for (const key of ['type', 'format', 'minimum', 'maximum', 'minLength', 'maxLength', 'pattern', 'enum', 'nullable', 'additionalProperties']) {
    if (schema[key] !== undefined) result[key] = key === 'enum' && Array.isArray(schema[key]) ? [...schema[key]].sort() : schema[key];
  }
  if (schema.required) result.required = [...schema.required].sort();
  if (schema.items) result.items = normalizeSchema(document, schema.items, seen);
  for (const union of ['oneOf', 'anyOf', 'allOf']) {
    if (schema[union]) result[union] = schema[union].map((item) => normalizeSchema(document, item, seen));
  }
  if (schema.properties) result.properties = Object.fromEntries(Object.entries(schema.properties).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => [key, normalizeSchema(document, value, seen)]));
  return result;
}
function normalizeParameter(document, parameter) {
  return {
    in: parameter.in,
    name: parameter.name,
    required: parameter.required ?? false,
    schema: normalizeSchema(document, parameter.schema),
  };
}
function operationMap(document) {
  const operations = new Map();
  for (const [path, methods] of Object.entries(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(methods)) {
      if (operationMethods.has(method)) operations.set(`${method.toUpperCase()} ${path}`, operation);
    }
  }
  return operations;
}

const expected = operationMap(staticJson);
const actual = operationMap(live);
assert.equal(expected.size, 25, `Baseline operazioni attive attese 25, trovate ${expected.size}`);
assert.equal(actual.size, expected.size, `Swagger live espone ${actual.size} operazioni anziché ${expected.size}`);
assert.deepStrictEqual([...actual.keys()].sort(), [...expected.keys()].sort(), 'Route o metodi live divergenti dalla baseline');
let checked = 0;
for (const [key, expectedOperation] of expected) {
  const actualOperation = actual.get(key);
  assert.equal(actualOperation.operationId, expectedOperation.operationId, `${key} operationId`);
  assert.ok(!/^api00[56]_/.test(actualOperation.operationId), `${key} reintroduce API ritirata`);
  assert.deepStrictEqual(actualOperation.security ?? [], expectedOperation.security ?? [], `${key} sicurezza`);

  const expectedParams = (expectedOperation.parameters ?? []).map((p) => normalizeParameter(staticJson, p)).sort((a, b) => `${a.in}:${a.name}`.localeCompare(`${b.in}:${b.name}`));
  const actualParams = (actualOperation.parameters ?? []).map((p) => normalizeParameter(live, p)).sort((a, b) => `${a.in}:${a.name}`.localeCompare(`${b.in}:${b.name}`));
  assert.deepStrictEqual(actualParams, expectedParams, `${key} parametri`);

  const expectedBody = expectedOperation.requestBody;
  const actualBody = actualOperation.requestBody;
  assert.equal(Boolean(actualBody), Boolean(expectedBody), `${key} presenza requestBody`);
  if (expectedBody) {
    assert.equal(actualBody.required ?? false, expectedBody.required ?? false, `${key} requestBody.required`);
    const expectedContent = expectedBody.content ?? {};
    const actualContent = actualBody.content ?? {};
    assert.deepStrictEqual(Object.keys(actualContent).sort(), Object.keys(expectedContent).sort(), `${key} media request`);
    for (const mediaType of Object.keys(expectedContent)) {
      assert.deepStrictEqual(normalizeSchema(live, actualContent[mediaType].schema), normalizeSchema(staticJson, expectedContent[mediaType].schema), `${key} schema request ${mediaType}`);
    }
  }

  assert.deepStrictEqual(Object.keys(actualOperation.responses).sort(), Object.keys(expectedOperation.responses).sort(), `${key} status code`);
  for (const [status, expectedValue] of Object.entries(expectedOperation.responses)) {
    const expectedResponse = dereferenceResponse(staticJson, expectedValue);
    const actualResponse = dereferenceResponse(live, actualOperation.responses[status]);
    assert.deepStrictEqual(Object.keys(actualResponse.headers ?? {}).sort(), Object.keys(expectedResponse.headers ?? {}).sort(), `${key} header ${status}`);
    const expectedContent = expectedResponse.content ?? {};
    const actualContent = actualResponse.content ?? {};
    assert.deepStrictEqual(Object.keys(actualContent).sort(), Object.keys(expectedContent).sort(), `${key} media response ${status}`);
    for (const mediaType of Object.keys(expectedContent)) {
      assert.deepStrictEqual(normalizeSchema(live, actualContent[mediaType].schema), normalizeSchema(staticJson, expectedContent[mediaType].schema), `${key} schema response ${status}/${mediaType}`);
    }
  }
  checked += 1;
}
console.log(`OK: YAML/JSON coerenti; ${checked} operazioni Swagger live conformi per route, ID, parametri, DTO, status, response e sicurezza.`);
