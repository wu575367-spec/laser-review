#!/usr/bin/env python3
"""Extract the exercise bank and the 240-question fill-in library.

The source Markdown stays untouched.  The generated JSON keeps raw LaTeX so
the browser can render formulas with the bundled KaTeX build.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "sources"
OUT = ROOT / "src" / "generated"
OUT.mkdir(parents=True, exist_ok=True)


def split_numbered(lines: list[str]) -> list[tuple[int, str]]:
    items: list[tuple[int, list[str]]] = []
    for line in lines:
        m = re.match(r"^(\d+)\.\s+(.*)$", line.strip())
        if m:
            items.append((int(m.group(1)), [m.group(2)]))
        elif items and line.strip():
            items[-1][1].append(line.rstrip())
    return [(n, "\n".join(parts).strip()) for n, parts in items]


def parse_choice(prompt: str) -> tuple[str, list[dict]]:
    parts = re.split(r"(?:(?<=\s)|^)([A-D])\.\s+", prompt)
    stem = parts[0].strip()
    options = []
    for i in range(1, len(parts) - 1, 2):
        options.append({"key": parts[i], "text": parts[i + 1].strip()})
    return stem, options


def parse_choice_key(text: str) -> dict[int, str]:
    return {int(n): key for n, key in re.findall(r"(\d+)\.\s*([A-D])", text)}


def parse_inline_numbered(text: str, expected: int) -> dict[int, str]:
    """Parse inline answers such as `1.答案 2.答案 ...` without splitting decimals."""
    # Match sequentially: a decimal such as 2.405 is not a marker unless the
    # next expected question number is actually 2 (in which case `2.405`
    # would legitimately be `2.` followed by answer `405`).
    markers: list[tuple[int, int, int]] = []
    cursor = 0
    for wanted in range(1, expected + 1):
        pat = re.compile(r"(?:^|\s)" + str(wanted) + r"\.")
        m = pat.search(text, cursor)
        if not m:
            break
        start = m.start()
        while start < len(text) and text[start].isspace():
            start += 1
        markers.append((wanted, start, start + len(str(wanted)) + 1))
        cursor = start + len(str(wanted)) + 1
    out: dict[int, str] = {}
    for idx, (n, _start, end) in enumerate(markers):
        next_start = markers[idx + 1][1] if idx + 1 < len(markers) else len(text)
        out[n] = text[end:next_start].strip()
    if len(out) != expected:
        raise ValueError(f"expected {expected} inline answers, parsed {len(out)}: {list(out)}")
    return out


def parse_specials(lines: list[str]) -> list[dict]:
    start = next(i for i, l in enumerate(lines) if l.startswith("# 一、专项练习"))
    end = next(i for i, l in enumerate(lines) if l.startswith("# 二、综合卷一"))
    region = "\n".join(lines[start:end])
    raw_sets = re.split(r"(?m)^## 专项", region)[1:]
    sets: list[dict] = []
    for raw_set in raw_sets:
        first, rest = raw_set.split("\n", 1)
        cur = {"kind": "special", "id": f"special-{len(sets)+1}", "title": "专项" + first.strip(), "groups": []}
        sets.append(cur)
        qpart, apart = rest.split("<details>", 1)
        apart = apart.split("</details>", 1)[0]
        apart = re.sub(r"^\s*<summary>.*?</summary>\s*", "", apart, flags=re.S).strip()
        for raw_group in re.split(r"(?m)^### ", qpart)[1:]:
            gfirst, grest = raw_group.split("\n", 1)
            gtitle = gfirst.strip()
            kind = "choice" if gtitle.startswith("选择") else "short" if gtitle.startswith("简答") else "calc"
            group = {"kind": kind, "title": gtitle, "questions": []}
            cur["groups"].append(group)
            for num, text in split_numbered(grest.splitlines()):
                if kind == "choice":
                    stem, opts = parse_choice(text)
                    if len(opts) != 4:
                        raise ValueError(f"{cur['id']} choice {num}: parsed {len(opts)} options: {text[:80]}")
                    group["questions"].append({"id": f"{cur['id']}-{kind}-{num}", "number": num, "type": "choice", "prompt": stem, "options": opts})
                else:
                    group["questions"].append({"id": f"{cur['id']}-{kind}-{num}", "number": num, "type": kind, "prompt": text})
        key_text = next((ln for ln in apart.splitlines() if ln.strip().startswith("选择：")), "")
        keys = parse_choice_key(key_text)
        short_m = re.search(r"(?ms)^简答：\s*\n(.*?)(?=^计算：|\Z)", apart)
        calc_m = re.search(r"(?ms)^计算：\s*\n?(.*)\Z", apart)
        short_answers = dict(split_numbered(short_m.group(1).splitlines())) if short_m else {}
        calc_answers = dict(split_numbered(calc_m.group(1).splitlines())) if calc_m else {}
        for group in cur["groups"]:
            group["answerRaw"] = apart
            for q in group["questions"]:
                if group["kind"] == "choice":
                    q["answer"] = keys.get(q["number"], "")
                    q["answerRaw"] = q["answer"]
                elif group["kind"] == "short":
                    q["answerRaw"] = short_answers.get(q["number"], "")
                else:
                    q["answerRaw"] = calc_answers.get(q["number"], "")
    return sets


SECTION_LABELS = [
    ("fill", "填空"),
    ("choice", "选择"),
    ("short", "简答"),
    ("calc", "计算"),
    ("comprehensive", "综合题"),
]


def section_kind(title: str) -> str:
    if "填空" in title:
        return "fill"
    if "选择" in title:
        return "choice"
    if "简答" in title:
        return "short"
    if "计算" in title:
        return "calc"
    return "comprehensive"


def parse_paper(lines: list[str], heading_prefix: str, paper_id: str) -> dict:
    start = next(i for i, l in enumerate(lines) if l.startswith(heading_prefix))
    end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("# ")), len(lines))
    block = lines[start:end]
    title = block[0].lstrip("# ").strip()
    title = re.sub(r"^[一二三四五六七八九十]+、", "", title).strip()
    m = re.search(r"综合卷[一二]", title)
    short_title = m.group(0) if m else title
    sections: list[dict] = []
    cur = None
    raw_q: list[str] = []
    ans_raw: list[str] = []
    in_answers = False
    for line in block[1:]:
        if line.startswith("## "):
            if cur is not None:
                cur["raw"] = "\n".join(raw_q).strip()
            cur = {"kind": section_kind(line), "title": line[3:].strip(), "raw": ""}
            sections.append(cur)
            raw_q = []
            continue
        if line.startswith("<details>"):
            if cur is not None:
                cur["raw"] = "\n".join(raw_q).strip()
            in_answers = True
            ans_raw = []
            continue
        if line.startswith("</details>"):
            in_answers = False
            continue
        if cur is None:
            continue
        if in_answers:
            if line.startswith("<summary>"):
                continue
            ans_raw.append(line)
        else:
            raw_q.append(line)
    if cur is not None and not cur["raw"]:
        cur["raw"] = "\n".join(raw_q).strip()
    answer_all = "\n".join(ans_raw).strip()

    # Parse the answer block into labelled chunks.
    chunks: dict[str, str] = {}
    labels = [("fill", "一、填空："), ("choice", "二、选择："), ("short", "三、简答"), ("calc", "四、计算："), ("comprehensive", "五、")]
    positions = []
    for kind, label in labels:
        pos = answer_all.find(label)
        if pos >= 0:
            positions.append((pos, kind, label))
    positions.sort()
    for idx, (pos, kind, label) in enumerate(positions):
        next_pos = positions[idx + 1][0] if idx + 1 < len(positions) else len(answer_all)
        chunk = answer_all[pos:next_pos].strip()
        chunk = chunk[len(label):].strip() if chunk.startswith(label) else chunk
        # short label includes extra text like `简答要点：`
        if kind == "short" and "：" in chunk[:12]:
            chunk = chunk.split("：", 1)[1].strip()
        chunks[kind] = chunk

    for sec in sections:
        kind = sec["kind"]
        q_lines = sec["raw"].splitlines()
        ans_chunk = chunks.get(kind, "")
        sec["answerRaw"] = ans_chunk
        if kind == "comprehensive":
            sec["questions"] = [{"id": f"{paper_id}-comp-1", "number": 1, "type": "comprehensive", "prompt": sec["raw"], "answerRaw": ans_chunk}]
            continue
        numbered_q = split_numbered(q_lines)
        qs = []
        if kind == "fill":
            answers = parse_inline_numbered(ans_chunk, len(numbered_q))
            for num, prompt in numbered_q:
                qs.append({"id": f"{paper_id}-fill-{num}", "number": num, "type": "fill", "prompt": prompt, "answerRaw": answers.get(num, "")})
        elif kind == "choice":
            keys = parse_choice_key(ans_chunk)
            for num, prompt in numbered_q:
                stem, opts = parse_choice(prompt)
                qs.append({"id": f"{paper_id}-choice-{num}", "number": num, "type": "choice", "prompt": stem, "options": opts, "answer": keys.get(num, ""), "answerRaw": keys.get(num, "")})
        else:
            numbered_a = dict(split_numbered(ans_chunk.splitlines()))
            for num, prompt in numbered_q:
                qs.append({"id": f"{paper_id}-{kind}-{num}", "number": num, "type": kind, "prompt": prompt, "answerRaw": numbered_a.get(num, "")})
        sec["questions"] = qs
    return {"kind": "paper", "id": paper_id, "title": title, "shortTitle": short_title, "sections": sections, "answerRaw": answer_all}


def parse_part3() -> dict:
    lines = (SRC / "part3-practice.md").read_text(encoding="utf-8").splitlines()
    specials = parse_specials(lines)
    p1 = parse_paper(lines, "# 二、综合卷一", "paper-1")
    p2 = parse_paper(lines, "# 三、综合卷二", "paper-2")
    return {"specials": specials, "papers": [p1, p2]}


def parse_part4() -> dict:
    lines = (SRC / "part4-fillbank.md").read_text(encoding="utf-8").splitlines()
    groups: list[dict] = []
    cur = None
    mode = "questions"
    for line in lines:
        if line.startswith("## 第") and "组" in line and "答案" not in line:
            m = re.match(r"## 第.+组\s+(.*?)（(\d+)[—–-](\d+)）", line)
            title = m.group(1) if m else line[3:].strip()
            cur = {"id": f"fill-group-{len(groups)+1}", "title": title, "from": int(m.group(2)) if m else 0, "to": int(m.group(3)) if m else 0, "questions": []}
            groups.append(cur)
            mode = "questions"
            continue
        if line.startswith("### ") and "答案" in line:
            mode = "answers"
            continue
        if cur is None:
            continue
        m = re.match(r"^(\d+)\.\s+(.*)$", line.strip())
        if not m:
            continue
        num = int(m.group(1))
        text = m.group(2).strip()
        if mode == "questions":
            cur["questions"].append({"id": f"fill-{num}", "number": num, "prompt": text})
        else:
            q = next((q for q in cur["questions"] if q["number"] == num), None)
            if q is not None:
                q["answerRaw"] = text
    allq = [q for g in groups for q in g["questions"]]
    for q in allq:
        q["blanks"] = len(re.findall(r"_{3,}", q["prompt"]))
        q.setdefault("answerRaw", "")
    return {"groups": groups, "total": len(allq)}


def main():
    practice = parse_part3()
    fills = parse_part4()
    # Independent audit corrections for the practice bank.
    for s in practice["specials"]:
        for g in s["groups"]:
            for q in g["questions"]:
                qid = q["id"]
                if qid == "special-1-choice-4":
                    # A and C in the source were algebraically identical; make C a
                    # genuine distractor so the single-choice key is unambiguous.
                    for opt in q["options"]:
                        if opt["key"] == "C":
                            opt["sourceText"] = opt["text"]
                            opt["text"] = r"\(\alpha-\frac{1}{2L}\ln\frac{1}{R_1R_2}\)"
                    q["corrected"] = True
                    q["note"] = "原稿 C 与 A 代数恒等，已把 C 改为负号干扰项；正确答案仍是 A。"
                if qid == "special-6-calc-1":
                    q["sourceAnswerRaw"] = q.get("answerRaw", "")
                    q["answerRaw"] = r"\(n_1^2=1.465^2=2.146225\)，\(n_2^2=1.46^2=2.1316\)，故 \(NA=\sqrt{2.146225-2.1316}=\sqrt{0.014625}\approx0.1209\)；\(V=2\pi\times4.1/1.31\times0.1209\approx2.378<2.405\)，仍为单模。"
                    q["corrected"] = True
                    q["note"] = "原稿把 1.465² 写成 2.145225，导致 NA、V 偏小；结论仍为单模。"
                if qid in {"special-4-calc-2", "paper-1-calc-4", "paper-2-calc-3"}:
                    q["note"] = "0.88 的峰值因子对应 sech² 强度脉冲；若按矩形脉冲近似，可直接用 E/Δt。"
                if qid == "special-3-short-4":
                    q["sourceAnswerRaw"] = q.get("answerRaw", "")
                    q["answerRaw"] = r"线宽极限由自发辐射相位噪声决定，肖洛-汤斯公式（FWHM 口径）\(\Delta\nu_{ST}=\pi h\nu(\Delta\nu_c)^2/P\)。实际线宽还受温度、机械振动、泵浦噪声、腔长漂移等限制，通常远大于理论极限。"
                    q["corrected"] = True
                    q["note"] = "原稿系数写 2π；按通行 FWHM 口径为 π，且不同教材对线宽/无源腔线宽定义可能差 2 倍，考试以老师口径为准。"
    practice["auditNotes"] = [
        "综合卷一填空实际有 21 个空（原卷标称 20 分、每空 1 分）；本站保留原题并标注实际空数。",
        "部分调 Q 峰值功率题使用 0.88E/Δt，其中 0.88 对应 sech² 强度脉冲；矩形脉冲近似为 E/Δt。",
        "已修正原稿专项一选择 4 的重复选项、专项六计算 1 的平方运算，以及专项三简答 4 的线宽系数口径。"
    ]
    for p in practice["papers"]:
        if p["id"] == "paper-1":
            for sec in p["sections"]:
                if sec["kind"] == "fill":
                    sec["title"] = "一、填空（原卷标称 20 分；实际 21 空，每空 1 分）"
            p["metaNote"] = "原卷标称 100 分，但填空实际 21 空、按每空 1 分计为 21 分；保留原题用于练习，不把标称分值当作自动评分。"
    # Corrections and examiner notes found during the independent content audit.
    corrections = {
        224: "临界腔（g₁g₂=1 属于临界腔；“非稳”是 g₁g₂<0 或 >1，不能并列）",
    }
    notes = {
        116: "1/2 的系数取决于能级模型和 Δnᵢ 的定义；若 Δnᵢ 是初始反转粒子数密度，常写 E≈hνVΔnᵢ。考试按老师给定模型作答。",
        137: "此处 Δν 指被锁定的总光谱宽度；更严谨地写 Δt∼1/(NΔν_q)，其中纵模间隔 Δν_q=c/(2nL)。",
    }
    for group in fills["groups"]:
        for q in group["questions"]:
            n = q["number"]
            if n in corrections:
                q["sourceAnswerRaw"] = q.get("answerRaw", "")
                q["answerRaw"] = corrections[n]
                q["corrected"] = True
            if n in notes:
                q["note"] = notes[n]
    (OUT / "practice.json").write_text(json.dumps(practice, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT / "fills.json").write_text(json.dumps(fills, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"specials": len(practice["specials"]), "papers": len(practice["papers"]), "fillQuestions": fills["total"], "fillGroups": len(fills["groups"])}, ensure_ascii=False))
    for s in practice["specials"]:
        for g in s["groups"]:
            missing = [q["number"] for q in g["questions"] if not q.get("answerRaw")]
            print(s["id"], g["kind"], len(g["questions"]), "missingAnswers", missing)
    for p in practice["papers"]:
        for sec in p["sections"]:
            missing = [q["number"] for q in sec["questions"] if not q.get("answerRaw")]
            print(p["id"], sec["kind"], len(sec["questions"]), "missingAnswers", missing)
    print("fill missing answers", [q["id"] for g in fills["groups"] for q in g["questions"] if not q.get("answerRaw")])


if __name__ == "__main__":
    main()
