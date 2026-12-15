#!/usr/bin/env bash
# For each plugin in the marketplace, tag and release the version in its plugin.json: vX.Y.Z for oncue,
# <name>-vX.Y.Z for any other. The notes are that version's changelog entry, from the plugin's own
# CHANGELOG.md when it has one, else from README.md. A plugin whose tag already exists is skipped, and so is
# a marketplace entry with no plugin.json. DRY_RUN=true prints each release instead of creating it.
set -euo pipefail

# One tab-separated line per plugin with a plugin.json: name, source, version, title.
plugins=$(node -e '
  const fs = require("fs"), path = require("path");
  for (const p of require(path.resolve(".claude-plugin/marketplace.json")).plugins) {
    const file = path.resolve(p.source, ".claude-plugin/plugin.json");
    if (!fs.existsSync(file)) continue;
    const m = require(file);
    console.log([p.name, p.source, m.version, (m.displayName || p.name) + " " + m.version].join("\t"));
  }
')

# Read from fd 3 so gh cannot consume the plugin list on stdin.
while IFS=$'\t' read -r name source version title <&3; do
  [[ -n "$name" ]] || continue
  if [[ "$name" == oncue ]]; then tag="v$version"; else tag="$name-v$version"; fi

  if gh api "repos/{owner}/{repo}/git/ref/tags/$tag" --silent 2>/dev/null; then
    echo "$tag already exists, nothing to release."
    continue
  fi

  log=README.md
  if [[ -f "$source/CHANGELOG.md" ]]; then log="$source/CHANGELOG.md"; fi

  # The entry runs from "### X.Y.Z (date)" to the next heading.
  notes=$(awk -v head="### $version " '
    index($0, head) == 1 { on = 1; next }
    on && /^#/ { exit }
    on { print }
  ' "$log")

  args=(--title "$title")
  if [[ -n "${notes//[[:space:]]/}" ]]; then
    args+=(--notes "$notes")
  else
    echo "::warning::$log has no changelog entry for $name $version; using generated notes."
    args+=(--generate-notes)
  fi

  # No --target in a dry run: on a pull request GITHUB_SHA is a temporary merge commit, not the one main gets.
  if [[ "${DRY_RUN:-}" == true ]]; then
    echo "Would create release $tag at the commit that reaches main: ${args[*]}"
    continue
  fi
  # A run racing this one may create the release first; that counts as done.
  gh release create "$tag" --target "${GITHUB_SHA:-$(git rev-parse HEAD)}" "${args[@]}" \
    || gh release view "$tag" >/dev/null
done 3<<< "$plugins"
