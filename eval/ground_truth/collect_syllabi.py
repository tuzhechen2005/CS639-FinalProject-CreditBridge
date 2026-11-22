"""Fetch the outside-course text for every ground-truth pair in pairs.json.

    python eval/ground_truth/collect_syllabi.py            # fetch missing ones
    python eval/ground_truth/collect_syllabi.py --refresh  # fetch all again

For each pair, writes `syllabi/<id>.txt`: the outside course's public text,
which is the `input` of its evaluation case. Two kinds of source:

- `outline_url`: a Madison College outline (outline.madisoncollege.edu):
  description plus competencies with their criteria.
- `catalog_url` + `catalog_code`: a CourseLeaf course catalog page (used by
  many US universities, e.g. catalog.uwm.edu, catalog.olemiss.edu): the
  course's catalog entry (title, credits, description, prerequisites).

Pairs with neither need the text saved to `syllabi/<id>.txt` by hand.
Standard library only.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
PAIRS_FILE = HERE / "pairs.json"
SYLLABI_DIR = HERE / "syllabi"
USER_AGENT = "Mozilla/5.0 (compatible; course-project syllabus fetcher)"


def text_of(fragment: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def parse_madison_college(page: str) -> dict:
    """Madison College 'Outline of Instruction' page -> description, credits, competencies."""
    title = re.search(r'<span class="course-page__title">(.*?)</span>', page, re.DOTALL)
    desc = re.search(r"<strong>Description</strong></div>\s*<div[^>]*>(.*?)</div>", page, re.DOTALL)
    credits = re.search(r"<strong>Total Credits</strong></div>\s*<div[^>]*>(.*?)</div>", page, re.DOTALL)
    competencies = []
    for item in re.findall(r"<li>(.*?)</li>", page, re.DOTALL):
        name = re.search(r'<div class="course-competency">(.*?)</div>', item, re.DOTALL)
        if not name:
            continue
        # Criteria come after the "Criteria" sub-section header; assessment strategies before it.
        _, _, after = item.partition("Criteria")
        criteria = [text_of(c) for c in re.findall(r'<div class="course-competency__item">(.*?)</div>', after, re.DOTALL)]
        competencies.append({"competency": text_of(name.group(1)), "criteria": [c for c in criteria if c]})
    if not desc or not competencies:
        raise ValueError("page layout not recognised (no description or competencies)")
    return {
        "title": text_of(title.group(1)) if title else "",
        "description": text_of(desc.group(1)),
        "credits": text_of(credits.group(1)) if credits else "",
        "competencies": competencies,
    }


def render(pair: dict, outline: dict) -> str:
    lines = [
        f"{pair['sending_school']} {pair['sending_course_code']} {outline['title'] or pair['sending_course_title']}",
        f"Credits: {outline['credits'] or pair.get('credits', '')}",
        "",
        "Description",
        outline["description"],
        "",
        "Course competencies (course outcomes)",
    ]
    for number, comp in enumerate(outline["competencies"], 1):
        lines.append(f"{number}. {comp['competency']}")
        lines.extend(f"   - {criterion}" for criterion in comp["criteria"])
    return "\n".join(lines) + "\n"


_COURSELEAF_SKIP = re.compile(
    r"^(Current Offerings:?|https?://\S+|Course Fees:?|\$[\d.,]+|Potentially offered with the following Instruction Type\(s\):?|"
    r"Lecture|Lab|Laboratory|Discussion|Seminar)$"
)


def parse_courseleaf(page: str, code: str) -> list[str]:
    """CourseLeaf catalog page -> the plain-text lines of one course's entry."""
    page = page.replace("\xa0", " ").replace("&#160;", " ")
    pattern = r'<div class="courseblock"(?:(?!<div class="courseblock").)*?(?:data-coursecode="{0}"|<strong>\s*{0}\b)'.format(
        re.escape(code)
    )
    start = re.search(pattern, page, re.DOTALL)
    if not start:
        raise ValueError(f"course {code} not found on the catalog page")
    end = page.find('<div class="courseblock"', start.start() + 10)
    block = page[start.start() : end if end > 0 else None]
    block = re.sub(r"(?s)<(script|style|button[^>]*aria-hidden)[^>]*>.*?</\1>", "", block)
    text = re.sub(r"<br\s*/?>|</(p|div|span|strong|button)>", "\n", block)
    text = html.unescape(re.sub(r"<[^>]+>", " ", text))
    lines, seen = [], set()
    for line in text.split("\n"):
        line = re.sub(r"\s+", " ", line).strip()
        if not line or _COURSELEAF_SKIP.match(line) or line in seen:
            continue
        seen.add(line)
        lines.append(line)
    # Re-join "Prerequisites:" style labels with the value on the next line.
    merged: list[str] = []
    for line in lines:
        if merged and merged[-1].endswith(":") and not line.endswith(":"):
            merged[-1] = f"{merged[-1]} {line}"
        else:
            merged.append(line)
    if len(merged) < 2:
        raise ValueError(f"course {code}: catalog entry has no description")
    return merged


def render_catalog(pair: dict, lines: list[str]) -> str:
    header = f"{pair['sending_school']} — course catalog entry"
    return "\n".join([header, "", *lines]) + "\n"


_page_cache: dict[str, str] = {}


def fetch(url: str) -> str:
    if url not in _page_cache:
        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(request, timeout=30) as response:
            _page_cache[url] = response.read().decode("utf-8")
    return _page_cache[url]


def collect(pair: dict) -> str:
    if pair.get("outline_url"):
        if "outline.madisoncollege.edu" not in pair["outline_url"]:
            raise ValueError(f"unsupported outline site {pair['outline_url']}")
        return render(pair, parse_madison_college(fetch(pair["outline_url"])))
    return render_catalog(pair, parse_courseleaf(fetch(pair["catalog_url"]), pair["catalog_code"]))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Fetch outside-course text for ground-truth pairs.")
    parser.add_argument("--refresh", action="store_true", help="Fetch again even if the file exists")
    args = parser.parse_args(argv)

    pairs = json.loads(PAIRS_FILE.read_text(encoding="utf-8"))["pairs"]
    SYLLABI_DIR.mkdir(exist_ok=True)
    failures = 0
    for pair in pairs:
        out = SYLLABI_DIR / f"{pair['id']}.txt"
        if out.exists() and not args.refresh:
            print(f"{pair['id']}: exists, skipped")
            continue
        if not pair.get("outline_url") and not (pair.get("catalog_url") and pair.get("catalog_code")):
            print(f"{pair['id']}: no source URL; save the syllabus text to {out.name} by hand")
            continue
        try:
            out.write_text(collect(pair), encoding="utf-8")
            print(f"{pair['id']}: wrote {out.relative_to(HERE)}")
        except (OSError, ValueError) as error:  # network/HTTP errors are OSError; layout changes are ValueError
            print(f"{pair['id']}: FAILED {error}", file=sys.stderr)
            failures += 1
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
