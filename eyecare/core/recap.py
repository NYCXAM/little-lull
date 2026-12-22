"""Daily and weekly local intelligent recap built from 180-day Archive, TimingStats, and Timeline."""
from collections import Counter
from datetime import timedelta


def _window_stats(archive, start_ago, length):
    """Aggregate days in [date - (start_ago + length - 1) .. date - start_ago]."""
    days_valid = 0
    use_s = segments = rest_s = complete = effective = interrupt = 0
    visual_s = bright_s = dense_s = night_visual_s = night_bright_s = 0
    proactive = natural = better = tired = ignore = 0
    longest = 0
    acts = Counter()
    for offset in range(start_ago, start_ago + length):
        row = archive.days.get(str(archive.date - timedelta(days=offset)))
        if not row or row.get("use_s", 0) < 300:
            continue
        days_valid += 1
        use_s += row.get("use_s", 0)
        segments += row.get("segments", 0)
        rest_s += row.get("rest_s", 0)
        complete += row.get("complete", 0)
        effective += row.get("effective", 0)
        interrupt += row.get("interrupt", 0)
        visual_s += row.get("visual_s", 0)
        bright_s += row.get("bright_s", 0)
        dense_s += row.get("dense_s", 0)
        night_visual_s += row.get("night_visual_s", 0)
        night_bright_s += row.get("night_bright_s", 0)
        proactive += row.get("proactive_rests", 0)
        natural += row.get("natural_rests", 0)
        longest = max(longest, row.get("longest_s", 0))
        fb = row.get("feedback", {})
        better += fb.get("better", 0)
        tired += fb.get("tired", 0)
        ignore += fb.get("ignore", 0)
        acts.update(row.get("activities", {}))
    avg_streak_m = (use_s / segments / 60.0) if segments else None
    resolved = complete + interrupt
    eff_rate = (effective / resolved) if resolved else None
    night_bright_pct = (night_bright_s / night_visual_s) if night_visual_s >= 180 else None
    bright_pct = (bright_s / visual_s) if visual_s >= 180 else None
    dense_pct = (dense_s / visual_s) if visual_s >= 180 else None
    comfort_rate = (better / (better + tired)) if (better + tired) >= 3 else None
    return dict(
        days=days_valid, use_s=use_s, segments=segments, avg_streak_m=avg_streak_m,
        rest_s=rest_s, complete=complete, effective=effective, eff_rate=eff_rate,
        night_bright_pct=night_bright_pct, bright_pct=bright_pct, dense_pct=dense_pct,
        proactive=proactive, natural=natural, longest_s=longest,
        better=better, tired=tired, comfort_rate=comfort_rate, ignore=ignore, acts=acts,
    )


def daily_recap(archive, timing=None, timeline=None):
    """Generate 2-4 concise, factual insights for today."""
    row = archive.today
    base = _window_stats(archive, 1, 7)
    candidates = []

    use_m = row.get("use_s", 0) / 60.0
    segs = row.get("segments", 0)
    today_avg_m = (row["use_s"] / segs / 60.0) if segs else None
    if today_avg_m is not None and base["days"] >= 2 and base["avg_streak_m"] is not None:
        diff = round(today_avg_m - base["avg_streak_m"])
        if abs(diff) >= 3:
            verb = "减少" if diff < 0 else "增加"
            candidates.append((85 + min(15, abs(diff)),
                               f"今日平均连续用眼 {today_avg_m:.0f} 分钟，比近 7 天均值{verb} {abs(diff)} 分钟。"))
    elif use_m >= 10:
        longest_m = row.get("longest_s", 0) / 60.0
        candidates.append((60, f"今日累计用眼 {use_m:.0f} 分钟，最长连续 {longest_m:.0f} 分钟，有效休息 {row.get('effective', 0)} 次。"))

    nv = row.get("night_visual_s", 0)
    nb = row.get("night_bright_s", 0)
    if nv >= 180:
        pct = nb / nv
        if pct >= 0.45:
            candidates.append((82, f"今晚高亮画面占比 {pct:.0%}，建议适当调低显示器亮度或开启深色模式。"))
        elif pct <= 0.15:
            candidates.append((55, f"今晚高亮画面占比仅 {pct:.0%}，夜间视觉刺激控制得不错。"))

    vs = row.get("visual_s", 0)
    ds = row.get("dense_s", 0)
    if vs >= 300 and ds / vs >= 0.35:
        candidates.append((74, f"今日密集文字占比达 {ds / vs:.0%}，更适合穿插远眺放松睫状肌。"))

    if timeline is not None:
        pro_read, total_read = timeline.recent_reading_proactive_count()
        if total_read >= 2 and pro_read >= 2:
            candidates.append((88, f"最近 {total_read} 次长时间阅读后，你有 {pro_read} 次都主动提前休息。"))

    pro = row.get("proactive_rests", 0)
    nat = row.get("natural_rests", 0)
    if pro >= 2 or nat >= 2:
        candidates.append((70, f"今日主动提前休息 {pro} 次、自然休息 {nat} 次，用眼节奏保持良好。"))

    if timing is not None:
        trows = [r for r in timing.summary_rows() if r["resolved"] >= 3 and r["raw_rate"] is not None]
        if trows:
            best = trows[0]
            candidates.append((68, f"目前「{best['label']}」的休息接受率最高（{best['raw_rate']:.0%}，{best['resolved']} 次）。"))

    candidates.sort(key=lambda x: x[0], reverse=True)
    if not candidates:
        return ["今日样本尚在积累中，继续正常使用即可生成本地用眼复盘。"]
    return [text for _, text in candidates[:4]]


