# Rules

## Version sources

- `VERSION_FILE_UNREADABLE`: configured file is missing or unreadable.
- `VERSION_JSON_INVALID`: configured JSON cannot be parsed.
- `VERSION_FIELD_MISSING`: JSON path does not exist.
- `VERSION_TYPE_INVALID`: version value is not a string.
- `VERSION_FORMAT_INVALID`: version is not strict semantic versioning.
- `VERSION_SOURCE_MISMATCH`: a source differs from the primary version.

## README

- `README_VERSION_DRIFT`: a contextual release-version token differs from the primary version.
- `README_UNREADABLE`: configured README cannot be read.

## CHANGELOG

- `CHANGELOG_REQUIRED`: required CHANGELOG cannot be read.
- `CHANGELOG_OPTIONAL_MISSING`: optional CHANGELOG cannot be read.
- `CHANGELOG_VERSION_MISSING`: current version has no recognized heading.
- `CHANGELOG_DUPLICATE_VERSION`: the same version heading appears more than once.
- `CHANGELOG_HEADING_UNPARSEABLE`: a version-like heading is not recognized.
- `CHANGELOG_ORDER_INVALID`: versions increase instead of descending.

## Artifacts and ZIP

- `ARTIFACT_MISSING`, `ARTIFACT_VERSION_MISSING`, and `ARTIFACT_FILENAME_VERSION_MISMATCH` cover expected release files.
- `ARTIFACT_STALE_FILE` warns about another matching artifact beside the current file.
- `ZIP_INVALID` covers malformed or unsupported archives.
- `ZIP_INTERNAL_FILE_MISSING`, `ZIP_INTERNAL_JSON_INVALID`, `ZIP_INTERNAL_VERSION_INVALID`, and `ZIP_INTERNAL_VERSION_MISMATCH` cover internal manifests.
- `ZIP_FILENAME_INTERNAL_MISMATCH` compares filename and internal versions.
- `ZIP_FORBIDDEN_ENTRY` and `ZIP_SYMLINK_ENTRY` prevent common packaging mistakes.

## Repository files

- `REQUIRED_FILE_MISSING`: required path is absent or not a regular file.
- `FORBIDDEN_FILE_PRESENT`: forbidden path exists.

Errors block release. Warnings do not block unless configured.
