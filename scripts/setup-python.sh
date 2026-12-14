#!/usr/bin/env sh
set -e

ROOT_DIR="$(pwd)"
ZIP_URL="${BIXI_ZIP_URL:-https://cdn.bixi.com/wp-content/uploads/2026/11/DonneesOuvertes2026_01020304050607080910.zip}"

python3 -m venv "$ROOT_DIR/python-pipeline/.venv"
"$ROOT_DIR/python-pipeline/.venv/bin/pip" install -q --upgrade pip
"$ROOT_DIR/python-pipeline/.venv/bin/pip" install -q -r "$ROOT_DIR/python-pipeline/requirements.txt"

mkdir -p "$ROOT_DIR/data"
if [ -z "$(ls -A "$ROOT_DIR/data"/*.csv 2>/dev/null)" ]; then
  curl -fsSL "$ZIP_URL" -o "$ROOT_DIR/data/bixi.zip"
  "$ROOT_DIR/python-pipeline/.venv/bin/python" -c "import zipfile; zipfile.ZipFile('$ROOT_DIR/data/bixi.zip').extractall('$ROOT_DIR/data')"
  rm -f "$ROOT_DIR/data/bixi.zip"
fi

npm run import:csv