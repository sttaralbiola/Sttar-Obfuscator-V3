# Crustfuscate

Crustfuscate is a browser-based Lua obfuscator with a dark graphite interface.

## Run locally

Serve the `crustfuscator_vm_system` directory with any static HTTP server (for example, `python -m http.server 8080`) and open `index.html`.

## Deploy on Render

This repository stores the website source bundle in `Crustfuscate-Website.zip`. Render can extract it during the static-site build and publish the `crustfuscator_vm_system` directory.

Build command:
```sh
mkdir -p dist && unzip -q Crustfuscate-Website.zip -d dist
```

Publish directory: `dist/crustfuscator_vm_system`

## Notes

- The app currently emits one VM-backed Lua output format. Lua 5.1, Lua 5.4, and Luau-specific code generation are not implemented; the UI does not claim otherwise.
- Test execution uses the Fengari browser runtime bundled in the source.
- The upstream archive did not include a clear license. Confirm that you have permission to redistribute the original source before making this repository public.
