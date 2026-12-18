#!/bin/bash
# Build the web page on this PC, then copy what the Pi needs to ~/CAN on the Pi:
#   ~/CAN/pi/                   gateway functions (step 6)
#   ~/CAN/<this folder>/        server.py + dist/ (the built page)
# Usage, from this folder: ./deploy.sh
set -e

PI="retroboy69@retroboy.local"
THIS_FOLDER="$(cd "$(dirname "$0")" && pwd)"
REPO_FOLDER="$(dirname "$THIS_FOLDER")"
NAME="$(basename "$THIS_FOLDER")"

echo "1) Building the page..."
cd "$THIS_FOLDER/frontend"
npm run build

echo "2) Copying to the Pi..."
ssh "$PI" "mkdir -p ~/CAN/pi ~/CAN/$NAME"
rsync -a --exclude __pycache__ "$REPO_FOLDER/pi/" "$PI:CAN/pi/"
rsync -a --delete "$THIS_FOLDER/server.py" "$THIS_FOLDER/dist" "$PI:CAN/$NAME/"

echo "Done. Start it on the Pi with:  cd ~/CAN/$NAME && python3 server.py"
echo "(until python3-flask is installed with apt, use the local environment: ../venv/bin/python3 server.py)"
