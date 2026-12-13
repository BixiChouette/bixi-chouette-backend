#!/usr/bin/env sh
set -e

REPO_ROOT="$(pwd)"
TARGET_DIR="${1:-python-pipeline}"

cd "$REPO_ROOT/$TARGET_DIR"
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt