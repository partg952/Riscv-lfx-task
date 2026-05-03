import fs from 'fs';
import path from 'path';
import { Command } from 'commander';
import { runTier1 } from './tiers/tier1.js';
import { analyzeTier1 } from './tiers/tier1.js';
import { buildSharedExtensionGraph } from './tiers/tier1.js';
import { buildGraphHtml } from './tiers/tier1.js';
import { runTier2 } from './tiers/tier2.js';

const rawData = fs.readFileSync('./sample_data/instr_dict.json', 'utf8');
const instrDict = JSON.parse(rawData);
const manualDir = './sample_data/riscv-isa-manual/src';

const program = new Command();

program
  .name('riscv-explorer')
  .description('RISC-V instruction parser and ISA cross-reference tool')
  .option('-t, --tier <tier>', 'tier to run: tier1, tier2, or all', 'all');

program.parse();

const options = program.opts();
const tier = String(options.tier).toLowerCase();

if (!['tier1', 'tier2', 'all'].includes(tier)) {
  console.error('Invalid tier. Use tier1, tier2, or all.');
  process.exit(1);
}

if (tier === 'tier1' || tier === 'all') {
  const tier1 = runTier1(instrDict);
  const graph = buildSharedExtensionGraph(tier1.extensions);
  fs.writeFileSync(path.join('.', 'shared-extension-graph.html'), buildGraphHtml(graph));

  if (tier === 'all') {
    runTier2(tier1.extensions, manualDir);
  }
}

if (tier === 'tier2') {
  const tier1 = analyzeTier1(instrDict);
  runTier2(tier1.extensions, manualDir);
}
