#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$REPO_ROOT"

command_exists() {
  command -v "$1" >/dev/null 2>&1
}

ask_yes_no() {
  local prompt="$1"
  local default="${2:-y}"
  local answer

  while true; do
    read -rp "$prompt [$default] " answer
    answer="${answer:-$default}"
    answer="$(printf '%s' "$answer" | tr '[:upper:]' '[:lower:]')"
    case "$answer" in
      y|yes) return 0 ;; 
      n|no) return 1 ;; 
      *) echo "Please answer y or n." ;; 
    esac
  done
}

print_header() {
  echo
  echo "========================================"
  echo " $1"
  echo "========================================"
}

print_header "SyncUp setup & run"

echo "Project root: $REPO_ROOT"

if ! command_exists node || ! command_exists npm; then
  echo "\nERROR: Node.js and npm are required."
  echo "Install Node.js before running this script."
  exit 1
fi

if ask_yes_no "Install Node dependencies?" y; then
  npm install
fi

if [ ! -f .env ]; then
  if ask_yes_no "Create .env from .env.example?" y; then
    cp .env.example .env
    echo ".env created from .env.example"
  fi
else
  echo ".env already exists."
  if ask_yes_no "Overwrite existing .env with .env.example?" n; then
    cp .env.example .env
    echo ".env overwritten from .env.example"
  fi
fi

check_port() {
  local port="$1"
  if command_exists nc; then
    if nc -z localhost "$port" >/dev/null 2>&1; then
      echo "yes"
    else
      echo "no"
    fi
  else
    echo "unknown"
  fi
}

mongo_status="$(check_port 27017)"
redis_status="$(check_port 6379)"

echo "\nLocal service checks:"
echo "  MongoDB (localhost:27017): $mongo_status"
echo "  Redis   (localhost:6379): $redis_status"

if ask_yes_no "Do you want to start MongoDB and Redis using Docker Compose if needed?" y; then
  if ! command_exists docker; then
    echo "\nERROR: Docker is required to start services via Docker Compose."
    echo "Install Docker Desktop and re-run this script."
    exit 1
  fi

  if ! docker compose version >/dev/null 2>&1; then
    echo "\nERROR: Docker Compose is not available."
    echo "Use 'docker compose' or install a Docker version with Compose support."
    exit 1
  fi

  if [ ! -f docker-compose.yml ]; then
    echo "\nERROR: docker-compose.yml was not found in the project root."
    exit 1
  fi

  echo "\nStarting MongoDB + Redis with Docker Compose..."
  docker compose up -d
  echo "\nDocker Compose services:"
  docker compose ps
fi

if ask_yes_no "Start the Next.js dev server now?" y; then
  echo "\nLaunching dev server..."
  exec npm run dev
fi

echo "\nSetup complete."
echo "Run 'npm run dev' to start the app, then open http://localhost:3000 and http://localhost:3000/admin"
