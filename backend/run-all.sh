#!/bin/bash
# Starts every GrowGift service locally.
# Build ONCE first, then start the services with --no-build. Starting them all with a plain
# `dotnet run` makes eight builds race for the same shared project files (deps.json "being
# used by another process").
cd "$(dirname "$0")" || exit 1

if [ -f ./env.local.sh ]; then
  source ./env.local.sh
else
  echo "No backend/env.local.sh found; using throwaway dev defaults (see the setup guide, section 5.2)."
  export GG_CODE_PEPPER=${GG_CODE_PEPPER:-dev-pepper-change-me}
  export STRIPE_WEBHOOK_SECRET=${STRIPE_WEBHOOK_SECRET:-whsec_dev}
fi
export ASPNETCORE_ENVIRONMENT=${ASPNETCORE_ENVIRONMENT:-Development}

# Development only: keep one token signing key, so a restart does not sign everyone out. Without a key
# Identity invents a new one on every start. The file is git-ignored; never use it outside your machine.
if [ "$ASPNETCORE_ENVIRONMENT" = "Development" ] && [ -z "$GG_JWT_PRIVATE_KEY_PEM" ]; then
  [ -s ./dev-jwt-key.pem ] || (umask 077; openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out ./dev-jwt-key.pem 2>/dev/null)
  if [ -s ./dev-jwt-key.pem ]; then export GG_JWT_PRIVATE_KEY_PEM="$(cat ./dev-jwt-key.pem)"; fi
fi

# Separate brokerage accounts for children: interim, waiting on ViewTrade's final form. On for local development
# only; use made-up people. Set ChildAccounts__Enabled=false to turn it off.
if [ "$ASPNETCORE_ENVIRONMENT" = "Development" ]; then export ChildAccounts__Enabled=${ChildAccounts__Enabled:-true}; fi

mkdir -p logs

# Stop anything left over from a previous run so files and ports are free.
pkill -f "dotnet run" 2>/dev/null
pkill -f "GrowGift\.(Identity|Catalog|Gifting|Brokerage|Family|Fulfillment|Notifications|Gateway)" 2>/dev/null
sleep 1

echo "Building once..."
dotnet build GrowGift.sln --nologo -v q || { echo "Build failed. Fix the errors above, then run again."; exit 1; }

run() { # name project port
  dotnet run --no-build --project "$2" --urls "http://localhost:$3" > "logs/$1.log" 2>&1 &
}
run identity      src/Services/Identity/GrowGift.Identity           5001
run catalog       src/Services/Catalog/GrowGift.Catalog             5002
run gifting       src/Services/Gifting/GrowGift.Gifting             5003
run brokerage     src/Services/Brokerage/GrowGift.Brokerage         5004
run family        src/Services/Family/GrowGift.Family               5005
run fulfillment   src/Services/Fulfillment/GrowGift.Fulfillment     5006
run notifications src/Services/Notifications/GrowGift.Notifications 5007
run gateway       src/Gateway/GrowGift.Gateway                      8080

echo "Started. Give it ~20 seconds, then check:"
echo "  curl http://localhost:5001/healthz"
echo "Logs are in backend/logs. Press Ctrl+C to stop all services."
trap 'pkill -P $$; exit 0' INT TERM
wait
