import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeTier1,
  buildSharedExtensionGraph,
  buildGraphHtml,
} from '../tiers/tier1.js';

test('analyzeTier1 groups instructions by extension and finds shared instructions', () => {
  const instrDict = {
    add: { extension: ['rv_i'] },
    sub: { extension: ['rv_i', 'rv_zbb'] },
    andn: { extension: ['rv_zbb'] },
  };

  const result = analyzeTier1(instrDict);

  assert.equal(result.totalInstructions, 3);
  assert.equal(result.totalExtensionTags, 2);
  assert.deepEqual(result.sortedTags, ['rv_i', 'rv_zbb']);
  assert.deepEqual(result.extensions.rv_i, ['add', 'sub']);
  assert.deepEqual(result.extensions.rv_zbb, ['andn', 'sub']);
  assert.deepEqual(result.sharedInstructions, [
    {
      name: 'sub',
      extensions: ['rv_i', 'rv_zbb'],
    },
  ]);
});

test('buildSharedExtensionGraph connects extensions that share an instruction', () => {
  const graph = buildSharedExtensionGraph({
    rv_i: ['add', 'sub'],
    rv_zbb: ['sub', 'andn'],
    rv_zk: ['sub'],
  });

  assert.deepEqual(graph, [
    { from: 'rv_i', to: 'rv_zbb', instructions: ['sub'] },
    { from: 'rv_i', to: 'rv_zk', instructions: ['sub'] },
    { from: 'rv_zbb', to: 'rv_zk', instructions: ['sub'] },
  ]);
});

test('graph exports produce actual graph artifacts', () => {
  const graph = [
    { from: 'rv_i', to: 'rv_zbb', instructions: ['sub', 'andn'] },
    { from: 'rv_zbb', to: 'rv_zk', instructions: ['andn'] },
  ];

  const html = buildGraphHtml(graph);

  assert.match(html, /<html/);
  assert.match(html, /Shared Extension Graph/);
  assert.match(html, /rv_i/);
  assert.match(html, /rv_zbb/);
});
