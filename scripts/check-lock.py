#!/usr/bin/env python3
"""Fail if Cargo.lock is out of sync with the workspace manifests.

The cache-warm workflow builds with --locked, so a lockfile that is
missing a manifest dependency (or carries a stale workspace version)
only surfaces as a red run on main. This check catches that here:
every dependency named in a workspace manifest must exist in the
lock, every workspace crate must be in the lock at the manifest
version, and the lock entry for a workspace crate must list every
manifest dependency. Run after any version bump or dependency edit.
"""
import pathlib
import sys
import tomllib

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANIFESTS = ["src-tauri/Cargo.toml", "crates/hundy-core/Cargo.toml"]


def manifest_deps(data):
    deps = set(data.get("dependencies", {}))
    deps |= set(data.get("build-dependencies", {}))
    deps |= set(data.get("dev-dependencies", {}))
    for target in data.get("target", {}).values():
        deps |= set(target.get("dependencies", {}))
    return deps


def main():
    lock = tomllib.loads((ROOT / "Cargo.lock").read_text())
    packages = {p["name"]: p for p in lock["package"]}
    problems = []
    for rel in MANIFESTS:
        data = tomllib.loads((ROOT / rel).read_text())
        name, version = data["package"]["name"], data["package"]["version"]
        entry = packages.get(name)
        if entry is None:
            problems.append(f"{name} missing from Cargo.lock")
            continue
        if entry["version"] != version:
            problems.append(
                f"{name}: manifest {version} != lock {entry['version']}"
            )
        locked = {d.split()[0] for d in entry.get("dependencies", [])}
        for dep in sorted(manifest_deps(data)):
            if dep not in packages:
                problems.append(f"{dep} (dep of {name}) missing from Cargo.lock")
            elif dep not in locked:
                problems.append(f"{dep} not listed under {name} in Cargo.lock")
    if problems:
        print("Cargo.lock out of sync with manifests:")
        for problem in problems:
            print(f"  - {problem}")
        print("Fix: cargo update --workspace, then commit Cargo.lock with the bump.")
        return 1
    print("Cargo.lock in sync with manifests.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
