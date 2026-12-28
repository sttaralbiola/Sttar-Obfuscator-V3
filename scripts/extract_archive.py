from pathlib import Path, PurePosixPath
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "crustfuscator.zip"
EXPECTED_ROOT = "crustfuscator_vm_system"

if not ARCHIVE.is_file():
    raise SystemExit("crustfuscator.zip is missing from the repository root")

written = 0
with ZipFile(ARCHIVE) as archive:
    for entry in archive.infolist():
        name = entry.filename.replace("\\", "/")
        rel = PurePosixPath(name)

        if rel.is_absolute() or not rel.parts or any(part in ("", ".", "..") for part in rel.parts):
            raise SystemExit(f"Unsafe archive path: {entry.filename!r}")
        if rel.parts[0] != EXPECTED_ROOT:
            continue

        target = ROOT.joinpath(*rel.parts)
        resolved = target.resolve()
        if ROOT.resolve() not in resolved.parents and resolved != ROOT.resolve():
            raise SystemExit(f"Archive path escapes repository: {entry.filename!r}")

        if entry.is_dir():
            target.mkdir(parents=True, exist_ok=True)
            continue

        target.parent.mkdir(parents=True, exist_ok=True)
        with archive.open(entry, "r") as source, target.open("wb") as output:
            output.write(source.read())
        written += 1

required = ROOT / EXPECTED_ROOT / "index.html"
if not required.is_file():
    raise SystemExit(f"Expected website entrypoint not found: {required.relative_to(ROOT)}")

print(f"Extracted {written} files into {EXPECTED_ROOT}/")
