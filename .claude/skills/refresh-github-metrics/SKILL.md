---
name: refresh-github-metrics
description: Refresh the GitHub numbers on the super-portfolio page (per-card stars and forks, the star gauge, the Forks / Public repos / Followers plates, featured span, and the "Readings taken" stamp) from the GitHub API. Use when the user asks to update, refresh, or sync stats, stars, metrics, or numbers on the portfolio.
---

# Refresh GitHub metrics

## 1. Fetch current numbers (read-only)

```bash
bash .claude/skills/refresh-github-metrics/scripts/fetch_metrics.sh
```

This prints stars, forks and creation year for every repo in the README's
"Featured projects" list, their totals, the featured span, the owner's public
repo and follower counts, and this month's stamp text.

## 2. Update the cards in `docs/index.html`

For each card in `#grid`:
- `data-stars` and the star stat `<b>`; use `star` when exactly 1, otherwise `stars`
- the fork stat `<b>`; remove the fork stat when forks is 0, add one (after the star stat) when forks goes above 0; `fork` when exactly 1
- the repo for the `doesbradstillhaveajob` lamp has no card numbers

Then **reorder cards** so they stay sorted by stars, highest first. Move whole
`<article>` blocks; keep ties in their existing order.

## 3. Update the totals

- **Star gauge:** `id="starCount"` in the HTML and `var STARS` in `docs/js/machine.js` = total stars across all featured repos. If it reaches or nears `SCALE`, raise `SCALE` to the next round hundred.
- **Plates** (`<dl class="plates">`): set **both** the `data-count` attribute and the text for Forks (total featured forks), Public repos, and Followers. Featured span: `<earliest>&ndash;<latest>`.
- **Stamp:** `<p class="stamp">Readings taken <Month YYYY></p>`.

## 4. Verify

```bash
python3 .claude/skills/add-featured-project/scripts/check_portfolio.py
```

The checker compares the gauge with the sum of card stars. If the lamp repo
has stars, they are part of the gauge total but not on any card: pass
`--extra-stars <lamp stars>`. Fix and re-run until every line is ✓.

## 5. Report and commit

Report each change as before → after (only the numbers that moved). Commit or push
**only when asked**, with a message like `Refresh GitHub metrics (<Month YYYY>)`
plus a short body and the session's Co-Authored-By line.
