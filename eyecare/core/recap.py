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


def week_picture(archive):
    """The numbers behind the picture of the week: the days weekly_recap() counts, oldest first."""
    cur = _window_stats(archive, 0, 7)
    days = []
    for ago in range(6, -1, -1):
        date = archive.date - timedelta(days=ago)
        row = archive.days.get(str(date)) or {}
        counted = row.get("use_s", 0) >= 300  # as in _window_stats
        days.append(dict(date=str(date), use_s=row["use_s"] if counted else 0,
                         rests=row.get("effective", 0) if counted else 0))
    return dict(days=days, use_s=cur["use_s"], rests=cur["effective"])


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
                               f"今天平均每次连续用眼 {today_avg_m:.0f} 分钟，比近 7 天平均{verb}了 {abs(diff)} 分钟。"))
    elif use_m >= 10:
        longest_m = row.get("longest_s", 0) / 60.0
        candidates.append((60, f"今天用眼 {use_m:.0f} 分钟，最长一次连续 {longest_m:.0f} 分钟，好好休息了 {row.get('effective', 0)} 次。"))

    nv = row.get("night_visual_s", 0)
    nb = row.get("night_bright_s", 0)
    if nv >= 180:
        pct = nb / nv
        if pct >= 0.45:
            candidates.append((82, f"今晚有 {pct:.0%} 的时间画面偏亮，可以调低亮度或换成深色模式。"))
        elif pct <= 0.15:
            candidates.append((55, f"今晚只有 {pct:.0%} 的时间画面偏亮，对夜间用眼很友好。"))

    vs = row.get("visual_s", 0)
    ds = row.get("dense_s", 0)
    if vs >= 300 and ds / vs >= 0.35:
        candidates.append((74, f"今天有 {ds / vs:.0%} 的时间在看密集文字，休息时多看看远处。"))

    if timeline is not None:
        pro_read, total_read = timeline.recent_reading_proactive_count()
        if total_read >= 2 and pro_read >= 2:
            candidates.append((88, f"最近 {total_read} 次长时间阅读，你有 {pro_read} 次没等提醒就主动休息了。"))

    pro = row.get("proactive_rests", 0)
    nat = row.get("natural_rests", 0)
    if pro >= 2 or nat >= 2:
        candidates.append((70, f"今天你主动休息了 {pro} 次，离开电脑歇了 {nat} 次，节奏不错。"))

    if timing is not None:
        trows = [r for r in timing.summary_rows() if r["resolved"] >= 3 and r["raw_rate"] is not None]
        if trows:
            best = trows[0]
            candidates.append((68, f"「{best['label']}」提醒你最容易接受（{best['resolved']} 次里有 {best['accept']} 次去休息了）。"))

    candidates.sort(key=lambda x: x[0], reverse=True)
    if not candidates:
        return ["今天的记录还不多，再用一会儿就能看到小结。"]
    return [text for _, text in candidates[:4]]


def weekly_recap(archive, timing=None):
    """Generate 3-4 concise, factual week-over-week insights from the local 180-day archive."""
    cur = _window_stats(archive, 0, 7)
    prev = _window_stats(archive, 7, 7)
    candidates = []

    if cur["days"] == 0:
        return ["近 7 天的记录还不多，多用几天就能看到小结。"]

    # 1. Average continuous streak delta vs last week
    if cur["avg_streak_m"] is not None and prev["days"] >= 2 and prev["avg_streak_m"] is not None:
        diff = round(cur["avg_streak_m"] - prev["avg_streak_m"])
        if abs(diff) >= 2:
            verb = "减少" if diff < 0 else "增加"
            candidates.append((95, f"本周平均每次连续用眼比上周{verb}了 {abs(diff)} 分钟（{prev['avg_streak_m']:.0f} 分 → {cur['avg_streak_m']:.0f} 分）。"))
        else:
            candidates.append((65, f"本周平均每次连续用眼 {cur['avg_streak_m']:.0f} 分钟，和上周差不多。"))
    elif cur["avg_streak_m"] is not None:
        candidates.append((70, f"近 7 天平均每次连续用眼 {cur['avg_streak_m']:.0f} 分钟，最长一次 {cur['longest_s'] // 60} 分钟。"))

    # 2. Evening high-brightness ratio delta
    if cur["night_bright_pct"] is not None and prev["night_bright_pct"] is not None:
        delta_pp = round((cur["night_bright_pct"] - prev["night_bright_pct"]) * 100)
        if abs(delta_pp) >= 5:
            verb = "变多" if delta_pp > 0 else "变少"
            candidates.append((90, f"晚上看偏亮画面的时间比上周{verb}了（{prev['night_bright_pct']:.0%} → {cur['night_bright_pct']:.0%}）。"))
    elif cur["night_bright_pct"] is not None:
        candidates.append((72, f"近 7 天的晚上，有 {cur['night_bright_pct']:.0%} 的时间画面偏亮。"))

    # 3. Best / worst reminder trigger acceptance
    if timing is not None:
        trows = [r for r in timing.summary_rows() if r["resolved"] >= 3 and r["raw_rate"] is not None]
        if len(trows) >= 2:
            best, worst = trows[0], trows[-1]
            if best["raw_rate"] - worst["raw_rate"] >= 0.15:
                candidates.append((88, f"「{best['label']}」提醒你最容易接受（{best['raw_rate']:.0%}），「{worst['label']}」最不容易（{worst['raw_rate']:.0%}）。"))
        elif len(trows) == 1:
            best = trows[0]
            candidates.append((75, f"「{best['label']}」提醒了 {best['resolved']} 次，你有 {best['accept']} 次去休息了。"))

    # 4. Effective break completion rate delta
    if cur["eff_rate"] is not None:
        if prev["eff_rate"] is not None:
            delta_pp = round((cur["eff_rate"] - prev["eff_rate"]) * 100)
            if abs(delta_pp) >= 5:
                candidates.append((82, f"本周开始的休息里，有 {cur['eff_rate']:.0%} 休息够了时间（上周 {prev['eff_rate']:.0%}）。"))
        else:
            candidates.append((68, f"近 7 天开始的休息里，有 {cur['eff_rate']:.0%} 休息够了时间，共 {cur['effective']} 次。"))

    # 5. Proactive rests & comfort feedback
    if cur["proactive"] >= 3:
        candidates.append((78, f"近 7 天你主动休息了 {cur['proactive']} 次，离开电脑歇了 {cur['natural']} 次。"))
    if cur["comfort_rate"] is not None:
        candidates.append((76, f"休息后你有 {cur['better']} 次觉得舒服了，{cur['tired']} 次还是有点累。"))
    if cur["dense_pct"] is not None and cur["dense_pct"] >= 0.30:
        candidates.append((71, f"近 7 天有 {cur['dense_pct']:.0%} 的时间在看密集文字，比较费眼。"))

    candidates.sort(key=lambda x: x[0], reverse=True)
    return [text for _, text in candidates[:4]]
