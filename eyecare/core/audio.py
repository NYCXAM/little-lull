"""Reminder voices and quiet hours. The page itself plays the sounds."""

PRESET_LABELS = (
    ("bell", "晨雾轻铃"),
    ("wood", "暖木琴"),
    ("drop", "溪水微澜"),
    ("bowl", "暮色颂钵"),
)


def audible(c,now):
    night=(now.hour-c["night_start"])%24 < (c["night_end"]-c["night_start"])%24
    return c["sound"] and not (night and c["quiet_night"])
