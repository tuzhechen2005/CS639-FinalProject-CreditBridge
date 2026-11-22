"""Collect one department's courses from the public UW–Madison Guide.

    python -m app.matching.catalog.scrape_guide comp_sci
    python -m app.matching.catalog.scrape_guide comp_sci --html saved_page.html

Run from `backend/`. Writes `app/matching/catalog/data/<subject>.json`, which
the catalog loader (next step) chunks, embeds and stores in `catalog_chunks`.

Field names follow the Ed-Fi `Course` entity loosely (code, title, credits,
description, learning outcomes); we do not claim Ed-Fi compliance.

Standard library only, so it needs no extra dependencies.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
import urllib.request
from datetime import UTC, datetime
from pathlib import Path

GUIDE_URL = "https://guide.wisc.edu/courses/{subject}/"
USER_AGENT = "Mozilla/5.0 (compatible; course-project catalog fetcher)"
DATA_DIR = Path(__file__).parent / "data"

_BLOCK_RE = re.compile(r'<div class="courseblock">(.*?)(?=<div class="courseblock">|\Z)', re.DOTALL)
_FIELD_RE = {
    "code": re.compile(r'<span class="courseblockcode">(.*?)</span>', re.DOTALL),
    "title": re.compile(r'<p class="courseblocktitle[^"]*">(.*?)</p>', re.DOTALL),
    "credits": re.compile(r'<p class="courseblockcredits">(.*?)</p>', re.DOTALL),
    "description": re.compile(r'<p class="courseblockdesc[^"]*">(.*?)</p>', re.DOTALL),
}
# An "extra" is <span class="cbextra-label"><strong>Label: </strong></span><span class="cbextra-data">...</span>
_EXTRA_RE = re.compile(
    r'<span class="cbextra-label"><strong>([^<]+?):\s*</strong></span>(?:\s*</strong></span>)*\s*'
    r'<span class="cbextra-data">(.*?)</span></p>',
    re.DOTALL,
)
_CREDITS_RE = re.compile(r"(\d+)(?:\s*-\s*(\d+))?\s*credits?", re.IGNORECASE)
_OUTCOME_RE = re.compile(r"^\s*(\d+)\.\s*(.*)$", re.DOTALL)


def clean(fragment: str) -> str:
    """HTML fragment -> plain text with single spaces (keeps line breaks from <br>)."""
    text = re.sub(r"<br\s*/?>", "\n", fragment)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text).replace("\u200b", "").replace("\xa0", " ")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.split("\n")]
    return "\n".join(lines).strip()


def normalize_code(raw: str) -> list[str]:
    """'E C E/COMP SCI  252' -> ['E C E 252', 'COMP SCI 252']."""
    text = re.sub(r"\s+", " ", clean(raw))
    match = re.match(r"^(.*?)\s+(\d+)$", text)
    if not match:
        return [text]
    subjects, number = match.groups()
    return [f"{s.strip()} {number}" for s in subjects.split("/") if s.strip()]


def parse_outcomes(text: str) -> list[dict]:
    """'1. Do X.\\nAudience: Undergraduate\\n\\n2. ...' -> [{'text': 'Do X.', 'audience': 'Undergraduate'}, ...]."""
    outcomes = []
    for part in re.split(r"\n\s*\n", text):
        part = part.strip()
        if not part:
            continue
        audience = None
        audience_match = re.search(r"\n?Audience:\s*(.+)$", part)
        if audience_match:
            audience = audience_match.group(1).strip()
            part = part[: audience_match.start()].strip()
        number_match = _OUTCOME_RE.match(part)
        body = number_match.group(2) if number_match else part
        body = re.sub(r"\s+", " ", body).strip()
        if body:
            outcomes.append({"text": body, "audience": audience})
    return outcomes


def parse_course(block: str, subject_label: str) -> dict | None:
    code_match = _FIELD_RE["code"].search(block)
    title_match = _FIELD_RE["title"].search(block)
    if not code_match or not title_match:
        return None
    codes = normalize_code(code_match.group(1))
    course_id = next((c for c in codes if c.startswith(subject_label + " ")), codes[-1])

    title_text = clean(title_match.group(1))
    title = title_text.split("—", 1)[1].strip() if "—" in title_text else title_text

    credits_text = clean(_FIELD_RE["credits"].search(block).group(1)) if _FIELD_RE["credits"].search(block) else ""
    credits_match = _CREDITS_RE.search(credits_text)
    min_credits = int(credits_match.group(1)) if credits_match else None
    max_credits = int(credits_match.group(2) or credits_match.group(1)) if credits_match else None

    desc_match = _FIELD_RE["description"].search(block)
    description = re.sub(r"\s+", " ", clean(desc_match.group(1))) if desc_match else ""

    extras = {label.strip(): clean(data) for label, data in _EXTRA_RE.findall(block)}

    return {
        "id": course_id,
        "cross_listed_ids": [c for c in codes if c != course_id],
        "number": int(re.search(r"(\d+)$", course_id).group(1)),
        "title": title,
        "min_credits": min_credits,
        "max_credits": max_credits,
        "description": description,
        "requisites": re.sub(r"\s+", " ", extras.get("Requisites", "")) or None,
        "designations": [d for d in extras.get("Course Designation", "").split("\n") if d] or [],
        "repeatable": extras.get("Repeatable for Credit"),
        "last_taught": extras.get("Last Taught"),
        "learning_outcomes": parse_outcomes(extras.get("Learning Outcomes", "")),
    }


def parse_courses(page_html: str, subject_label: str) -> list[dict]:
    courses = []
    seen = set()
    for block in _BLOCK_RE.findall(page_html):
        course = parse_course(block, subject_label)
        if course and course["id"] not in seen:
            seen.add(course["id"])
            courses.append(course)
    return courses


def fetch(subject: str) -> str:
    request = urllib.request.Request(GUIDE_URL.format(subject=subject), headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read().decode("utf-8")


def subject_label_for(subject: str) -> str:
    """URL slug -> Guide code prefix: 'comp_sci' -> 'COMP SCI', 'math' -> 'MATH'."""
    return subject.replace("_", " ").upper()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("subject", help="Guide subject slug, e.g. comp_sci or math")
    parser.add_argument("--html", type=Path, help="Parse a saved page instead of fetching")
    parser.add_argument("--out", type=Path, help="Output JSON path (default: data/<subject>.json)")
    args = parser.parse_args(argv)

    page = args.html.read_text(encoding="utf-8") if args.html else fetch(args.subject)
    label = subject_label_for(args.subject)
    courses = parse_courses(page, label)
    if not courses:
        print("No courses found: the Guide page layout may have changed.", file=sys.stderr)
        return 1

    out = args.out or DATA_DIR / f"{args.subject}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "source": GUIDE_URL.format(subject=args.subject),
        "retrieved_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "subject": label,
        "course_count": len(courses),
        "courses": courses,
    }
    out.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    with_outcomes = sum(1 for c in courses if c["learning_outcomes"])
    print(f"{len(courses)} courses ({with_outcomes} with learning outcomes) -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
