#!/usr/bin/env sh
ROOT_DIR="$(pwd)"
VENV_DIR="$ROOT_DIR/python-pipeline/.venv"

python3 -m venv "$VENV_DIR" || exit 1
"$VENV_DIR/bin/pip" install --upgrade pip
"$VENV_DIR/bin/pip" install -r "$ROOT_DIR/python-pipeline/requirements.txt" || exit 1

echo "Running BIXI ETL pipeline..."
cd "$ROOT_DIR/python-pipeline"

"$VENV_DIR/bin/python" -u pipeline.py
code=$?
echo "pipeline.py exited with code $code"
exit $code