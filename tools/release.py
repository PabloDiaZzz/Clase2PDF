import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+$")


def _update_regex(path: Path, pattern: str, replacement: str, dry_run: bool) -> bool:
    text = path.read_text(encoding="utf-8")
    new_text, count = re.subn(pattern, replacement, text, count=1, flags=re.MULTILINE)
    if count == 0:
        raise RuntimeError(f"Pattern not found in {path}")
    changed = new_text != text
    if changed and not dry_run:
        nl = "\r\n" if "\r\n" in text else "\n"
        path.write_bytes(new_text.replace("\r\n", "\n").replace("\n", nl).encode("utf-8"))
    return changed


def _update_json_version(path: Path, version: str, dry_run: bool) -> bool:
    raw = path.read_text(encoding="utf-8")
    data = json.loads(raw)
    changed = data.get("version") != version
    if changed and not dry_run:
        data["version"] = version
        path.write_bytes((json.dumps(data, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))
    return changed


def _run(cmd: list[str], cwd: Path, dry_run: bool = False) -> None:
    print(f"+ {' '.join(cmd)}")
    if dry_run:
        return
    res = subprocess.run(cmd, cwd=cwd)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed ({res.returncode}): {' '.join(cmd)}")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Sincroniza version en CLI + Desktop, regenera manifest.json y opcionalmente commitea/etiqueta/pushea."
    )
    parser.add_argument("version", help="Nueva version SemVer (ej. 2.0.1)")
    parser.add_argument("-m", "--message", default=None, help="Mensaje de commit personalizado")
    parser.add_argument("--no-tag", action="store_true", help="No crear ni pushear tag v<version>")
    parser.add_argument("--no-push", action="store_true", help="No hacer git commit/tag/push (solo actualiza archivos)")
    parser.add_argument("--dry-run", action="store_true", help="Simula los cambios sin escribir archivos ni ejecutar git")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    version = args.version.lstrip("vV")
    if not SEMVER_RE.match(version):
        print(f"Error: version invalida '{args.version}'. Usa formato X.Y.Z (ej. 2.0.1).", file=sys.stderr)
        return 2

    repo_root = Path(__file__).resolve().parent.parent
    targets = [
        ("pipeline.py", lambda: _update_regex(
            repo_root / "pipeline.py",
            r'^(APP_VERSION\s*=\s*")([^"]+)(")',
            rf"\g<1>{version}\g<3>",
            args.dry_run,
        )),
        ("desktop/package.json", lambda: _update_json_version(
            repo_root / "desktop" / "package.json", version, args.dry_run
        )),
        ("desktop/src-tauri/tauri.conf.json", lambda: _update_json_version(
            repo_root / "desktop" / "src-tauri" / "tauri.conf.json", version, args.dry_run
        )),
        ("desktop/src-tauri/Cargo.toml", lambda: _update_regex(
            repo_root / "desktop" / "src-tauri" / "Cargo.toml",
            r'^(version\s*=\s*")([^"]+)(")',
            rf"\g<1>{version}\g<3>",
            args.dry_run,
        )),
        ("desktop/src/components/layout/NavRail.tsx", lambda: _update_regex(
            repo_root / "desktop" / "src" / "components" / "layout" / "NavRail.tsx",
            r"(>v)(\d+\.\d+\.\d+)(</p>)",
            rf"\g<1>{version}\g<3>",
            args.dry_run,
        )),
    ]

    for label, fn in targets:
        changed = fn()
        state = "would update" if args.dry_run and changed else ("updated" if changed else "unchanged")
        print(f"[{state}] {label} -> {version}")

    _run([sys.executable, str(repo_root / "tools" / "build_manifest.py")], cwd=repo_root, dry_run=args.dry_run)

    if args.no_push:
        print("Release local lista (--no-push).")
        return 0

    commit_msg = args.message or f"chore(release): v{version}"
    _run(["git", "add", "-A"], cwd=repo_root, dry_run=args.dry_run)
    _run(["git", "commit", "-m", commit_msg], cwd=repo_root, dry_run=args.dry_run)
    if not args.no_tag:
        _run(["git", "tag", f"v{version}"], cwd=repo_root, dry_run=args.dry_run)
    _run(["git", "push", "origin", "main"], cwd=repo_root, dry_run=args.dry_run)
    if not args.no_tag:
        _run(["git", "push", "origin", f"v{version}"], cwd=repo_root, dry_run=args.dry_run)

    print(f"RELEASE_OK v={version}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
