# Release Archive Line Endings

`.gitattributes` enforces LF for text checkouts, including TypeScript inputs, even
when Windows Git has `core.autocrlf=true`. Binary files keep their original bytes.

Run the normal packaging command:

```powershell
pnpm install --frozen-lockfile --ignore-scripts
pnpm run package
```

The ZIP writer normalizes CRLF to LF for packaged Python, JavaScript, JSON,
Markdown and LICENSE files. This also handles existing working directories that
were checked out before the attributes were added. It does not rewrite working
source files. Invalid UTF-8 or bare CR in these text files fails packaging.

From a clean release commit, verify the archive before uploading:

```powershell
python scripts/package_archive.py check --archive build/CodexRemote.zip --source-ref HEAD
```

CI runs this check before uploading its build artifact. It requires LF text and
compares every packaged file except generated `dist/index.js` byte-for-byte with
the corresponding Git blob at HEAD. Dirty local builds can be packaged, but
cannot pass this release check if their source differs from HEAD.

This prevents newline-only source mismatches; it does not promise a particular
third-party badge. Scanners may still classify generated frontend bundles as
unverified. ZIP metadata reproducibility and build provenance are separate.
