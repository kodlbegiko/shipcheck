# Limitations

- Versions are strict semantic versions. Chrome's optional fourth numeric version component is not supported in the first release.
- README detection is contextual. It avoids treating arbitrary numbers as versions, but historical release prose may need rewriting or a future narrow ignore mechanism.
- CHANGELOG parsing supports common Markdown headings, not every custom format.
- Artifact discovery supports an exact file template with `{version}` and sibling stale-file detection, not a general glob language.
- ZIP inspection supports single-disk, non-encrypted archives with stored or DEFLATE entries. ZIP64 is not supported.
- Only required entries are read into memory, with per-entry limits. The central directory has separate size and entry-count limits.
- A single wrapper directory is supported only when exactly one matching suffix exists.
- Shipcheck does not validate release signatures, dependency integrity, source-map content, executable behavior, or whether a release is malware-free.
- npm publication is outside the first repository release; the packed tarball is locally verified instead.
