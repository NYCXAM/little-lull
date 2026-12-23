"""Local daylight eligibility, independent of notification audio and quiet hours."""
from calendar import isleap
from datetime import timedelta,timezone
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


# Name, latitude, longitude. Enough to colour the sky; not a location service.
CITIES={"杭州":(30.27,120.15),"上海":(31.23,121.47),"北京":(39.9,116.4),"广州":(23.13,113.26),"深圳":(22.54,114.06),
        "成都":(30.57,104.07),"武汉":(30.59,114.31),"西安":(34.34,108.94),"香港":(22.32,114.17),"台北":(25.03,121.57),
        "东京":(35.68,139.69),"京都":(35.01,135.77),"首尔":(37.57,126.98),"新加坡":(1.35,103.82),"悉尼":(-33.87,151.21),
        "伦敦":(51.51,-.13),"巴黎":(48.86,2.35),"柏林":(52.52,13.4),"纽约":(40.71,-74.01),"波士顿":(42.36,-71.06),
        "费城":(39.95,-75.17),"华盛顿":(38.91,-77.04),"匹兹堡":(40.44,-80.0),"亚特兰大":(33.75,-84.39),"迈阿密":(25.76,-80.19),
        "多伦多":(43.65,-79.38),"芝加哥":(41.88,-87.63),"休斯敦":(29.76,-95.37),"丹佛":(39.74,-104.99),"洛杉矶":(34.05,-118.24),
        "旧金山":(37.77,-122.42),"西雅图":(47.61,-122.33),"温哥华":(49.28,-123.12)}


def _offset(now):
    noon=now.replace(hour=12,minute=0,second=0,microsecond=0)
    return (noon.utcoffset() if now.tzinfo else noon.astimezone().utcoffset()).total_seconds()/60


def sky(c,now,home=False):
    """Sunrise, sunset and now in local minutes. `home` gives Hangzhou in its own time."""
    if home:
        now=(now if now.tzinfo else now.astimezone()).astimezone(timezone(timedelta(hours=8)))
    offset=_offset(now)
    # Without a city the time zone gives the longitude; the latitude is a middling one.
    lat,lon=CITIES["杭州"] if home else CITIES.get(c.get("city"),(38.,offset/4))
    try:rise,down=solar(now.date(),lat,lon,offset)
    except (ValueError,ZeroDivisionError):rise,down=420,1080
    if not 0<=rise<down<1440:rise,down=420,1080
    return dict(rise=rise,set=down,now=now.hour*60+now.minute,date=f"{now.month}月{now.day}日",month=now.month,
                clock=now.strftime("%H:%M"))


def daylight(c,now):
    start,end=c.get("sunrise",420),c.get("sunset",1020)
    source="手动"
    if c.get("city") in CITIES:
        times=sky(c,now)
        start,end,source=times["rise"],times["set"],c["city"]+"日照"
    elif c.get("solar"):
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
