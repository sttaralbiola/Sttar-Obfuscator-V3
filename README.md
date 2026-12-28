# Crustfuscate

Crustfuscate is a browser-based Lua obfuscator with a dark graphite interface.

## Run locally

1. Download the prepared website bundle from the project owner.
2. Extract it.
3. Serve the `crustfuscator_vm_system` directory with any static HTTP server, for example:

```sh
cd crustfuscator_vm_system
python -m http.server 8080
```

Open `http://localhost:8080`.

## Deployment status

The repository scaffold is initialized. The website source bundle has not yet been committed here, so no Render static site has been deployed from this repository.

## Technical notes

- The app emits one VM-backed Lua output format. Lua 5.1, Lua 5.4, and Luau-specific code generation are not implemented; the UI does not claim otherwise.
- Test execution uses the Fengari browser runtime bundled in the source.
- The upstream archive did not include a clear license. Confirm redistribution permission before publishing the original source publicly.
