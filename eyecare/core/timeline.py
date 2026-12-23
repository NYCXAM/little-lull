"""Privacy-safe chronological usage timeline with segment drill-down and feedback hooks.

Stores ONLY task and scene labels, timestamps, numerical feature averages, and decision notes.
Never stores window titles, URLs, file names, process names, or raw images.
"""
from eyecare.core.scenes import CHOICES, COARSE

TASK_LABELS = ("阅读", "编程编辑", "视频", "游戏", "其他", "休息", "暂停")
FEEDBACK_TASKS = ("阅读", "编程编辑", "视频", "游戏", "其他")
MAX_ENTRIES = 120


def classify_coarse_task(ctx, scene_name):
    if ctx in ("fight", "fps", "immersive"):
        return "游戏"
    if ctx == "rest":
        return "休息"
    if ctx in ("locked", "sleep"):
        return "暂停"
    if ctx == "video" or scene_name == "疑似视频":
        return "视频"
    if ctx == "code" or scene_name == "疑似编辑":
        return "编程编辑"
    if ctx == "pdf" or scene_name == "疑似阅读":
        return "阅读"
    return "其他"


def _empty_segment(seg_id, now, task, confidence, round_id, scene=""):
    ts = now.timestamp()
    return dict(
        kind="segment",
        id=seg_id,
        round_id=round_id,
        start_ts=ts,
        end_ts=ts,
        start_label=now.strftime("%H:%M"),
        duration_s=0,
        task=task,
        scene=scene,
        original_task=task,
        confidence=confidence,
        user_label=None,
        load_delta=dict(near=0.0, glare=0.0, dynamic=0.0, interaction=0.0, cumulative=0.0),
        visual=dict(frames=0, bright=0.0, contrast=0.0, text=0.0, local_density=0.0,
                    height_sum=0.0, height_n=0, change=0.0, cluster=0.0, night=0, small=0),
        inputs=dict(ticks=0, low=0, normal=0, elevated=0, high=0, effort=0.0,
                    active=0, typing=0, wheel=0, pad=0),
        ctx_hints=dict(code=0, pdf=0, game=0),
        notes=[],
    )


def segment_feature_vector(seg):
    """Extract a 15-dim bounded numeric feature vector for local TaskClassifier training."""
    v = seg.get("visual", {})
    inp = seg.get("inputs", {})
    hints = seg.get("ctx_hints", {})
    vf = max(1, v.get("frames", 0))
    it = max(1, inp.get("ticks", 0))
    has_v = v.get("frames", 0) > 0
    return [
        round(v.get("text", 0.0) / vf, 4) if has_v else 0.0,
        round(v.get("local_density", 0.0) / vf, 4) if has_v else 0.0,
        round(v.get("small", 0) / vf, 4) if has_v else 0.0,
        round(v.get("bright", 0.0) / vf, 4) if has_v else 0.0,
        round(v.get("contrast", 0.0) / vf, 4) if has_v else 0.0,
        round(v.get("change", 0.0) / vf, 4) if has_v else 0.0,
        round(min(1.0, (v.get("cluster", 0.0) / vf) / 6.0), 4) if has_v else 0.0,
        round(inp.get("typing", 0) / it, 4),
        round(inp.get("wheel", 0) / it, 4),
        round(inp.get("active", 0) / it, 4),
        round(inp.get("effort", 0.0) / it, 4),
        round(inp.get("pad", 0) / it, 4),
        round(hints.get("code", 0) / it, 4),
        round(hints.get("pdf", 0) / it, 4),
        round(hints.get("game", 0) / it, 4),
    ]


