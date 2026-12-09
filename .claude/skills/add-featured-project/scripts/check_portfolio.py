#!/usr/bin/env python3
"""Read-only consistency check for the super-portfolio page.

Verifies that every hard-coded count in docs/ agrees with the README's
"Featured projects" list and with the cards themselves. Prints one line per
check and exits 1 if any check fails.

Usage: python3 check_portfolio.py [--root PATH] [--extra-stars N]

--extra-stars covers stars on featured repos that have no card (the
doesbradstillhaveajob "lamp"); the gauge total should equal the card stars
plus this number.
"""

import argparse
import re
import sys
from pathlib import Path

WORDS = (
    "zero one two three four five six seven eight nine ten eleven twelve "
    "thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty "
    "twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six "
    "twenty-seven twenty-eight twenty-nine thirty"
).split()
WORD_TO_NUM = {w: i for i, w in enumerate(WORDS)}
NUM_WORD_RE = r"\b(" + "|".join(sorted(WORDS[2:], key=len, reverse=True)) + r")\b"

results = []


def check(label, ok, detail=""):
    results.append(ok)
    mark = "✓" if ok else "✗"
    print(f"  {mark} {label}" + (f"  ({detail})" if detail else ""))


def norm(url):
    return url.strip().rstrip("/").lower()


