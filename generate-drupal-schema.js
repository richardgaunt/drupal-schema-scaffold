#!/usr/bin/env node
/**
 * Scaffold a Drupal config schema file from an existing config YAML.
 *
 * Usage:
 *   node scripts/generate-drupal-schema.js <path/to/config.yml> [--out <path>]
 *
 * Notes:
 *   - Output is a scaffold. Hand-tune labels, descriptions, and type
 *     refinements (label vs text vs string, translatable, etc.), then
 *     validate with the Config Inspector module.
 *   - The top-level schema key is inferred from the filename
 *     (e.g. "mymodule.settings.yml" -> "mymodule.settings").
 */

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

function parseArgs(argv) {
  const args = { input: null, out: null, help: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--out' || a === '-o') args.out = argv[++i];
    else if (!args.input) args.input = a;
  }
  return args;
}

function printHelp() {
  const readmePath = path.join(__dirname, 'README.md');
  try {
    process.stdout.write(fs.readFileSync(readmePath, 'utf8'));
  } catch (e) {
    process.stdout.write(
      'Usage: drupal-schema-scaffold <path/to/config.yml> [--out <path/to/output.schema.yml>]\n' +
        '(README.md not found at ' + readmePath + ')\n'
    );
  }
}

function humanize(key) {
  return String(key)
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

function scalarType(value, key = '') {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'float';
  if (value === null || value === undefined) return 'string';
  if (typeof value === 'string') {
    const k = key.toLowerCase();
    if (k.includes('email')) return 'email';
    if (k === 'uri' || k.endsWith('_uri') || k.includes('url')) return 'uri';
    if (k === 'uuid') return 'uuid';
    if (k.includes('description') || value.includes('\n')) return 'text';
    if (k === 'label' || k.endsWith('_label') || k === 'title' || k === 'name') return 'label';
    return 'string';
  }
  return 'string';
}

function buildNode(value, key = '') {
  if (Array.isArray(value)) {
    const sample = value.length > 0 ? value[0] : '';
    const node = {
      type: 'sequence',
      label: humanize(key) || 'Sequence',
      sequence: buildNode(sample, key ? `${key}_item` : 'item'),
    };
    return node;
  }
  if (value && typeof value === 'object') {
    const mapping = {};
    for (const [k, v] of Object.entries(value)) {
      mapping[k] = buildNode(v, k);
    }
    return {
      type: 'mapping',
      label: humanize(key) || 'Mapping',
      mapping,
    };
  }
  return {
    type: scalarType(value, key),
    label: humanize(key) || 'Value',
  };
}

function toSchemaYaml(schemaKey, rootNode) {
  // Top-level is a config_object; keep its mapping entries but drop the
  // "mapping" wrapper type that buildNode gives the root.
  const root = {
    type: 'config_object',
    label: humanize(schemaKey.split('.').pop()),
    mapping: rootNode.mapping || {},
  };
  const doc = { [schemaKey]: root };
  return yaml.dump(doc, { lineWidth: 120, noRefs: true, sortKeys: false });
}

function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    printHelp();
    return;
  }
  if (!args.input) {
    console.error('Usage: drupal-schema-scaffold <config.yml> [--out <path>]   (use --help for full docs)');
    process.exit(1);
  }

  const inputPath = path.resolve(args.input);
  const raw = fs.readFileSync(inputPath, 'utf8');
  const data = yaml.load(raw);
  if (!data || typeof data !== 'object') {
    console.error('Input YAML must parse to a mapping at the root.');
    process.exit(1);
  }

  const base = path.basename(inputPath, path.extname(inputPath));
  const schemaKey = base;
  const rootNode = buildNode(data, base);
  const out = toSchemaYaml(schemaKey, rootNode);

  if (args.out) {
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    fs.writeFileSync(args.out, out);
    console.error(`Wrote ${args.out}`);
  } else {
    process.stdout.write(out);
  }
}

main();
