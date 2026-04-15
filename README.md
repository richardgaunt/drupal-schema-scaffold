# drupal-schema-scaffold

Scaffolds a Drupal config schema YAML (`config/schema/*.schema.yml`) from an existing config YAML file.

The output is a **draft**: hand-tune labels, descriptions, and type refinements, then validate with the [Config Inspector](https://www.drupal.org/project/config_inspector) module.

## Install

```sh
cd /home/rgaunt/work/consulting/apps/drupal-schema-scaffold
npm install
```

## Usage

```sh
node generate-drupal-schema.js <path/to/config.yml> [--out <path/to/output.schema.yml>]
```

If `--out` is omitted, the schema is written to stdout.

### Examples

```sh
# Print to stdout
node generate-drupal-schema.js mymodule.settings.yml

# Write to a schema file
node generate-drupal-schema.js mymodule.settings.yml \
  --out web/modules/custom/mymodule/config/schema/mymodule.schema.yml
```

## How it works

- Parses the input YAML with `js-yaml` and walks the tree recursively.
- Maps JS types to Drupal schema types:
  - object → `mapping`
  - array → `sequence` (item type inferred from the first element)
  - boolean → `boolean`
  - integer → `integer`, float → `float`
  - string → `string` (with heuristics below)
- The top-level schema key is derived from the input filename, e.g. `mymodule.settings.yml` → `mymodule.settings`, and is wrapped in `type: config_object`.
- Keys are humanized into draft `label:` values (e.g. `base_primary_color` → "Base primary color").

### Scalar type heuristics

| Key / value hint | Emitted type |
|---|---|
| key contains `email` | `email` |
| key is `uri`, ends in `_uri`, or contains `url` | `uri` |
| key is `uuid` | `uuid` |
| key contains `description`, or value is multiline | `text` |
| key is `label`, `title`, `name`, or ends in `_label` | `label` |
| anything else | `string` |

## What you still need to hand-tune

- **Descriptions** — none are generated; add `description:` where useful.
- **Translatable strings** — add `translatable: true` to user-facing labels/text.
- **Sequences** — the generator infers the item type from the first element only; verify it matches all real entries.
- **Reusable types** — everything is inlined; extract shared types by hand where it helps.
- **Scalar refinements** — the heuristics are a best guess; confirm `label` vs `text` vs `string`, etc.

Then drop the file into your module's `config/schema/` directory and run Config Inspector to validate.
