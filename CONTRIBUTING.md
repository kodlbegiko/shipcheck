# Contributing

## Development setup

Use Node.js 20 or newer and TypeScript 5.8.3. Run `npm ci`, install the pinned TypeScript compiler globally, then run the full validation sequence documented in README.

## Changes

Keep checks deterministic, read-only, and free of network access. Add a meaningful fixture and tests for each new rule or failure mode. Do not weaken path, ZIP, or resource-limit checks to make an unusual archive pass.

## Pull requests

Describe the release problem being solved, user-visible behavior, tests, security implications, and limitations. Keep unrelated refactors separate. All CI jobs must pass on Ubuntu, Windows, and macOS.
