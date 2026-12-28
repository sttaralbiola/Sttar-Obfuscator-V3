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


## Protected output API

A separate Node service in `api/` exposes:
- `POST /api/publish` — publishes obfuscated output only.
- `GET /obfuscated.lua` — returns the latest published output.
- `GET /health` — public health check.

Both publish and download require `Authorization: Bearer <OBFUSCATED_ACCESS_TOKEN>`.
The token is configured as a Render environment variable and is never embedded in the public frontend.
Rotate `OBFUSCATED_ACCESS_TOKEN` in the API service's Render Environment settings to revoke the old token.

The API keeps the latest output in process memory. On a free Render service, the instance can spin down and restart, so the published output may be cleared. Re-publish after a restart, or add durable storage before relying on long-term availability. The API accepts only the Crustfuscate website origin for browser CORS; non-browser clients must still present the bearer token.
