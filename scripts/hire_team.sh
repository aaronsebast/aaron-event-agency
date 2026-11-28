#!/usr/bin/env bash
# Installs the eight AI employee kits from https://github.com/markfulton/ai-employees.
# Each install writes employees/<role>/.installed.json (the receipt the assignment asks for).
set -e
cd "$(dirname "$0")/.."
hire() { npx -y ai-employees@latest hire "$2" --to "employees/$1"; }
hire box-office-analyst   ad-manager-employee
hire artist-liaison       sales-employee
hire promo-writer         social-media-employee
hire sponsorship-lead     sales-employee
hire venue-planner        gtm-engineer
hire crowd-safety-planner customer-satisfaction-employee
hire budget-controller    ad-manager-employee
hire event-producer       chief-of-staff
# keep the receipts in git
for f in employees/*/.gitignore; do [ -f "$f" ] && sed -i.bak 's#^/\.installed\.json#\# /.installed.json#' "$f" && rm -f "$f.bak"; done
ls employees/*/.installed.json
