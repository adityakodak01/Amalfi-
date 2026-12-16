#!/usr/bin/env bash
# One-time setup: creates the Apollo Method app on Base44 and deploys everything.
# Run from the repo root:  bash scripts/setup.sh
set -e
node -e 'const [a,b]=process.versions.node.split(".").map(Number);if(a<20||(a===20&&b<19)){console.error("Node 20.19 or newer is required. Install it from nodejs.org.");process.exit(1)}'
echo "1/4  Installing packages..."
npm install --no-audit --no-fund
echo "2/4  Signing in to Base44 (a browser window opens)..."
npx -y base44@latest login
echo "3/4  Creating the Apollo Method app on Base44..."
npx -y base44@latest link --create --name "Apollo Method" --description "Hybrid lifting, running and nutrition coach"
echo "4/4  Deploying data models, backend functions and the site..."
npx -y base44@latest deploy --build -y
echo
echo "Done. Open your app with:  npx base44@latest site open"
