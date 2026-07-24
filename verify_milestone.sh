#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "Running Milestone #1 automated checks..."
python3 -m unittest discover -s tests -v

echo
echo "All automated checks passed."
echo "Start the app with: python3 app.py"