def weekly_recap(archive, timing=None):
    """Generate 3-4 concise, factual week-over-week insights from the local 180-day archive."""
    cur = _window_stats(archive, 0, 7)
    prev = _window_stats(archive, 7, 7)
    candidates = []

    if cur["days"] == 0:
        return ["近 7 天暂无足够本地归档，积累使用记录后将自动生成每周复盘。"]

    # 1. Average continuous streak delta vs last week
    if cur["avg_streak_m"] is not None and prev["days"] >= 2 and prev["avg_streak_m"] is not None:
        diff = round(cur["avg_streak_m"] - prev["avg_streak_m"])
        if abs(diff) >= 2:
            verb = "减少" if diff < 0 else "增加"
            candidates.append((95, f"本周平均连续使用时间比上周{verb} {abs(diff)} 分钟（{prev['avg_streak_m']:.0f} 分 → {cur['avg_streak_m']:.0f} 分）。"))
        else:
            candidates.append((65, f"本周平均连续用眼 {cur['avg_streak_m']:.0f} 分钟，与上周基本持平。"))
    elif cur["avg_streak_m"] is not None:
        candidates.append((70, f"近 7 天平均连续用眼 {cur['avg_streak_m']:.0f} 分钟，最长单次 {cur['longest_s'] // 60} 分钟。"))

    # 2. Evening high-brightness ratio delta
    if cur["night_bright_pct"] is not None and prev["night_bright_pct"] is not None:
        delta_pp = round((cur["night_bright_pct"] - prev["night_bright_pct"]) * 100)
        if abs(delta_pp) >= 5:
            verb = "增加" if delta_pp > 0 else "降低"
            candidates.append((90, f"晚间高亮画面占比比上周{verb} {abs(delta_pp)}%（当前 {cur['night_bright_pct']:.0%}）。"))
    elif cur["night_bright_pct"] is not None:
        candidates.append((72, f"近 7 天晚间高亮画面占比为 {cur['night_bright_pct']:.0%}。"))

    # 3. Best / worst reminder trigger acceptance
    if timing is not None:
        trows = [r for r in timing.summary_rows() if r["resolved"] >= 3 and r["raw_rate"] is not None]
        if len(trows) >= 2:
            best, worst = trows[0], trows[-1]
            if best["raw_rate"] - worst["raw_rate"] >= 0.15:
                candidates.append((88, f"「{best['label']}」的休息接受率最高（{best['raw_rate']:.0%}），「{worst['label']}」最低（{worst['raw_rate']:.0%}）。"))
        elif len(trows) == 1:
            best = trows[0]
            candidates.append((75, f"「{best['label']}」的休息接受率为 {best['raw_rate']:.0%}（{best['resolved']} 次）。"))

    # 4. Effective break completion rate delta
    if cur["eff_rate"] is not None:
        if prev["eff_rate"] is not None:
            delta_pp = round((cur["eff_rate"] - prev["eff_rate"]) * 100)
            if abs(delta_pp) >= 5:
                sign = "+" if delta_pp > 0 else ""
                candidates.append((82, f"本周有效休息完成率 {cur['eff_rate']:.0%}（较上周 {sign}{delta_pp}%）。"))
        else:
            candidates.append((68, f"近 7 天有效休息完成率 {cur['eff_rate']:.0%}（共完成 {cur['effective']} 次）。"))

    # 5. Proactive rests & comfort feedback
    if cur["proactive"] >= 3:
        candidates.append((78, f"近 7 天你主动提前休息 {cur['proactive']} 次，自然离屏休息 {cur['natural']} 次。"))
    if cur["comfort_rate"] is not None:
        candidates.append((76, f"休息后反馈「舒服了」占比 {cur['comfort_rate']:.0%}（舒服 {cur['better']} / 仍干累 {cur['tired']}）。"))
    if cur["dense_pct"] is not None and cur["dense_pct"] >= 0.30:
        candidates.append((71, f"近 7 天密集文字占比 {cur['dense_pct']:.0%}，近距阅读负荷较高。"))

    candidates.sort(key=lambda x: x[0], reverse=True)
    return [text for _, text in candidates[:4]]
