'use strict';

const { createHash } = require('node:crypto');
const Ajv2020 = require('ajv/dist/2020').default;
const addFormats = require('ajv-formats').default;
const schemaV01 = require('../schema/ohr-0.1.json');
const schemaV02 = require('../schema/ohr-0.2.json');

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
const VALIDATORS = { '0.1': ajv.compile(schemaV01), '0.2': ajv.compile(schemaV02) };
const VERSIONS = Object.keys(VALIDATORS);
/** Valeurs recommandées de block.auth_scheme : une seule source, les examples du schéma 0.2. */
const RECOMMENDED_AUTH_SCHEMES = schemaV02.properties.block.properties.auth_scheme.examples;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** JSON sans espace, clés triées récursivement. */
function canonicalize(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  if (isObject(value)) {
    const members = Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`);
    return `{${members.join(',')}}`;
  }
  return JSON.stringify(value);
}

/** SHA-256 hexadécimal du record canonique, sans le champ integrity. */
function computeHash(record) {
  const { integrity, ...rest } = record;
  return createHash('sha256').update(canonicalize(rest), 'utf8').digest('hex');
}

const TIMESTAMP =
  /^(\d{4})-(\d\d)-(\d\d)[tT ](\d\d):(\d\d):(\d\d)(?:\.(\d+))?(?:[zZ]|([+-])(\d\d)(?::?(\d\d))?)$/;

/**
 * Compare sans passer par Date.parse, qui tronque à la milliseconde :
 * Postgres fournit des microsecondes, et une inversion de quelques
 * microsecondes reste une inversion.
 */
function parseTimestamp(text) {
  const m = TIMESTAMP.exec(text);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, fraction = '', sign, oh = '0', om = '0'] = m;
  const offset = (sign === '-' ? -1 : 1) * (Number(oh) * 3600 + Number(om) * 60);
  const seconds = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) / 1000 - offset;
  return { seconds, fraction: fraction.replace(/0+$/, '') };
}

function isAfter(a, b) {
  if (a.seconds !== b.seconds) return a.seconds > b.seconds;
  return a.fraction > b.fraction;
}

const TIMELINE_ORDER = ['routed_at', 'handoff_started_at', 'verdict_at'];

function checkTimeline(record) {
  const errors = [];
  const timeline = isObject(record.timeline) ? record.timeline : {};
  let previous = null;
  for (const field of TIMELINE_ORDER) {
    const value = timeline[field];
    const parsed = typeof value === 'string' ? parseTimestamp(value) : null;
    if (!parsed) continue; // déjà signalé par le schéma
    if (previous && isAfter(previous.parsed, parsed)) {
      errors.push({
        path: `/timeline/${field}`,
        reason: `horodatage inversé : ${field} (${value}) précède ${previous.field} (${previous.value})`,
      });
    }
    previous = { field, value, parsed };
  }
  return errors;
}

function checkHash(record) {
  const declared = isObject(record.integrity) ? record.integrity.hash : undefined;
  if (typeof declared !== 'string') return []; // déjà signalé par le schéma
  const computed = computeHash(record);
  if (declared === computed) return [];
  return [
    {
      path: '/integrity/hash',
      reason: `hash incorrect : déclaré ${declared}, recalculé ${computed}`,
    },
  ];
}

function describeSchemaError(error) {
  const { keyword, params, message } = error;
  switch (keyword) {
    case 'additionalProperties':
      return `champ inconnu « ${params.additionalProperty} »`;
    case 'required':
      return `champ requis manquant « ${params.missingProperty} »`;
    case 'const':
      return `valeur attendue : ${JSON.stringify(params.allowedValue)}`;
    case 'enum':
      return `valeur attendue parmi : ${params.allowedValues.join(', ')}`;
    case 'type':
      return `type attendu : ${params.type}`;
    case 'format':
      return `format attendu : ${params.format}`;
    case 'pattern':
      return `valeur non conforme au motif ${params.pattern}`;
    case 'minLength':
      return 'valeur vide';
    case 'maxLength':
      return `texte trop long : ${params.limit} caractères au plus`;
    case 'minProperties':
      return 'objet vide';
    case 'minimum':
    case 'maximum':
      return `valeur hors bornes : ${params.comparison} ${params.limit}`;
    default:
      return message;
  }
}

/**
 * Le schéma est choisi d'après ohr_version. Une version absente ou inconnue
 * est contrôlée contre le schéma 0.1, qui la refuse ; le message cite alors
 * toutes les versions connues.
 */
function checkSchema(record) {
  const version = isObject(record) ? record.ohr_version : undefined;
  const validate = Object.hasOwn(VALIDATORS, version) ? VALIDATORS[version] : VALIDATORS['0.1'];
  if (validate(record)) return [];
  return validate.errors
    .filter((e) => e.keyword !== 'if') // doublon de l'erreur de la branche then/else
    .map((e) => {
      if (e.instancePath === '/ohr_version' && e.keyword === 'const') {
        return {
          path: '/ohr_version',
          reason: `valeur attendue parmi : ${VERSIONS.map((v) => JSON.stringify(v)).join(', ')}`,
        };
      }
      return { path: e.instancePath || '/', reason: describeSchemaError(e) };
    });
}

/** 0.2 : verification.result vaut pass si et seulement si verdict.outcome vaut success. */
function checkVerification(record) {
  if (record.ohr_version !== '0.2' || !isObject(record.verification)) return [];
  const { result } = record.verification;
  const outcome = isObject(record.verdict) ? record.verdict.outcome : undefined;
  const expected = { success: 'pass', failure: 'fail' }[outcome];
  if (!expected || (result !== 'pass' && result !== 'fail')) return []; // déjà signalé par le schéma
  if (result === expected) return [];
  return [
    {
      path: '/verification/result',
      reason: `incohérent avec le verdict : result « ${result} », verdict.outcome « ${outcome} » (attendu « ${expected} »)`,
    },
  ];
}

/** Renvoie la liste des erreurs d'un record déjà parsé ; vide si valide. */
function validateRecord(record) {
  const errors = checkSchema(record);
  if (isObject(record)) {
    errors.push(...checkTimeline(record), ...checkVerification(record), ...checkHash(record));
  }
  return errors;
}

/**
 * Avertissements : ne rendent jamais un record invalide.
 * 0.2 : block.auth_scheme absent du registre des valeurs recommandées.
 */
function warnRecord(record) {
  if (!isObject(record) || record.ohr_version !== '0.2' || !isObject(record.block)) return [];
  const scheme = record.block.auth_scheme;
  if (typeof scheme !== 'string' || scheme === '' || RECOMMENDED_AUTH_SCHEMES.includes(scheme)) {
    return [];
  }
  return [
    {
      path: '/block/auth_scheme',
      reason: `valeur non répertoriée « ${scheme} », conservée telle quelle (valeurs recommandées : ${RECOMMENDED_AUTH_SCHEMES.join(', ')} ; voir docs/registry/schemes.md)`,
    },
  ];
}

module.exports = { canonicalize, computeHash, validateRecord, warnRecord, RECOMMENDED_AUTH_SCHEMES };
