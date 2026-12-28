# Crustfuscate

Crustfuscate is a browser-based Lua/Luau workbench with a dark graphite interface.

## Features

- **Obfuscate:** builds VM-backed Lua output using the Compact, Balanced, and Max profiles.
- **Deobfuscate:** a lightweight static cleanup pass that decodes standard quoted-string escapes, folds constant `string.char(...)` calls and adjacent literal concatenations, then formats the source.
- **Local file workflow:** paste source or load a `.lua`, `.luau`, or `.txt` file. Processing happens in the browser.

The Deobfuscate action does not execute submitted code. It does not recover original variable names or reconstruct opaque VM bytecode, encrypted runtime payloads, or dynamically generated logic. A successful static pass is not proof that the whole program has been devirtualized.

## Run locally

Serve the source directory with any static HTTP server:

```sh
cd crustfuscator_vm_system
python -m http.server 8080
```

Open `http://localhost:8080`.

## Render deployment

The static site extracts `crustfuscator.zip` during its build and publishes `dist/crustfuscator_vm_system`.

Live site: https://crustfuscate.onrender.com

When files under `crustfuscator_vm_system/` change, GitHub Actions rebuilds `crustfuscator.zip`; Render then deploys the updated archive automatically.

## Validation

The GitHub Actions validation workflow checks JavaScript syntax and runs the deobfuscator regression tests.
