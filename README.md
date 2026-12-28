# Crustfuscate

Crustfuscate is a browser-based Lua/Luau obfuscation workbench.

## Features

- Compact, Balanced, and Max build profiles.
- Configurable random or fixed seed.
- Optional opcode mangling.
- Paste source or load a local .lua, .luau, or .txt file.
- Copy or save the generated Lua output.
- Optional Lua test panel using the bundled Fengari runtime.

The website runs the obfuscator in the browser. Source code is not uploaded to a processing API.

## Run locally

Serve `crustfuscator_vm_system/` with any static HTTP server:

```sh
cd crustfuscator_vm_system
python -m http.server 8080
```

Open `http://localhost:8080`.

## Render

Live site: https://crustfuscate.onrender.com

The Render build extracts `crustfuscator.zip` and publishes `dist/crustfuscator_vm_system`. GitHub Actions rebuilds the archive when source files change.

## Validation

GitHub Actions checks JavaScript syntax and regression tests for parenthesized Lua expressions, including anonymous-function calls and chained property/method access.