def main():
    default_root = Path(__file__).resolve().parents[4]
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", type=Path, default=default_root)
    ap.add_argument("--extra-stars", type=int, default=0)
    args = ap.parse_args()

    root = args.root
    html = (root / "docs/index.html").read_text()
    js = (root / "docs/js/machine.js").read_text()
    css = (root / "docs/css/machine.css").read_text()
    readme = (root / "README.md").read_text()

    # README featured list
    section = readme.split("## Featured projects", 1)[-1]
    featured = [norm(u) for u in re.findall(r"^\s*[-*]\s+(https://github\.com/[^\s)]+)", section, re.M)]
    total = len(featured)
    print(f"README lists {total} featured repos")

    # Grid cards
    cards = re.findall(r'<article class="card(?:\s[^"]*)?"[^>]*>.*?</article>', html, re.S)
    n_cards = len(cards)
    print(f"Grid has {n_cards} cards\n")

    print("Counts")
    check("README repos = grid cards + 1 (lamp)", total == n_cards + 1, f"{total} vs {n_cards}+1")

    m = re.search(r'data-filter="all"[^>]*>All (\d+)<', html)
    check('"All N" chip = grid cards', bool(m) and int(m.group(1)) == n_cards,
          f"chip {m.group(1) if m else 'missing'}, cards {n_cards}")

    m = re.search(r"&gt; (\d+) artifacts mounted", html)
    check("boot log artifacts = total", bool(m) and int(m.group(1)) == total,
          f"{m.group(1) if m else 'missing'}")

    metas = re.findall(r'<meta (?:name|property)="(?:og:|twitter:)?description" content="([^"]*)"', html)
    check("3 meta descriptions present", len(metas) == 3, f"found {len(metas)}")
    for i, content in enumerate(metas, 1):
        words = re.findall(NUM_WORD_RE, content, re.I)
        nums = [WORD_TO_NUM[w.lower()] for w in words]
        check(f"meta description #{i} count word = total", nums == [total], ", ".join(words) or "no number word")

    phrases = {
        "hero lede": r"(\w[\w-]*) of\s+those are below",
        "gauge caption": r"across the (\w[\w-]*) featured",
        "registry note": r"(\w[\w-]*) projects, oldest",
    }
    for label, pat in phrases.items():
        m = re.search(pat, html)
        word = m.group(1) if m else None
        check(f"{label} count word = total", bool(word) and WORD_TO_NUM.get(word.lower()) == total,
              word or "phrase missing")

    print("\nStars & forks")
    card_stars, card_forks, langs, links = [], [], set(), []
    before = len(results)
    for card in cards:
        name = re.search(r'class="card__name"><a href="([^"]+)"', card)
        name = name.group(1) if name else "?"
        ds = int(re.search(r'data-stars="(\d+)"', card).group(1))
        sb = re.search(r'stat--star"><b>(\d+)</b> (stars?)<', card)
        if not sb or int(sb.group(1)) != ds:
            check(f"data-stars matches star stat: {name}", False, f"data-stars {ds}, stat {sb.group(1) if sb else 'missing'}")
        elif (sb.group(2) == "star") != (ds == 1):
            check(f"star plural: {name}", False, f"{ds} {sb.group(2)}")
        fb = re.search(r'stat--fork"><b>(\d+)</b> (forks?)<', card)
        if fb and (fb.group(2) == "fork") != (fb.group(1) == "1"):
            check(f"fork plural: {name}", False, f"{fb.group(1)} {fb.group(2)}")
        if fb and fb.group(1) == "0":
            check(f"no zero-fork stat: {name}", False)
        card_stars.append(ds)
        card_forks.append(int(fb.group(1)) if fb else 0)
        lang = re.search(r'card__lang" data-lang="([^"]+)"', card)
        if lang:
            langs.add(lang.group(1))
            tags = re.search(r'data-tags="([^"]*)"', card).group(1).split()
            if lang.group(1) not in tags:
                check(f"data-tags include language: {name}", False, f"{lang.group(1)} not in {tags}")
        links.append(norm(name))
    if len(results) == before:
        check("per-card star/fork stats, plurals, and language tags", True, f"{n_cards} cards")
    check("cards ordered by stars (high to low)", card_stars == sorted(card_stars, reverse=True),
          " ".join(map(str, card_stars)))

    sc = re.search(r'id="starCount">(\d+)<', html)
    js_m = re.search(r"var STARS = (\d+), SCALE = (\d+)", js)
    expected = sum(card_stars) + args.extra_stars
    check("#starCount = STARS in machine.js", bool(sc and js_m) and sc.group(1) == js_m.group(1),
          f"html {sc.group(1) if sc else '?'}, js {js_m.group(1) if js_m else '?'}")
    check("star total = sum of card stars (+ --extra-stars)", bool(js_m) and int(js_m.group(1)) == expected,
          f"STARS {js_m.group(1) if js_m else '?'}, expected {expected}")
    check("STARS < SCALE (gauge not pinned)", bool(js_m) and int(js_m.group(1)) < int(js_m.group(2)),
          f"{js_m.group(1)} / {js_m.group(2)}" if js_m else "")

    fp = re.search(r'<dt>Forks</dt><dd data-count="(\d+)">(\d+)</dd>', html)
    check("Forks plate = sum of card forks", bool(fp) and int(fp.group(1)) == sum(card_forks),
          f"plate {fp.group(1) if fp else '?'}, sum {sum(card_forks)}")
    for label in ("Forks", "Public repos", "Followers"):
        p = re.search(rf'<dt>{label}</dt><dd data-count="(\d+)">(\d+)</dd>', html)
        check(f"{label} plate data-count = text", bool(p) and p.group(1) == p.group(2))

    print("\nLanguages & links")
    for lang in sorted(langs):
        check(f"'{lang}' has a CSS color", f'.card__lang[data-lang="{lang}"]' in css)
        check(f"'{lang}' has a filter chip", f'data-filter="{lang}"' in html)
    missing = [l for l in links if l not in featured]
    check("every card's repo is in the README", not missing, ", ".join(missing))
    lamp = re.search(r'class="lamp__links">.*?href="(https://github\.com/[^"]+)"', html, re.S)
    check("lamp repo is in the README", bool(lamp) and norm(lamp.group(1)) in featured)
    unshown = [f for f in featured if f not in links and not (lamp and f == norm(lamp.group(1)))]
    check("every README repo appears on the page", not unshown, ", ".join(unshown))

    failed = results.count(False)
    print(f"\n{len(results) - failed} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
