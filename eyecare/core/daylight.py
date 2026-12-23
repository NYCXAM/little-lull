"""Local daylight eligibility, independent of notification audio and quiet hours."""
from calendar import isleap
from datetime import date,timedelta,timezone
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


# Windows' name for a time zone: what to call it, a place in the middle of where its people live, minutes ahead of
# UTC and when summer time runs. Enough to colour the sky; not a location service.
ZONES={
    "Hawaiian Standard Time":("夏威夷",21.3,-157.9,-600,""),
    "Alaskan Standard Time":("阿拉斯加",61.2,-149.9,-540,"us"),
    "Pacific Standard Time":("美国太平洋沿岸",37.5,-120.5,-480,"us"),
    "US Mountain Standard Time":("亚利桑那",33.4,-112,-420,""),
    "Mountain Standard Time":("美国山地",39.7,-106,-420,"us"),
    "Central Standard Time":("美国中部",36,-91,-360,"us"),
    "Central Standard Time (Mexico)":("墨西哥",19.4,-99.1,-360,""),
    "Eastern Standard Time":("美国东部",40,-77,-300,"us"),
    "SA Pacific Standard Time":("哥伦比亚",4.7,-74.1,-300,""),
    "Atlantic Standard Time":("加拿大大西洋沿岸",45,-63.6,-240,"us"),
    "Pacific SA Standard Time":("智利",-33.5,-70.7,-240,"cl"),
    "E. South America Standard Time":("巴西东部",-23,-46,-180,""),
    "Argentina Standard Time":("阿根廷",-34.6,-59.5,-180,""),
    "GMT Standard Time":("英国和爱尔兰",52.5,-1.8,0,"eu"),
    "W. Central Africa Standard Time":("西非",6.5,4,60,""),
    "W. Europe Standard Time":("中欧和西欧",48.5,8,60,"eu"),
    "GTB Standard Time":("东欧",45,25,120,"eu"),
    "Egypt Standard Time":("埃及",30,31.2,120,"eg"),
    "South Africa Standard Time":("南非",-27.5,28,120,""),
    "Russian Standard Time":("莫斯科",55.8,38,180,""),
    "Turkey Standard Time":("土耳其",40,31,180,""),
    "Arab Standard Time":("沙特阿拉伯",24.7,45,180,""),
    "E. Africa Standard Time":("东非",-1.3,37,180,""),
    "Iran Standard Time":("伊朗",35.5,51.5,210,""),
    "Arabian Standard Time":("阿联酋",25,55.2,240,""),
    "Pakistan Standard Time":("巴基斯坦",30,71,300,""),
    "India Standard Time":("印度",22.5,78.5,330,""),
    "Bangladesh Standard Time":("孟加拉国",23.8,90.4,360,""),
    "SE Asia Standard Time":("泰国和越南",14.5,103,420,""),
    "China Standard Time":("中国",32,114.5,480,""),
    "China West":("中国西部",41,86,480,""),  # not one of Windows': the same clock with a sun two hours later
    "Taipei Standard Time":("台北",25,121.5,480,""),
    "Singapore Standard Time":("新加坡",1.35,103.8,480,""),
    "W. Australia Standard Time":("珀斯",-32,115.9,480,""),
    "Tokyo Standard Time":("日本",35.5,138,540,""),
    "Korea Standard Time":("韩国",37,127.3,540,""),
    "Cen. Australia Standard Time":("阿德莱德",-34.9,138.6,570,"au"),
    "E. Australia Standard Time":("布里斯班",-27.5,153,600,""),
    "AUS Eastern Standard Time":("悉尼",-35.5,149,600,"au"),
    "Central Pacific Standard Time":("努美阿",-22.3,166.5,660,""),
    "New Zealand Standard Time":("新西兰",-39,175.3,720,"nz"),
}
# Zones of the computer that are not offered: the one whose sun is much the same.
NEAR={"British Columbia Standard Time":"Pacific Standard Time","Pacific Standard Time (Mexico)":"Pacific Standard Time",
      "Alberta Standard Time":"Mountain Standard Time","Manitoba Standard Time":"Central Standard Time",
      "US Eastern Standard Time":"Eastern Standard Time","Romance Standard Time":"W. Europe Standard Time",
      "Central Europe Standard Time":"W. Europe Standard Time","Central European Standard Time":"W. Europe Standard Time",
      "E. Europe Standard Time":"GTB Standard Time","FLE Standard Time":"GTB Standard Time",
      "Tasmania Standard Time":"AUS Eastern Standard Time","Arabic Standard Time":"Arab Standard Time"}
