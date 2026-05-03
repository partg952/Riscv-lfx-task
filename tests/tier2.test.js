import fs from 'fs';
import os from 'os';
import path from 'path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanName,
  jsonTagToNames,
  scanManual,
  compareExtensions,
} from '../tiers/tier2.js';

test('cleanName normalizes extension names into a comparable form', () => {
  assert.equal(cleanName('rv64i'), 'RV64I');
  assert.equal(cleanName('zba'), 'Zba');
  assert.equal(cleanName('svinval'), 'Svinval');
  assert.equal(cleanName('m'), 'M');
});

test('jsonTagToNames converts JSON tags to manual-style names', () => {
  assert.deepEqual(jsonTagToNames('rv_zba'), ['Zba']);
  assert.deepEqual(jsonTagToNames('rv64_i'), ['RV64I']);
  assert.deepEqual(jsonTagToNames('rv_zabha_zacas'), ['Zabha', 'Zacas']);
});

test('scanManual finds extension names in adoc files', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'riscv-manual-'));

  fs.writeFileSync(path.join(tempDir, 'zba.adoc'), 'Zba chapter\n');
  fs.writeFileSync(
    path.join(tempDir, 'intro.adoc'),
    'Uses ext:zicsr[] and the M extension and RV32I.\n',
  );

  const found = scanManual(tempDir);

  assert.equal(found.has('Zba'), true);
  assert.equal(found.has('Zicsr'), true);
  assert.equal(found.has('M'), true);
  assert.equal(found.has('RV32I'), true);
});

test('compareExtensions reports matches and mismatches after normalization', () => {
  const result = compareExtensions(
    {
      rv_zba: ['sh1add'],
      rv64_i: ['addiw'],
      rv_zbb: ['andn'],
    },
    new Set(['Zba', 'RV64I', 'M']),
  );

  assert.deepEqual(result.matched, ['RV64I', 'Zba']);
  assert.deepEqual(result.jsonOnly, ['Zbb']);
  assert.deepEqual(result.manualOnly, ['M']);
  assert.deepEqual(result.jsonNameToTags, {
    RV64I: ['rv64_i'],
    Zba: ['rv_zba'],
    Zbb: ['rv_zbb'],
  });
});
