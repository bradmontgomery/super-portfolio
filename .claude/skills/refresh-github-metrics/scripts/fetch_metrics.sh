#!/usr/bin/env bash
# Read-only: fetch current GitHub numbers for every repo in the README's
# "Featured projects" list, plus the owner's public repo and follower counts.
#
# Usage: bash fetch_metrics.sh [repo-root]
set -euo pipefail

ROOT="${1:-$(cd "$(dirname "$0")/../../../.." && pwd)}"
README="$ROOT/README.md"

repos=$(awk '/^## Featured projects/{on=1; next} /^## /{on=0} on' "$README" \
  | grep -oE 'https://github\.com/[^/ )]+/[^/ )]+' \
  | sed -E 's#https://github\.com/##; s#/$##')

if [ -z "$repos" ]; then
  echo "No featured repos found in $README" >&2
  exit 1
fi

total_stars=0; total_forks=0; min_year=9999; max_year=0; owner=""
printf '%-40s %7s %7s %8s\n' REPO STARS FORKS CREATED
printf '%-40s %7s %7s %8s\n' ---- ----- ----- -------
for repo in $repos; do
  owner="${repo%%/*}"
  read -r stars forks year < <(gh repo view "$repo" --json stargazerCount,forkCount,createdAt \
    --jq '"\(.stargazerCount) \(.forkCount) \(.createdAt[0:4])"')
  printf '%-40s %7s %7s %8s\n' "$repo" "$stars" "$forks" "$year"
  total_stars=$((total_stars + stars)); total_forks=$((total_forks + forks))
  [ "$year" -lt "$min_year" ] && min_year=$year
  [ "$year" -gt "$max_year" ] && max_year=$year
done

read -r public_repos followers < <(gh api "users/$owner" --jq '"\(.public_repos) \(.followers)"')

echo
echo "Featured repos : $(echo "$repos" | wc -l | tr -d ' ')"
echo "Total stars    : $total_stars   (gauge #starCount and STARS in docs/js/machine.js)"
echo "Total forks    : $total_forks   (Forks plate)"
echo "Featured span  : ${min_year}–${max_year}"
echo "Public repos   : $public_repos   ($owner)"
echo "Followers      : $followers"
echo "Stamp          : Readings taken $(date '+%B %Y')"
