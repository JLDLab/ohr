#!/usr/bin/env node
'use strict';

const { readFileSync } = require('node:fs');
const { validateRecord } = require('./index.js');

const USAGE = 'Usage : ohr-validate <fichier.json>';

function report(errors) {
  if (errors.length === 0) {
    console.log('VALID');
    return 0;
  }
  console.log('INVALID');
  for (const { path, reason } of errors) console.log(`  ${path} : ${reason}`);
  return 1;
}

function main(args) {
  if (args.length !== 1) {
    console.error(USAGE);
    return 2;
  }
  let text;
  try {
    text = readFileSync(args[0], 'utf8');
  } catch (error) {
    console.error(`Lecture impossible de ${args[0]} : ${error.code || error.message}`);
    return 2;
  }
  let record;
  try {
    record = JSON.parse(text.replace(/^﻿/, ''));
  } catch (error) {
    return report([{ path: '/', reason: `JSON illisible : ${error.message}` }]);
  }
  return report(validateRecord(record));
}

process.exitCode = main(process.argv.slice(2));
