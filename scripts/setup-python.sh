
#!/usr/bin/env sh
set -e

ROOT_DIR="$(pwd)"
VENV_DIR="$ROOT_DIR/python-pipeline/.venv"

echo "Creating Python virtual environment..."

python3 -m venv "$VENV_DIR"

echo "Installing dependencies..."

"$VENV_DIR/bin/pip" install --upgrade pip
"$VENV_DIR/bin/pip" install -r "$ROOT_DIR/python-pipeline/requirements.txt"

echo "Running BIXI ETL pipeline..."

cd "$ROOT_DIR/python-pipeline"

"$VENV_DIR/bin/python" pipeline.py

echo "Pipeline execution completed successfully!"
