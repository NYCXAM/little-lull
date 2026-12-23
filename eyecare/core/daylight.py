"""Local daylight eligibility, independent of notification audio and quiet hours."""
from calendar import isleap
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


# Latitude and longitude, enough to colour the sky; not a location service. A few cities far apart
# for each part of the world, so that every common time zone has one.
REGIONS={
    "中国":{"北京":(39.9,116.4),"杭州":(30.27,120.15),"广州":(23.13,113.26),"成都":(30.57,104.07),
          "乌鲁木齐":(43.83,87.62),"台北":(25.03,121.57)},
    "亚洲其他":{"东京":(35.68,139.69),"首尔":(37.57,126.98),"新加坡":(1.35,103.82),"曼谷":(13.76,100.5),
            "达卡":(23.81,90.41),"新德里":(28.61,77.21),"卡拉奇":(24.86,67.01),"迪拜":(25.2,55.27)},
    "欧洲":{"伦敦":(51.51,-.13),"巴黎":(48.86,2.35),"斯德哥尔摩":(59.33,18.07),"雅典":(37.98,23.73),"莫斯科":(55.76,37.62)},
    "非洲":{"开罗":(30.04,31.24),"拉各斯":(6.52,3.38),"内罗毕":(-1.29,36.82),"约翰内斯堡":(-26.2,28.05)},
    "北美洲":{"纽约":(40.71,-74.01),"迈阿密":(25.76,-80.19),"芝加哥":(41.88,-87.63),"休斯敦":(29.76,-95.37),
           "丹佛":(39.74,-104.99),"洛杉矶":(34.05,-118.24),"西雅图":(47.61,-122.33),"安克雷奇":(61.22,-149.9),"墨西哥城":(19.43,-99.13)},
    "南美洲":{"波哥大":(4.71,-74.07),"圣地亚哥":(-33.45,-70.67),"圣保罗":(-23.55,-46.63)},
    "大洋洲":{"珀斯":(-31.95,115.86),"悉尼":(-33.87,151.21),"努美阿":(-22.27,166.46),"奥克兰":(-36.85,174.76),"檀香山":(21.31,-157.86)},
}
CITIES={name:place for group in REGIONS.values() for name,place in group.items()}
# Cities offered before the list was thinned out, and the nearest one kept.
MOVED={"上海":"杭州","武汉":"杭州","深圳":"广州","香港":"广州","西安":"成都","京都":"东京","柏林":"巴黎",
       "波士顿":"纽约","费城":"纽约","华盛顿":"纽约","匹兹堡":"纽约","多伦多":"纽约","亚特兰大":"迈阿密",
       "旧金山":"洛杉矶","温哥华":"西雅图"}


def _offset(now):
    noon=now.replace(hour=12,minute=0,second=0,microsecond=0)
    return (noon.utcoffset() if now.tzinfo else noon.astimezone().utcoffset()).total_seconds()/60


def sky(c,now):
    """Sunrise, sunset and now in local minutes."""
    offset=_offset(now)
    # Without a city the time zone gives the longitude; the latitude is a middling one.
    lat,lon=CITIES.get(c.get("city"),(38.,offset/4))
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
