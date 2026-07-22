# Generated fixtures

`npm test` runs `scripts/generate-fixtures.mjs` before the test suite. The script deterministically creates every fixture required by the integration tests, including malformed JSON, forbidden files, valid and corrupt ZIP archives, filename/internal-version mismatches, and a wrapped ZIP root. Generated fixture contents are intentionally not committed.
