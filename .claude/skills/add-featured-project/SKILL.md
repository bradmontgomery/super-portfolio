---
name: add-featured-project
description: Add a GitHub repo to the super-portfolio page (docs/) as a new project card, update every hard-coded project count, add it to the README's Featured projects list, and run the consistency check. Use when the user wants to feature, add, or showcase a new project or repo in the portfolio.
argument-hint: <github-repo-url>
---

# Add a featured project

Adds one repo to `docs/index.html` and `README.md`. Most of the work is not the
card itself but the counts scattered around the page: several are spelled out
as words, and one is deliberately one less than the total. Finish with
`scripts/check_portfolio.py`, which catches anything you miss.

## 1. Gather facts (read-only)

```bash
gh repo view OWNER/REPO --json name,description,stargazerCount,forkCount,primaryLanguage,languages,createdAt,homepageUrl,url,repositoryTopics
gh repo view OWNER/REPO            # README: what it does, install/run command, controls, etc.
gh release list -R OWNER/REPO      # releases → a "Download" link
curl -sI <homepageUrl> | head -1   # only link a Site if it responds
```

If the repo is already listed in README.md, stop and tell the user.

## 2. Write the card

Copy an existing `<article class="card" …>` in `#grid` as a template. Conventions:

| Part | Rule |
|---|---|
| Position | Cards are ordered by stars, highest first. With a tie, put it next to other recent projects. |
| `data-tags` | Lowercase language, plus `django`, `pypi` (published on PyPI), `live` (has a homepage/demo) when they apply. Must include the `data-lang` value. |
| `data-stars` | Current star count; must equal the `<b>` in the star stat. |
| `card__forged` | `Forged <year the repo was created>` |
| `card__lang` | `data-lang="python"` etc., text with normal capitalization. |
| `card__desc` | 2–3 plain, concrete sentences in the voice of the existing cards: what it does and one interesting detail. Dry, not hype. The over-the-top machine theme lives in the page chrome, not here. |
| `card__tags` | Exactly 3 short lowercase topics. |
| `card__install` | `<code>` shows the short run/install command; the Copy button's `data-copy` holds the full command. Escape `&` as `&amp;`. |
| `card__meta` | Star stat (`star` when exactly 1). Fork stat only when forks > 0 (`fork` when 1). Links: `Site`, `Docs`, `Try it`, `Download` (releases/latest). More than one link is fine. |

## 3. New language?

If no other card uses this language:
- add a chip to `#filters` (before JavaScript is fine), e.g. `<button type="button" class="chip" data-filter="go" aria-pressed="false">Go</button>`
- add a badge color in `docs/css/machine.css` next to the other `.card__lang[data-lang=…]` rules
- add the language to the "Python, Rust, Go, and JavaScript" list in all 3 meta descriptions

## 4. Update every count

Let N = the README featured count after adding (grid cards + 1 for the
`doesbradstillhaveajob` lamp, which is not in the grid). In `docs/index.html`:

- 3 meta descriptions (`description`, `og:description`, `twitter:description`): the leading number word, e.g. "Thirteen"
- boot log: `&gt; N artifacts mounted` (digits)
- hero lede: "<Word> of those are below"
- gauge caption: "across the <word> featured projects" (lowercase)
- Registry note: "<Word> projects, oldest still running since 2012."
- filter chip: `All <N−1>` (digits; grid cards only)

If the new project is a different kind of thing, adjust the meta description
summary too (e.g. spy-driver added "an arcade game").

## 5. Stars, forks, span

If the new repo has stars or forks:
- star total: `id="starCount"` in the HTML **and** `var STARS` in `docs/js/machine.js` (must match). If the total gets near `SCALE`, raise `SCALE` to the next round hundred.
- Forks plate `data-count` and text = the sum of the card fork stats.

If its creation year is outside the current one, update the "Featured span" plate.
For a full refresh of every number, suggest `/refresh-github-metrics`.

## 6. README

Add `- https://github.com/OWNER/REPO` to the end of the "Featured projects" list.

## 7. Verify

```bash
python3 .claude/skills/add-featured-project/scripts/check_portfolio.py
```

Every line must be ✓. Fix and re-run until it exits 0. (If the lamp repo ever
has stars, pass `--extra-stars N`.)

## 8. Report and commit

Summarize the card and the count changes. Commit or push **only when asked**, with a message like:

```
Add <repo> to the featured projects

<One or two lines: what the card links to, counts bumped from X to Y, any CSS/chip additions.>
```

Then add the session's Co-Authored-By line.
