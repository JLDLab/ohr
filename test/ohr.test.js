'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');

const { canonicalize, computeHash, validateRecord } = require('../validate/index.js');
const schema = require('../schema/ohr-0.1.json');

const CLI = path.join(__dirname, '..', 'validate', 'cli.js');
const FIXTURES = path.join(__dirname, 'fixtures');
const TEST_ISSUER = 'TEST FIXTURE — not a real handoff';

const load = (name) => JSON.parse(readFileSync(path.join(FIXTURES, name), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const rehash = (record) => {
  record.integrity.hash = computeHash(record);
  return record;
};
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });

test('schéma : le préfixe test- et le nom de fixture vont ensemble', () => {
  const realLooking = load('valid-success.json');
  realLooking.record_id = realLooking.record_id.replace(/^test-/, '');
  rehash(realLooking);
  assert.ok(validateRecord(realLooking).some((e) => e.path === '/issuer/name'));

  const disguised = load('valid-success.json');
  disguised.issuer.name = 'Émetteur quelconque';
  rehash(disguised);
  assert.ok(validateRecord(disguised).some((e) => e.path === '/issuer/name'));
});

test('schéma : aucune propriété de score ou de contact', () => {
  const names = [];
  (function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node && typeof node === 'object') {
      if (node.properties) names.push(...Object.keys(node.properties));
      Object.values(node).forEach(walk);
    }
  })(schema);
  assert.ok(names.includes('record_id'));
  const forbidden = /score|rating|rank|note|grade|contact|email|phone|mail|tel/i;
  assert.deepEqual(names.filter((n) => forbidden.test(n)), []);
});

test('schéma : pas de score ajouté, identifiant courriel refusé', () => {
  const withScore = rehash(Object.assign(load('valid-success.json'), { score: 5 }));
  assert.ok(validateRecord(withScore).some((e) => /« score »/.test(e.reason)));

  const withEmail = load('valid-success.json');
  withEmail.requester_agent.id = 'agent@example.org';
  assert.ok(validateRecord(rehash(withEmail)).some((e) => e.path === '/requester_agent/id'));
});

test('schéma : outcome pending refusé', () => {
  const record = load('valid-success.json');
  record.verdict.outcome = 'pending';
  assert.ok(validateRecord(rehash(record)).some((e) => e.path === '/verdict/outcome'));
});

test('hash : forme canonique et valeur de référence indépendante', () => {
  assert.equal(
    canonicalize({ b: [{ d: 1, c: 'é' }], a: true }),
    '{"a":true,"b":[{"c":"é","d":1}]}',
  );
  const record = { z: 'é', a: { y: 1, x: null }, integrity: { hash: 'ignoré' } };
  const expected = createHash('sha256')
    .update(Buffer.from('{"a":{"x":null,"y":1},"z":"é"}', 'utf8'))
    .digest('hex');
  assert.equal(computeHash(record), expected);
});

test('hash : indépendant de l\'ordre des clés du fichier', () => {
  const record = load('valid-success.json');
  const reversed = Object.fromEntries(Object.entries(record).reverse());
  assert.deepEqual(validateRecord(reversed), []);
});

test('hash : toute modification du contenu est détectée', () => {
  const record = load('valid-failure.json');
  record.verdict.outcome = 'success';
  const errors = validateRecord(record);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].path, '/integrity/hash');
});

test('horodatages : égalité admise', () => {
  const record = load('valid-success.json');
  const { routed_at: t } = record.timeline;
  record.timeline.handoff_started_at = t;
  record.timeline.verdict_at = t;
  assert.deepEqual(validateRecord(rehash(record)), []);
});

test('horodatages : inversion de quelques microsecondes détectée', () => {
  const record = load('valid-success.json');
  record.timeline.routed_at = '2026-01-01T10:00:00.000002+00:00';
  record.timeline.handoff_started_at = '2026-01-01T10:00:00.000001+00:00';
  record.timeline.verdict_at = '2026-01-01T11:00:00+00:00';
  const errors = validateRecord(rehash(record));
  assert.equal(errors.length, 1);
  assert.equal(errors[0].path, '/timeline/handoff_started_at');
});

test('horodatages : les fuseaux sont pris en compte', () => {
  const ok = load('valid-success.json');
  ok.timeline.routed_at = '2026-01-01T12:00:00+02:00'; // 10:00Z
  ok.timeline.handoff_started_at = '2026-01-01T10:30:00Z';
  ok.timeline.verdict_at = '2026-01-01T06:00:00-05:00'; // 11:00Z
  assert.deepEqual(validateRecord(rehash(ok)), []);

  const inverted = load('valid-success.json');
  inverted.timeline.routed_at = '2026-01-01T11:00:00Z';
  inverted.timeline.handoff_started_at = '2026-01-01T12:00:00+02:00'; // 10:00Z
  inverted.timeline.verdict_at = '2026-01-01T12:00:00Z';
  assert.equal(validateRecord(rehash(inverted))[0].path, '/timeline/handoff_started_at');
});

test('horodatages : sans fuseau, refusé', () => {
  const record = load('valid-success.json');
  record.timeline.verdict_at = '2026-01-01T11:00:00';
  assert.ok(validateRecord(rehash(record)).some((e) => e.path === '/timeline/verdict_at'));
});

test('robustesse : entrées non conformes, sans exception', () => {
  for (const input of [null, 1, 'x', [], {}, { integrity: 1, timeline: 2 }]) {
    assert.ok(validateRecord(clone(input)).length > 0);
  }
});

const EXPECTED = {
  'valid-success.json': { status: 0, output: /^VALID\n$/ },
  'valid-failure.json': { status: 0, output: /^VALID\n$/ },
  'invalid-unknown-field.json': {
    status: 1,
    output: /^INVALID\n {2}\/ : champ inconnu « unexpected_field »\n$/,
  },
  'invalid-inverted-timestamps.json': {
    status: 1,
    output: /^INVALID\n {2}\/timeline\/handoff_started_at : horodatage inversé : [^\n]+\n$/,
  },
  'invalid-wrong-hash.json': {
    status: 1,
    output: /^INVALID\n {2}\/integrity\/hash : hash incorrect : [^\n]+\n$/,
  },
};

test('fixtures : chaque fichier a un résultat attendu', () => {
  const files = readdirSync(FIXTURES).filter((f) => f.endsWith('.json')).sort();
  assert.deepEqual(files, Object.keys(EXPECTED).sort());
});

for (const [name, expected] of Object.entries(EXPECTED)) {
  test(`CLI : ${name}, moins d'une seconde`, () => {
    const start = process.hrtime.bigint();
    const result = cli(path.join(FIXTURES, name));
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
    assert.equal(result.status, expected.status, result.stdout + result.stderr);
    assert.match(result.stdout, expected.output);
    assert.ok(elapsedMs < 1000, `${elapsedMs} ms`);
  });

  test(`fixture ${name} : marquée comme fixture`, () => {
    const record = load(name);
    assert.match(record.record_id, /^test-/);
    assert.equal(record.issuer.name, TEST_ISSUER);
  });
}

test('CLI : sans argument, usage et code 2', () => {
  const result = cli();
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage/);
});

test('CLI : fichier absent, code 2', () => {
  const result = cli(path.join(FIXTURES, 'absent.json'));
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
});

test('CLI : JSON illisible, INVALID', () => {
  const result = cli(path.join(__dirname, 'ohr.test.js'));
  assert.equal(result.status, 1);
  assert.match(result.stdout, /^INVALID\n {2}\/ : JSON illisible/);
});
