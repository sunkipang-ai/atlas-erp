"""Project-specific server entry point, identifiable by its absolute command path."""
import argparse
import os
import sys
from pathlib import Path
import uvicorn

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--reload", action="store_true")
    args = parser.parse_args()
    backend = Path(__file__).resolve().parent.parent / "backend"
    os.chdir(backend)
    sys.path.insert(0, str(backend))
    uvicorn.run("app.main:app", host="127.0.0.1", port=args.port, reload=args.reload)
