# Crustfuscate

Crustfuscate is a browser-based Lua obfuscator with a dark graphite interface.

## Source

The website source is extracted into `crustfuscator_vm_system/`. The original upload is retained as `crustfuscator.zip`.

A GitHub Actions workflow safely extracts the archive when the archive or extraction workflow changes:
- Extractor: `scripts/extract_archive.py`
- Workflow: `.github/workflows/extract-source.yml`

## Run locally

Serve the extracted source directory with any static HTTP server:

```sh
cd crustfuscator_vm_system
python -m http.server 8080
```

Open `http://localhost:8080`.

## Render

The static site is configured to extract the ZIP during its build and publish `dist/crustfuscator_vm_system`.

Live site: https://crustfuscate.onrender.com

## Technical notes

- The app emits one VM-backed Lua output format. Lua 5.1, Lua 5.4, and Luau-specific code generation are not separate output targets.
- Test execution uses the Fengari browser runtime bundled in the source.
