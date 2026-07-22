# Configuration

Shipcheck reads `shipcheck.config.json` first and `.shipcheck.json` second. `--config` selects another JSON file inside the project root. JavaScript configuration is intentionally unsupported because scanning a repository must not execute repository code.

## Unknown fields

Unknown fields are errors at every supported object level. This catches misspellings instead of silently disabling a check.

## Version sources

Each source has `file`, dot-separated JSON `path`, and optional `primary`. One source may be primary; otherwise the first successfully read source is primary. Values must be strings containing strict semantic versions.

## Documents

`documents.readme` enables contextual README version checks. `documents.changelog` enables CHANGELOG parsing. `changelogRequired` defaults to true.

## Artifacts

`file` may contain `{version}`. `versionPattern` must contain a named `version` capture or a first positional capture. Patterns longer than 200 characters, backreferences, lookarounds, and obvious nested quantifiers are rejected.

`internalVersionSources` identifies JSON files inside ZIP archives. Shipcheck also finds one unambiguous wrapper directory. `maxEntryBytes` defaults to five million bytes and cannot exceed fifty million.

`forbiddenEntries` defaults to `.env`, `.git/`, `node_modules/`, and `.DS_Store`.

## Files and warnings

`requiredFiles` must be regular files. Any existing path in `forbiddenFiles` is blocking. `warningsAsErrors` defaults to false and can be overridden from the CLI.

## Path policy

All paths must be relative and resolve inside the project root. Absolute paths and traversal outside the root are configuration errors.
