#!/bin/bash
# =============================================================
# SIMPLICOST — Local Development Setup Script
# Usage: chmod +x setup.sh && ./setup.sh
# =============================================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

log()    { echo -e "${BLUE}[SIMPLICOST]${NC} $1"; }
success(){ echo -e "${GREEN}[✓]${NC} $1"; }
warn()   { echo -e "${YELLOW}[!]${NC} $1"; }
error()  { echo -e "${RED}[✗]${NC} $1"; exit 1; }

echo ""
echo -e "${BLUE}╔══════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║     SIMPLICOST — Setup & Install          ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════╝${NC}"
echo ""

# ----------------------------------------------------------
# 1. Check prerequisites
# ----------------------------------------------------------
log "Checking prerequisites..."

command -v node  >/dev/null 2>&1 || error "Node.js 18+ required. Install: https://nodejs.org"
command -v npm   >/dev/null 2>&1 || error "npm required."
command -v psql  >/dev/null 2>&1 || warn  "PostgreSQL CLI not found — make sure DB is running."

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
[ "$NODE_VERSION" -lt 18 ] && error "Node.js 18+ required. Current: $(node -v)"

success "Node.js $(node -v) detected"

# ----------------------------------------------------------
# 2. Backend setup
# ----------------------------------------------------------
log "Installing backend dependencies..."
cd backend
npm install
success "Backend dependencies installed"

# Copy .env if not exists
if [ ! -f .env ]; then
  cp .env.example .env
  warn ".env created from .env.example — please update DATABASE_URL and JWT secrets"
fi

# ----------------------------------------------------------
# 3. Generate secure JWT secrets
# ----------------------------------------------------------
log "Generating JWT secrets..."
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
JWT_REFRESH=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")

# Update .env with generated secrets
if command -v sed >/dev/null 2>&1; then
  sed -i.bak "s|your-super-secret-jwt-key-min-32-chars-change-this|${JWT_SECRET}|g" .env
  sed -i.bak "s|your-super-secret-refresh-key-min-32-chars-change-this|${JWT_REFRESH}|g" .env
  rm -f .env.bak
fi
success "JWT secrets generated and written to .env"

# ----------------------------------------------------------
# 4. Database setup
# ----------------------------------------------------------
log "Setting up database..."

# Try to create database
DB_NAME="simplicost"
if command -v createdb >/dev/null 2>&1; then
  createdb "$DB_NAME" 2>/dev/null && success "Database '$DB_NAME' created" || warn "Database may already exist — continuing"
else
  warn "Could not auto-create database. Make sure '$DB_NAME' exists in PostgreSQL."
fi

# Prisma generate + migrate
log "Running Prisma migrations..."
npx prisma generate
npx prisma migrate deploy 2>/dev/null || npx prisma db push
success "Database schema applied"

# Seed
log "Seeding demo data..."
node prisma/seed.js
success "Database seeded"

cd ..

# ----------------------------------------------------------
# 5. Frontend setup
# ----------------------------------------------------------
log "Installing frontend dependencies..."
cd frontend
npm install
success "Frontend dependencies installed"

if [ ! -f .env ]; then
  cp .env.example .env
  success "Frontend .env created"
fi

cd ..

# ----------------------------------------------------------
# 6. Done
# ----------------------------------------------------------
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║              Setup Complete! 🚀                      ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  Start backend:  cd backend && npm run dev           ║${NC}"
echo -e "${GREEN}║  Start frontend: cd frontend && npm run dev          ║${NC}"
echo -e "${GREEN}║                                                      ║${NC}"
echo -e "${GREEN}║  Frontend:  http://localhost:5173                    ║${NC}"
echo -e "${GREEN}║  Backend:   http://localhost:5000                    ║${NC}"
echo -e "${GREEN}║  DB Studio: cd backend && npm run db:studio          ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  Demo login: arjun@simplicost.com / Password123!      ║${NC}"
echo -e "${GREEN}║  Demo login: priya@simplicost.com / Password123!      ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════╝${NC}"
echo ""