# Cities that could be chosen before, by the zone they are in.
CITY_ZONE={city:zone for zone,cities in {
    "China Standard Time":"北京 杭州 广州 成都 上海 武汉 深圳 香港 西安","China West":"乌鲁木齐","Taipei Standard Time":"台北",
    "Tokyo Standard Time":"东京 京都","Korea Standard Time":"首尔","Singapore Standard Time":"新加坡","SE Asia Standard Time":"曼谷",
    "Bangladesh Standard Time":"达卡","India Standard Time":"新德里","Pakistan Standard Time":"卡拉奇","Arabian Standard Time":"迪拜",
    "GMT Standard Time":"伦敦","W. Europe Standard Time":"巴黎 柏林 斯德哥尔摩","GTB Standard Time":"雅典","Russian Standard Time":"莫斯科",
    "W. Central Africa Standard Time":"拉各斯","E. Africa Standard Time":"内罗毕","South Africa Standard Time":"约翰内斯堡",
    "Eastern Standard Time":"纽约 迈阿密 波士顿 费城 华盛顿 匹兹堡 多伦多 亚特兰大","Central Standard Time":"芝加哥 休斯敦",
    "Mountain Standard Time":"丹佛","Pacific Standard Time":"洛杉矶 西雅图 旧金山 温哥华","Alaskan Standard Time":"安克雷奇",
    "Central Standard Time (Mexico)":"墨西哥城","SA Pacific Standard Time":"波哥大","Pacific SA Standard Time":"圣地亚哥",
    "E. South America Standard Time":"圣保罗","W. Australia Standard Time":"珀斯","AUS Eastern Standard Time":"悉尼",
    "Central Pacific Standard Time":"努美阿","New Zealand Standard Time":"奥克兰","Hawaiian Standard Time":"檀香山",
    "Egypt Standard Time":"开罗",
}.items() for city in cities.split()}

here=""  # the computer's own zone, set by the app


def settle(zone):
    global here
    here=NEAR.get(zone,zone)


def _sunday(year,month,nth):
    """The nth Sunday of a month, or its last one for 0."""
    if not nth:
        last=date(year+month//12,month%12+1,1)-timedelta(days=1)
        return last-timedelta(days=(last.weekday()+1)%7)
    first=date(year,month,1)
    return first+timedelta(days=(6-first.weekday())%7+7*(nth-1))


# Start and end of summer time. South of the equator it runs over the new year.
SUMMER={"eg":((4,0),(10,0)),"us":((3,2),(11,1)),"eu":((3,0),(10,0)),"au":((10,1),(4,1)),"nz":((9,0),(4,1)),"cl":((9,1),(4,1))}


def zone_offset(zone,day):
    """Minutes ahead of UTC on a day."""
    minutes,rule=ZONES[zone][3:]
    if not rule:return minutes
    start,end=[_sunday(day.year,*edge) for edge in SUMMER[rule]]
    summer=start<=day<end if start<end else not end<=day<start
    return minutes+60*summer


def zones(day):
    """What can be chosen, from west to east."""
    def ahead(m):return f"UTC{'-' if m<0 else '+'}{abs(m)//60}"+(f":{abs(m)%60:02d}" if m%60 else "")
    return [dict(id=k,label=f"{z[0]} · {ahead(zone_offset(k,day))}") for k,z in sorted(ZONES.items(),key=lambda e:e[1][3])]


def _offset(now):
    noon=now.replace(hour=12,minute=0,second=0,microsecond=0)
    return (noon.utcoffset() if now.tzinfo else noon.astimezone().utcoffset()).total_seconds()/60


def sky(c,now):
    """Sunrise, sunset and now, in minutes of the chosen time zone or else the computer's."""
    chosen=c.get("zone")
    if chosen in ZONES:
        there=now.astimezone(timezone.utc)
        offset=zone_offset(chosen,(there+timedelta(minutes=ZONES[chosen][3])).date())
        now=there+timedelta(minutes=offset)
    else:offset=_offset(now)
    # An unknown zone still gives the longitude; the latitude is a middling one.
    _,lat,lon,*_=ZONES.get(chosen) or ZONES.get(here) or ("",38.,offset/4)
    try:rise,down=solar(now.date(),lat,lon,offset)
    except (ValueError,ZeroDivisionError):rise,down=420,1080
    if not 0<=rise<down<1440:rise,down=420,1080
    return dict(rise=rise,set=down,now=now.hour*60+now.minute,date=f"{now.month}月{now.day}日",month=now.month,
                clock=now.strftime("%H:%M"),here=ZONES[here][0] if here in ZONES else "")


def daylight(c,now):
    start,end=c.get("sunrise",420),c.get("sunset",1020)
    source,minute="手动",now.hour*60+now.minute
    if c.get("zone") in ZONES or here in ZONES and not c.get("solar"):
        times=sky(c,now)
        start,end,minute,source=times["rise"],times["set"],times["now"],"按时区估算"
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
    allowed=start<=minute<end and not dark
    return allowed,(f"{source} {start//60:02d}:{start%60:02d} – {end//60:02d}:{end%60:02d}"
                    +(" · 今日已天黑" if dark else ""))


def options(c,now):
    start,end=c["night_start"],c["night_end"]
    night=(now.hour-start)%24 < (end-start)%24
    light=daylight(c,now)[0]
    return [a for a in c["activities"] if not a.get("disabled") and a["seconds"]<=c["max_break_s"]
            and (a["night"] if night else a.get("day",True))
            and (not a.get("daylight") or light and not night)]
