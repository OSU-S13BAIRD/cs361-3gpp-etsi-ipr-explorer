#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-v1.0.0}"
TITLE="Milestone #1 - 3GPP ETSI IPR Submission Explorer"

cd "$(dirname "$0")"

if ! command -v git >/dev/null 2>&1; then
  echo "Git is required." >&2
  exit 1
fi
if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI is required. Install it with: brew install gh" >&2
  exit 1
fi

echo "Running milestone tests..."
python3 -m unittest discover -s tests -v

echo "Checking GitHub authentication..."
gh auth status

echo "Pushing the current main branch..."
git push origin main

if gh release view "$VERSION" >/dev/null 2>&1; then
  echo "Release $VERSION already exists. Open it with:"
  gh release view "$VERSION" --web
  exit 0
fi

echo "Creating GitHub release $VERSION..."
gh release create "$VERSION" \
  --target main \
  --title "$TITLE" \
  --notes-file docs/RELEASE_NOTES.md

echo "Release created successfully."
gh release view "$VERSION" --web