def segment_summary(seg):
    """Produce human-readable drill-down details for a clicked timeline segment."""
    if seg.get("kind") != "segment":
        return dict(
            headline=f"{seg.get('time_label', '')} · {seg.get('title', '')}",
            load_text="",
            signal_text="",
            decision_text=seg.get("detail", ""),
            can_feedback=False,
        )
    dur = int(seg.get("duration_s", 0))
    span = f"{dur // 60} 分 {dur % 60} 秒" if dur >= 60 else f"{dur} 秒"
    ld = seg.get("load_delta", {})
    total_ld = sum(ld.values()) or 1.0
    dim_names = (("near", "近距文字"), ("glare", "亮度刺激"), ("dynamic", "动态画面"),
                 ("interaction", "持续交互"), ("cumulative", "累积时长"))
    parts = [f"{label} {ld.get(k, 0.0) / total_ld:.0%}（{ld.get(k, 0.0):.0f}s）"
             for k, label in dim_names if ld.get(k, 0.0) >= 0.5]
    load_text = " · ".join(parts) if parts else "该段几乎无新增负荷"

    v = seg.get("visual", {})
    vf = v.get("frames", 0)
    if vf > 0:
        avg_h = f"{v['height_sum'] / v['height_n']:.0f} px" if v.get("height_n", 0) else "未知"
        vis_text = (f"画面：亮区均值 {v['bright'] / vf:.0%} · 类文字 {v['text'] / vf:.0%} · "
                    f"行高 {avg_h} · 变化率 {v['change'] / vf:.0%}")
    else:
        vis_text = "画面：该段未采样或画面未知"

    inp = seg.get("inputs", {})
    it = max(1, inp.get("ticks", 0))
    if inp.get("ticks", 0) > 0:
        hi_pct = (inp.get("elevated", 0) + inp.get("high", 0)) / it
        act_pct = inp.get("active", 0) / it
        inp_text = (f"输入：活跃占比 {act_pct:.0%} · 偏高/高强度 {hi_pct:.0%} · "
                    f"滚动 {inp.get('wheel', 0)}s · 手柄 {inp.get('pad', 0)}s")
    else:
        inp_text = "输入：无有效输入统计"

    notes = seg.get("notes") or []
    decision_text = "\n".join(notes) if notes else "该段期间未触发提醒推迟或提前抢点。"
    name = seg.get("scene") or seg.get("task", "其他")
    fb_tag = ""
    if seg.get("user_label") == "correct":
        fb_tag = " · 已确认识别准确"
    elif seg.get("user_label"):
        fb_tag = f" · 已纠正为「{seg['user_label']}」"
    return dict(
        headline=f"{seg.get('start_label', '')} · {name}（{span}，置信度{seg.get('confidence', '中')}{fb_tag}）",
        load_text="负荷来源：" + load_text,
        signal_text=vis_text + "\n" + inp_text,
        decision_text=decision_text,
        can_feedback=seg.get("task") in FEEDBACK_TASKS or seg.get("original_task") in FEEDBACK_TASKS,
    )


