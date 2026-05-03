# RISC-V Instruction Set Explorer

This project parses a RISC-V instruction dictionary, groups instructions by extension, cross-references those extensions against the RISC-V ISA manual source, and generates an interactive HTML graph for shared extensions.

## Requirements

- Node.js 18 or newer
- npm

## Project structure

```text
index.js
package.json
tiers/
  tier1.js
  tier2.js
tests/
  tier1.test.js
  tier2.test.js
sample_data/
  instr_dict.json
  riscv-isa-manual/
```

## Install packages

Install the project dependency with:

```bash
npm install
```

This installs the `commander` package used for the CLI.

## Run the project

The CLI supports three modes:

```bash
npm start -- --tier tier1
npm start -- --tier tier2
npm start -- --tier all
```

### What each option does

- `tier1`: runs Tier 1 only
- `tier2`: runs Tier 2 only
- `all`: runs Tier 1 and then Tier 2

If you omit the flag, the default is:

```bash
npm start
```

That behaves the same as:

```bash
npm start -- --tier all
```

## Test files

Run all tests with:

```bash
npm test
```

Run a single test file with:

```bash
node --test tests/tier1.test.js
node --test tests/tier2.test.js
```

## Output

### Tier 1

Tier 1 prints:

- total instruction count
- total extension tag count
- extension summary with example mnemonic
- instructions that appear in more than one extension

It also generates:

```text
shared-extension-graph.html
```

This is an interactive graph showing which extensions share instructions.

### Tier 2

Tier 2 prints:

- matched extension count
- extensions found in `instr_dict.json` but not in the ISA manual
- extensions found in the ISA manual but not in `instr_dict.json`

## Notes

- The code reads from `sample_data/instr_dict.json`
- The ISA manual source is expected at `sample_data/riscv-isa-manual/src`
- Extension names are normalized before comparison so values like `rv_zba` and `Zba` can be treated as the same extension
