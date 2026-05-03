import fs from 'fs';
import path from 'path';

export function cleanName(name) {
  const lower = name.toLowerCase();

  if (lower.startsWith('rv32')) {
    return 'RV32' + lower.slice(4).toUpperCase();
  }

  if (lower.startsWith('rv64')) {
    return 'RV64' + lower.slice(4).toUpperCase();
  }

  if (lower.length === 1) {
    return lower.toUpperCase();
  }

  if (lower.startsWith('z')) {
    return 'Z' + lower.slice(1);
  }

  if (lower.startsWith('s')) {
    return 'S' + lower.slice(1);
  }

  if (lower.startsWith('x')) {
    return 'X' + lower.slice(1);
  }

  return name;
}

export function jsonTagToNames(tag) {
  let prefix = '';
  let rest = tag;

  if (tag.startsWith('rv32_')) {
    prefix = 'rv32';
    rest = tag.slice(5);
  } else if (tag.startsWith('rv64_')) {
    prefix = 'rv64';
    rest = tag.slice(5);
  } else if (tag.startsWith('rv_')) {
    rest = tag.slice(3);
  }

  const names = [];

  // rv_zba should match Zba in the manual. For rv64_i, keep the RV64I name.
  for (const part of rest.split('_')) {
    if (part === 'i' && prefix) {
      names.push(cleanName(prefix + part));
    } else {
      names.push(cleanName(part));
    }
  }

  return names;
}

function getAdocFiles(dir) {
  let files = [];

  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const itemPath = path.join(dir, item.name);

    if (item.isDirectory()) {
      files = files.concat(getAdocFiles(itemPath));
    } else if (item.name.endsWith('.adoc')) {
      files.push(itemPath);
    }
  }

  return files;
}

function addName(set, name) {
  if (!name) {
    return;
  }

  set.add(cleanName(name.replace(/[`*_]/g, '')));
}

export function scanManual(srcDir) {
  const found = new Set();
  const files = getAdocFiles(srcDir);

  for (const file of files) {
    const baseName = path.basename(file, '.adoc');

    // A lot of extensions have their own chapter, like zba.adoc or m-st-ext.adoc.
    if (/^z[a-z0-9]+$/.test(baseName)) {
      addName(found, baseName);
    }

    if (/^[a-z]-st-ext$/.test(baseName)) {
      addName(found, baseName[0]);
    }

    if (baseName === 'rv32') {
      addName(found, 'rv32i');
    }

    if (baseName === 'rv64') {
      addName(found, 'rv64i');
    }

    const text = fs.readFileSync(file, 'utf8');
    const patterns = [
      /ext:([a-z][a-z0-9]*)\[\]/g,
      /\*\s*(Z[a-z][A-Za-z0-9]*)\s*\*/g,
      /\b(Z[a-z][A-Za-z0-9]*)\s+extensions?\b/g,
      /\b(RV32I|RV64I|RV32E|RV64E)\b/g,
      /\b([A-Z])\s+(?:standard\s+)?extension\b/g,
    ];

    for (const pattern of patterns) {
      let match = pattern.exec(text);

      while (match) {
        addName(found, match[1] || match[0]);
        match = pattern.exec(text);
      }
    }
  }

  return found;
}

export function collectJsonExtensionNames(extensions) {
  const jsonExtNames = new Set();
  const jsonNameToTags = {};

  for (const tag of Object.keys(extensions)) {
    for (const name of jsonTagToNames(tag)) {
      jsonExtNames.add(name);

      if (!jsonNameToTags[name]) {
        jsonNameToTags[name] = [];
      }

      jsonNameToTags[name].push(tag);
    }
  }

  for (const name of Object.keys(jsonNameToTags)) {
    jsonNameToTags[name].sort();
  }

  return {
    jsonExtNames,
    jsonNameToTags,
  };
}

export function compareExtensions(extensions, manualExtNames) {
  const { jsonExtNames, jsonNameToTags } = collectJsonExtensionNames(extensions);
  const matched = [...jsonExtNames].filter((name) => manualExtNames.has(name)).sort();
  const jsonOnly = [...jsonExtNames].filter((name) => !manualExtNames.has(name)).sort();
  const manualOnly = [...manualExtNames].filter((name) => !jsonExtNames.has(name)).sort();

  return {
    matched,
    jsonOnly,
    manualOnly,
    jsonNameToTags,
  };
}

export function printTier2(result) {
  console.log(`Matched: ${result.matched.length}`);
  console.log(`JSON only: ${result.jsonOnly.length}`);
  console.log(`Manual only: ${result.manualOnly.length}`);

  console.log('\nIn instr_dict.json but not mentioned in the ISA manual:\n');
  for (const name of result.jsonOnly) {
    console.log(`${name} (${result.jsonNameToTags[name].join(', ')})`);
  }

  console.log('\nMentioned in the ISA manual but not present in instr_dict.json:\n');
  for (const name of result.manualOnly) {
    console.log(name);
  }
}

export function runTier2(extensions, manualDir) {
  console.log('\nTier 2 cross-reference:\n');

  if (!fs.existsSync(manualDir)) {
    console.log('Manual source folder not found.');
    console.log('Expected path: ./sample_data/riscv-isa-manual/src');
    return null;
  }

  const manualExtNames = scanManual(manualDir);
  const result = compareExtensions(extensions, manualExtNames);
  printTier2(result);
  return result;
}