class Timeline:
    """Rolling same-day chronological timeline of usage segments and decision events."""

    def __init__(self, day, saved=None):
        self.day = str(day)
        saved = saved if isinstance(saved, dict) and saved.get("day") == self.day else {}
        self.next_id = int(saved.get("next_id", 1))
        self.round_id = int(saved.get("round_id", 1))
        self.entries = [dict(e) for e in saved.get("entries", [])][-MAX_ENTRIES:]
        self._cand_task = None
        self._cand_s = 0
        self._last_note_sig = ""

    def snapshot(self):
        return dict(
            day=self.day,
            next_id=self.next_id,
            round_id=self.round_id,
            entries=self.entries[-MAX_ENTRIES:],
        )

    def advance_day(self, now):
        day = str(now.date())
        if day != self.day:
            self.day = day
            self.entries.clear()
            self.next_id = 1
            self.round_id = 1
            self._cand_task = None
            self._cand_s = 0
            self._last_note_sig = ""

    def start_new_round(self):
        self.round_id += 1
        self._cand_task = None
        self._cand_s = 0

    def _active_segment(self):
        if self.entries and self.entries[-1].get("kind") == "segment":
            return self.entries[-1]
        return None

    def _trim(self):
        if len(self.entries) > MAX_ENTRIES:
            self.entries = self.entries[-MAX_ENTRIES:]

    def tick(self, now, *, ctx, task, confidence="中", load_deltas=None, frame=None,
             local_density=0.0, logical_h=-1.0, is_small=False, night=False,
             level="unknown", effort=0.0, active=False, typing=False, wheel=False, pad=False, idle=False,
             scene=""):
        self.advance_day(now)
        if ctx in ("assistant", "unknown", "missing"):
            return
        if idle:
            task = "暂停"
            confidence = "高"
            scene = ""
        cur = self._active_segment()
        if cur is None or cur.get("round_id") != self.round_id:
            seg = _empty_segment(self.next_id, now, task, confidence, self.round_id, scene)
            self.next_id += 1
            self.entries.append(seg)
            self._trim()
            cur = seg
            self._cand_task = None
            self._cand_s = 0
        elif cur["task"] != task or (scene and cur.get("scene") and scene != cur["scene"]):
            # Immediate split threshold: 3s for game/pause/rest, 15s for normal task switches to avoid Alt-Tab fragmentation.
            strict = ("游戏", "暂停", "休息")
            gate = 3 if task != cur["task"] and (task in strict or cur["task"] in strict) else 15
            if self._cand_task == (task, scene):
                self._cand_s += 1
            else:
                self._cand_task = (task, scene)
                self._cand_s = 1
            if self._cand_s >= gate:
                seg = _empty_segment(self.next_id, now, task, confidence, self.round_id, scene)
                self.next_id += 1
                self.entries.append(seg)
                self._trim()
                cur = seg
                self._cand_task = None
                self._cand_s = 0
        else:
            self._cand_task = None
            self._cand_s = 0

        cur["duration_s"] += 1
        if scene and not cur.get("scene"):
            cur["scene"] = scene
        cur["end_ts"] = now.timestamp()
        if load_deltas:
            for k in ("near", "glare", "dynamic", "interaction", "cumulative"):
                cur["load_delta"][k] = round(cur["load_delta"].get(k, 0.0) + max(0.0, float(load_deltas.get(k, 0.0))), 2)
        if frame is not None:
            v = cur["visual"]
            v["frames"] += 1
            v["bright"] = round(v["bright"] + float(frame.bright), 3)
            v["contrast"] = round(v["contrast"] + float(frame.contrast), 3)
            v["text"] = round(v["text"] + float(frame.text), 3)
            v["local_density"] = round(v["local_density"] + float(local_density), 3)
            if logical_h > 0:
                v["height_sum"] = round(v["height_sum"] + float(logical_h), 2)
                v["height_n"] += 1
            if frame.change >= 0:
                v["change"] = round(v["change"] + float(frame.change), 3)
            if frame.cluster > 0:
                v["cluster"] = round(v["cluster"] + float(frame.cluster), 2)
            v["night"] += int(bool(night))
            v["small"] += int(bool(is_small))
        inp = cur["inputs"]
        inp["ticks"] += 1
        if level in ("low", "normal", "elevated", "high"):
            inp[level] += 1
        inp["effort"] = round(inp["effort"] + float(effort or 0.0), 3)
        inp["active"] += int(bool(active))
        inp["typing"] += int(bool(typing))
        inp["wheel"] += int(bool(wheel))
        inp["pad"] += int(bool(pad))
        hints = cur["ctx_hints"]
        if ctx == "code":
            hints["code"] += 1
        elif ctx == "pdf":
            hints["pdf"] += 1
        elif ctx in ("fight", "fps", "immersive"):
            hints["game"] += 1

    def add_note(self, now, text):
        """Attach a deduplicated decision note to the current segment."""
        self.advance_day(now)
        cur = self._active_segment()
        if not cur or not text:
            return
        sig = f"{cur['id']}:{text[:16]}"
        if sig == self._last_note_sig:
            return
        self._last_note_sig = sig
        stamped = f"{now.strftime('%H:%M')} {text}"
        if len(cur["notes"]) < 8:
            cur["notes"].append(stamped)

    def add_event(self, now, event_type, title, detail="", *, duration_s=0, meta=None):
        self.advance_day(now)
        ev = dict(
            kind="event",
            id=self.next_id,
            round_id=self.round_id,
            ts=now.timestamp(),
            time_label=now.strftime("%H:%M"),
            event_type=event_type,
            title=title,
            duration_s=int(duration_s),
            detail=detail,
            meta=dict(meta or {}),
        )
        self.next_id += 1
        self.entries.append(ev)
        self._trim()
        return ev

    def annotate(self, entry_id, label):
        """Record user confirmation ('correct') or correction (task label). Returns (features, true_label) or None."""
        for entry in self.entries:
            if entry.get("id") == entry_id and entry.get("kind") == "segment":
                if label == "correct":
                    entry["user_label"] = "correct"
                    true_label = entry["task"]
                elif label in CHOICES and label != "其他":
                    entry["user_label"] = entry["scene"] = label
                    entry["task"] = true_label = COARSE[label]
                elif label in FEEDBACK_TASKS:
                    entry["user_label"] = label
                    entry["task"] = label
                    true_label = label
                else:
                    return None
                if true_label in FEEDBACK_TASKS:
                    return segment_feature_vector(entry), true_label
                return None
        return None

    def items(self, current_round_only=True):
        if not current_round_only:
            return list(self.entries)
        # Include the immediately preceding break event + current round entries for intuitive continuity.
        cur_items = [e for e in self.entries if e.get("round_id") == self.round_id]
        if cur_items:
            first_idx = self.entries.index(cur_items[0])
            start_idx = max(0, first_idx - 2)
            return list(self.entries[start_idx:])
        return list(self.entries[-12:])

    def recent_reading_proactive_count(self):
        """Count how many of the last 3 long reading segments (>= 10 min) ended with a proactive rest."""
        reading_segs = [i for i, e in enumerate(self.entries)
                        if e.get("kind") == "segment" and e.get("task") == "阅读" and e.get("duration_s", 0) >= 600]
        count = 0
        for idx in reading_segs[-3:]:
            tail = self.entries[idx + 1: idx + 4]
            if any(e.get("kind") == "event" and e.get("event_type") in ("rest", "natural_rest")
                   and e.get("meta", {}).get("proactive") for e in tail):
                count += 1
        return count, min(3, len(reading_segs))
