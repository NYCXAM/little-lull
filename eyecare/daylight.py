"""Local daylight eligibility, independent of notification audio and quiet hours."""
from calendar import isleap
from datetime import datetime
from math import sin,cos,acos,radians,degrees,pi
from functools import lru_cache


@lru_cache(maxsize=64)
def solar(day,lat,lon,offset):
    # NOAA fractional-year approximation at solar noon. East-positive longitude.
    gamma=2*pi*(day.timetuple().tm_yday-1)/(366 if isleap(day.year) else 365)
    equation=229.18*(.000075+.001868*cos(gamma)-.032077*sin(gamma)
                     -.014615*cos(2*gamma)-.040849*sin(2*gamma))
    dec=(.006918-.399912*cos(gamma)+.070257*sin(gamma)-.006758*cos(2*gamma)
         +.000907*sin(2*gamma)-.002697*cos(3*gamma)+.00148*sin(3*gamma))
    phi=radians(lat)
    angle=degrees(acos((cos(radians(90.833))-sin(phi)*sin(dec))/(cos(phi)*cos(dec))))
    noon=720-4*lon-equation+offset
    return round(noon-4*angle),round(noon+4*angle)


def daylight(c,now):
    start,end=c.get("sunrise",420),c.get("sunset",1020)
    source="手动"
    if c.get("solar"):
        try:
            local_noon=now.replace(hour=12,minute=0,second=0,microsecond=0)
            offset=(local_noon.utcoffset() if now.tzinfo else local_noon.astimezone().utcoffset())
            a,b=solar(now.date(),float(c["lat"]),float(c["lon"]),offset.total_seconds()/60)
            if not 0<=a<b<1440:raise ValueError
            start,end,source=a,b,"当地日照估算"
        except (KeyError,ValueError,TypeError,OverflowError,ZeroDivisionError,OSError):
            source="计算不可用，手动回退"
    end-=c.get("early",0)
    if not 0<=start<end<1440:return False,"日照未知 · 仅室内"
    dark=c.get("dark_date")==str(now.date())
    allowed=start<=now.hour*60+now.minute<end and not dark
    return allowed,(f"{source} {start//60:02d}:{start%60:02d} – {end//60:02d}:{end%60:02d}"
                    +(" · 今日已天黑" if dark else ""))


def options(c,now):
    start,end=c["night_start"],c["night_end"]
    night=(now.hour-start)%24 < (end-start)%24
    light=daylight(c,now)[0]
    return [a for a in c["activities"] if not a.get("disabled") and a["seconds"]<=c["max_break_s"]
            and (a["night"] if night else a.get("day",True))
            and (not a.get("daylight") or light and not night)]
