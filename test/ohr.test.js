'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');

const {
  canonicalize,
  computeHash,
  validateRecord,
  warnRecord,
  RECOMMENDED_AUTH_SCHEMES,
} = require('../validate/index.js');
const schema = require('../schema/ohr-0.1.json');
const schemaV02 = require('../schema/ohr-0.2.json');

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

const propertyNames = (root) => {
  const names = [];
  (function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node && typeof node === 'object') {
      if (node.properties) names.push(...Object.keys(node.properties));
      Object.values(node).forEach(walk);
    }
  })(root);
  return names;
};

test('schéma : aucune propriété de score ou de contact', () => {
  const forbidden = /score|rating|rank|note|grade|contact|email|phone|mail|tel/i;
  for (const s of [schema, schemaV02]) {
    const names = propertyNames(s);
    assert.ok(names.includes('record_id'));
    assert.deepEqual(names.filter((n) => forbidden.test(n)), []);
  }
});

test('schéma 0.2 : aucune propriété pouvant porter une donnée client', () => {
  const names = propertyNames(schemaV02);
  assert.ok(names.includes('verification'));
  // Par segment : operator_accountable n'est pas un identifiant de compte.
  const forbidden =
    /^(url|uri|href|link|host|hostname|domain|path|endpoint|account|tenant|client|customer|secret|token|key|header|headers|body|password)s?$/i;
  assert.deepEqual(names.filter((n) => n.split('_').some((seg) => forbidden.test(seg))), []);
});

test('schéma 0.1 : verification reste un champ inconnu', () => {
  const record = load('valid-success.json');
  record.verification = clone(load('valid-0.2-success.json').verification);
  assert.ok(validateRecord(rehash(record)).some((e) => /« verification »/.test(e.reason)));
});

test('version : inconnue ou absente, refusée avec les versions connues', () => {
  const unknown = load('valid-0.2-success.json');
  unknown.ohr_version = '0.3';
  const errors = validateRecord(rehash(unknown));
  assert.ok(errors.some((e) => e.path === '/ohr_version' && /"0\.1", "0\.2"/.test(e.reason)));

  const missing = load('valid-success.json');
  delete missing.ohr_version;
  assert.ok(validateRecord(rehash(missing)).some((e) => /« ohr_version »/.test(e.reason)));
});

const v02 = (mutate) => {
  const record = load('valid-0.2-success.json');
  mutate(record);
  return validateRecord(rehash(record));
};

test('0.2 : method inconnue refusée', () => {
  const errors = v02((r) => (r.verification.method = 'specialist_replay'));
  assert.ok(errors.some((e) => e.path === '/verification/method'));
});

test('0.2 : result incohérent avec le verdict, dans les deux sens', () => {
  const passOnFailure = load('valid-0.2-success.json');
  passOnFailure.verdict.outcome = 'failure';
  const errors = validateRecord(rehash(passOnFailure));
  assert.equal(errors.length, 1);
  assert.equal(errors[0].path, '/verification/result');

  const failOnSuccess = v02((r) => (r.verification.result = 'fail'));
  assert.equal(failOnSuccess.length, 1);
  assert.equal(failOnSuccess[0].path, '/verification/result');
});

test('0.2 : champ inconnu refusé, dans verification et dans criterion', () => {
  const inBlock = v02((r) => (r.verification.evidence_url = 'x'));
  assert.ok(inBlock.some((e) => e.path === '/verification' && /« evidence_url »/.test(e.reason)));
  const inCriterion = v02((r) => (r.verification.criterion.target = 'x'));
  assert.ok(inCriterion.some((e) => e.path === '/verification/criterion'));
  const atRoot = v02((r) => (r.unexpected_field = true));
  assert.ok(atRoot.some((e) => /« unexpected_field »/.test(e.reason)));
});

test('0.2 : statement limité à 280 caractères', () => {
  assert.deepEqual(v02((r) => (r.verification.criterion.statement = 'é'.repeat(280))), []);
  const errors = v02((r) => (r.verification.criterion.statement = 'é'.repeat(281)));
  assert.ok(errors.some((e) => e.path === '/verification/criterion/statement'));
  assert.ok(v02((r) => (r.verification.criterion.statement = '')).length > 0);
});

test('0.2 : checked_at mal formé refusé', () => {
  for (const bad of ['2026-01-01T10:55:00', '2026-01-01', 'hier', '2026-13-01T10:55:00Z', 1767264900]) {
    const errors = v02((r) => (r.verification.checked_at = bad));
    assert.ok(errors.some((e) => e.path === '/verification/checked_at'), String(bad));
  }
});

test('0.2 : champs requis du bloc', () => {
  for (const field of ['criterion', 'method', 'checked_at', 'result']) {
    const errors = v02((r) => delete r.verification[field]);
    assert.ok(errors.some((e) => e.reason.includes(`« ${field} »`)), field);
  }
  for (const field of ['type', 'statement']) {
    const errors = v02((r) => delete r.verification.criterion[field]);
    assert.ok(errors.some((e) => e.reason.includes(`« ${field} »`)), field);
  }
});

