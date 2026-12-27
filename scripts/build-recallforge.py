#!/usr/bin/env python3
"""Compile the authored course into a RecallForge study pack.

The companion offline workbench is produced by `tf web` from this pack, so
the plugin remains the source of the study-kit artifact rather than a logo.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = json.loads((ROOT / "src" / "generated" / "content.json").read_text(encoding="utf-8"))
LEDGER = json.loads((ROOT / ".build" / "ledger.json").read_text(encoding="utf-8"))
BY_ID = {u["id"]: u for u in LEDGER["units"]}
OUT = ROOT / "recallforge"
OUT.mkdir(exist_ok=True)

OUTLINE_PREFIX = "ef2f0ac7edc107d4-"
MAP = {
    "p01": ["5"], "p02": ["6"], "p03": ["5"], "p04": ["5"],
    "l01": ["5"], "l02": ["6"], "l03": ["7"], "l04": ["8"], "l05": ["9"],
    "c01": ["12"], "c02": ["14"], "c03": ["17", "19", "23"], "c04": ["24", "25"],
    "c05": ["28", "31", "32"], "c06": ["33", "36", "37"], "c07": ["38"],
    "g01": ["42"], "g02": ["43"], "g03": ["44"], "g04": ["45", "48", "50"],
    "g05": ["51", "52"], "g06": ["53", "54", "55", "56"],
    "g07": ["59", "60", "62", "63", "64", "65"], "g08": ["66"],
    "g09": ["67"], "g10": ["68"],
    "t01": ["71", "72"], "t02": ["73", "74"], "t03": ["75", "76"],
    "t04": ["77", "78", "79", "80", "81"], "t05": ["82", "83", "86"], "t06": ["84", "85", "87"],
    "d01": ["90", "91"], "d02": ["92", "93"], "d03": ["94", "95", "96", "97"],
    "d04": ["98", "99", "100", "101"], "d05": ["102", "66"],
}


def quote_for(unit_id: str) -> str:
    raw = BY_ID[unit_id]["raw"]
    lines = raw.splitlines()
    for line in lines[1:]:
        q = line.lstrip("- ").strip()
        if len(q) >= 4 and q in raw:
            return q
    return lines[0].strip()


topics = []
profile_topics = []
for lid in CONTENT["order"]:
    lesson = CONTENT["lessons"][lid]
    refs = []
    for suffix in MAP.get(lid, []):
        uid = OUTLINE_PREFIX + suffix
        if uid not in BY_ID:
            raise SystemExit(f"Missing ledger unit {uid} for {lid}")
        refs.append({"unit": uid, "quote": quote_for(uid)})
    if not refs:
        raise SystemExit(f"No source refs for {lid}")
    blocks = [{
        "kind": "concept",
        "title": lesson["title"],
        "body": lesson["subtitle"] + "。学习目标：" + "；".join(lesson["objectives"]) + "。本节要点：" + lesson["plain"][:700]
    }]
    for f in lesson.get("formulas", []):
        # tf web's native formula renderer accepts only a small subset of
        # LaTeX. The companion workbench therefore keeps the formula name and
        # usage note as text; the main site (KaTeX) renders every formula.
        blocks.append({"kind": "paragraph", "text": f["name"] + "：" + f.get("note", "")})
    topics.append({
        "topic": lesson["title"],
        "scaffold": lesson["subtitle"],
        "refs": refs,
        "blocks": blocks
    })
    profile_topics.append({"name": lesson["title"], "kind": "理论"})

profile = {"courses": [{"name": "激光原理与激光技术", "topics": profile_topics}]}
pack = {
    "schema_version": "2.0",
    "course": "激光原理与激光技术",
    "title": "激光两书联合复习 · RecallForge 离线学习包",
    "duration": 180,
    "attribution": "据用户提供的四份激光联合复习资料与本站课程整理；配套离线学习工作台",
    "topics": topics
}
(OUT / "profile.json").write_text(json.dumps(profile, ensure_ascii=False, indent=2), encoding="utf-8")
(OUT / "pack.json").write_text(json.dumps(pack, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({"topics": len(topics), "noteBlocks": sum(1 for t in topics for b in t["blocks"] if b["kind"] == "paragraph"), "refs": sum(len(t["refs"]) for t in topics)}, ensure_ascii=False))
