#!/usr/bin/env sh
set -e

ROOT_DIR="$(pwd)"
ZIP_URL="${BIXI_ZIP_URL:-https://cdn.bixi.com/wp-content/uploads/2026/11/DonneesOuvertes2026_01020304050607080910.zip}"
ZIP_BASENAME="$(basename "${ZIP_URL%%\?*}" .zip)"

python3 -m venv "$ROOT_DIR/python-pipeline/.venv"
"$ROOT_DIR/python-pipeline/.venv/bin/pip" install -q --upgrade pip
"$ROOT_DIR/python-pipeline/.venv/bin/pip" install -q -r "$ROOT_DIR/python-pipeline/requirements.txt"

mkdir -p "$ROOT_DIR/data"
if [ ! -f "$ROOT_DIR/data/bixi.csv" ]; then
  curl -fsSL "$ZIP_URL" -o "$ROOT_DIR/data/bixi.zip"
  "$ROOT_DIR/python-pipeline/.venv/bin/python" -c "import zipfile; zipfile.ZipFile('$ROOT_DIR/data/bixi.zip').extractall('$ROOT_DIR/data')"
  rm -f "$ROOT_DIR/data/bixi.zip"

  EXTRACTED_CSV="$ROOT_DIR/data/${ZIP_BASENAME}.csv"
  if [ -f "$EXTRACTED_CSV" ]; then
    mv "$EXTRACTED_CSV" "$ROOT_DIR/data/bixi.csv"
  else
    FIRST_CSV="$(find "$ROOT_DIR/data" -maxdepth 2 -name '*.csv' ! -name 'bixi.csv' | head -n 1)"
    if [ -n "$FIRST_CSV" ]; then
      mv "$FIRST_CSV" "$ROOT_DIR/data/bixi.csv"
    fi
  fi
fi

npm run import:csv