test('0.2 : types des champs optionnels', () => {
  assert.ok(v02((r) => (r.verification.observed_status = '200')).length > 0);
  assert.ok(v02((r) => (r.verification.observed_status = 200.5)).length > 0);
  assert.ok(v02((r) => (r.verification.observed_status = 42)).length > 0);
  assert.ok(v02((r) => (r.verification.failure_signature_hash = 'ABC')).length > 0);
  assert.ok(v02((r) => (r.verification.failure_signature_hash = 'F'.repeat(64))).length > 0);
  assert.deepEqual(v02((r) => delete r.verification.observed_status), []);
  for (const type of ['http_2xx_no_429', 'schema_valid', 'test_exit_0', 'other']) {
    assert.deepEqual(v02((r) => (r.verification.criterion.type = type)), [], type);
  }
  assert.ok(v02((r) => (r.verification.criterion.type = 'file_hash')).length > 0);
});

test('0.2 block : auth_scheme en texte libre, avertissement sans rejet', () => {
  const known = load('valid-0.2-block.json');
  assert.deepEqual(validateRecord(known), []);
  assert.deepEqual(warnRecord(known), []);
  assert.deepEqual(RECOMMENDED_AUTH_SCHEMES, ['oauth2', 'api_key', 'hmac', 'jwt', 'mtls', 'other']);

  const unknown = load('valid-0.2-block.json');
  unknown.block.auth_scheme = 'aws_sigv4';
  rehash(unknown);
  assert.deepEqual(validateRecord(unknown), []);
  const warnings = warnRecord(unknown);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].path, '/block/auth_scheme');
  assert.match(warnings[0].reason, /« aws_sigv4 »/);

  const empty = load('valid-0.2-block.json');
  empty.block.auth_scheme = '';
  assert.ok(validateRecord(rehash(empty)).some((e) => e.path === '/block/auth_scheme'));
});

const withScheme = (scheme) => {
  const record = load('valid-0.2-block.json');
  record.block.auth_scheme = scheme;
  return validateRecord(rehash(record));
};

test('0.2 block : auth_scheme, une URL est refusée', () => {
  for (const url of ['https://login.example.com/oauth2', 'login.example.com', 'oauth2:']) {
    const errors = withScheme(url);
    assert.ok(errors.some((e) => e.path === '/block/auth_scheme' && /motif/.test(e.reason)), url);
  }
});

test('0.2 block : auth_scheme, une chaîne longue est refusée', () => {
  assert.deepEqual(withScheme('a'.repeat(32)), []);
  const errors = withScheme('a'.repeat(33));
  assert.ok(errors.some((e) => e.path === '/block/auth_scheme' && /motif/.test(e.reason)));
  for (const bad of ['OAuth2', 'bearer abc', 'Bearer eyJhbGciOiJIUzI1NiJ9.e30.x']) {
    assert.ok(withScheme(bad).some((e) => e.path === '/block/auth_scheme'), bad);
  }
  for (const value of RECOMMENDED_AUTH_SCHEMES) assert.deepEqual(withScheme(value), [], value);
});

test('0.2 block : CLI, valeur inconnue → VALID, code 0, avertissement sur stderr', () => {
  const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
  const os = require('node:os');
  const dir = mkdtempSync(path.join(os.tmpdir(), 'ohr-'));
  try {
    const record = load('valid-0.2-block.json');
    record.block.auth_scheme = 'aws_sigv4';
    const file = path.join(dir, 'record.json');
    writeFileSync(file, JSON.stringify(rehash(record)));
    const result = cli(file);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(result.stdout, 'VALID\n');
    assert.match(result.stderr, /^AVERTISSEMENT {2}\/block\/auth_scheme : valeur non répertoriée « aws_sigv4 »/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('0.2 block : champs hors du format refusés, objet vide refusé', () => {
  for (const field of ['issuer', 'error_code', 'requested_scope', 'token']) {
    const record = load('valid-0.2-block.json');
    record.block[field] = field === 'requested_scope' ? ['x'] : 'x';
    const errors = validateRecord(rehash(record));
    assert.ok(errors.some((e) => e.path === '/block' && e.reason.includes(`« ${field} »`)), field);
  }
  const empty = load('valid-0.2-block.json');
  empty.block = {};
  assert.ok(validateRecord(rehash(empty)).some((e) => e.path === '/block'));

  const badSource = load('valid-0.2-block.json');
  badSource.block.error_source = 'log';
  assert.ok(validateRecord(rehash(badSource)).some((e) => e.path === '/block/error_source'));

  const badTime = load('valid-0.2-block.json');
  badTime.block.observed_at = '2026-01-01T09:58:00';
  assert.ok(validateRecord(rehash(badTime)).some((e) => e.path === '/block/observed_at'));
});

test('0.1 : block reste un champ inconnu, sans avertissement', () => {
  const record = load('valid-success.json');
  record.block = { auth_scheme: 'aws_sigv4' };
  assert.ok(validateRecord(rehash(record)).some((e) => /« block »/.test(e.reason)));
  assert.deepEqual(warnRecord(record), []);
});

test('0.2 : le bloc entre dans le hash', () => {
  const record = load('valid-0.2-success.json');
  record.verification.method = 'issuer_replay';
  const errors = validateRecord(record);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].path, '/integrity/hash');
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
  'valid-0.2-success.json': { status: 0, output: /^VALID\n$/ },
  'valid-0.2-failure.json': { status: 0, output: /^VALID\n$/ },
  'valid-0.2-no-verification.json': { status: 0, output: /^VALID\n$/ },
  'valid-0.2-block.json': { status: 0, output: /^VALID\n$/ },
  'invalid-0.2-inconsistent-result.json': {
    status: 1,
    output: /^INVALID\n {2}\/verification\/result : incohérent avec le verdict : [^\n]+\n$/,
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
