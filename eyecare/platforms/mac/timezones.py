"""Map macOS IANA time zone identifiers to Windows zone names in eyecare.core.daylight."""
import os
from pathlib import Path

# Every value MUST exist in eyecare.core.daylight.ZONES or NEAR.
IANA_TO_WINDOWS: dict[str, str] = {
    # North & South America
    "Pacific/Honolulu": "Hawaiian Standard Time",
    "US/Hawaii": "Hawaiian Standard Time",
    "America/Anchorage": "Alaskan Standard Time",
    "America/Juneau": "Alaskan Standard Time",
    "America/Sitka": "Alaskan Standard Time",
    "America/Nome": "Alaskan Standard Time",
    "US/Alaska": "Alaskan Standard Time",
    "America/Los_Angeles": "Pacific Standard Time",
    "America/Vancouver": "Pacific Standard Time",
    "America/Tijuana": "Pacific Standard Time (Mexico)",
    "US/Pacific": "Pacific Standard Time",
    "Canada/Pacific": "Pacific Standard Time",
    "America/Phoenix": "US Mountain Standard Time",
    "US/Arizona": "US Mountain Standard Time",
    "America/Denver": "Mountain Standard Time",
    "America/Edmonton": "Mountain Standard Time",
    "America/Boise": "Mountain Standard Time",
    "US/Mountain": "Mountain Standard Time",
    "Canada/Mountain": "Mountain Standard Time",
    "America/Chicago": "Central Standard Time",
    "America/Winnipeg": "Central Standard Time",
    "US/Central": "Central Standard Time",
    "Canada/Central": "Central Standard Time",
    "America/Mexico_City": "Central Standard Time (Mexico)",
    "America/Monterrey": "Central Standard Time (Mexico)",
    "America/New_York": "Eastern Standard Time",
    "America/Toronto": "Eastern Standard Time",
    "America/Detroit": "Eastern Standard Time",
    "America/Indiana/Indianapolis": "US Eastern Standard Time",
    "US/Eastern": "Eastern Standard Time",
    "Canada/Eastern": "Eastern Standard Time",
    "America/Bogota": "SA Pacific Standard Time",
    "America/Lima": "SA Pacific Standard Time",
    "America/Panama": "SA Pacific Standard Time",
    "America/Halifax": "Atlantic Standard Time",
    "Canada/Atlantic": "Atlantic Standard Time",
    "America/Santiago": "Pacific SA Standard Time",
    "America/Sao_Paulo": "E. South America Standard Time",
    "America/Argentina/Buenos_Aires": "Argentina Standard Time",
    "America/Buenos_Aires": "Argentina Standard Time",
    # Europe & Africa
    "Europe/London": "GMT Standard Time",
    "Europe/Dublin": "GMT Standard Time",
    "Europe/Lisbon": "GMT Standard Time",
    "Africa/Lagos": "W. Central Africa Standard Time",
    "Europe/Berlin": "W. Europe Standard Time",
    "Europe/Paris": "Romance Standard Time",
    "Europe/Madrid": "Romance Standard Time",
    "Europe/Brussels": "Romance Standard Time",
    "Europe/Copenhagen": "Romance Standard Time",
    "Europe/Amsterdam": "W. Europe Standard Time",
    "Europe/Rome": "W. Europe Standard Time",
    "Europe/Zurich": "W. Europe Standard Time",
    "Europe/Vienna": "W. Europe Standard Time",
    "Europe/Stockholm": "W. Europe Standard Time",
    "Europe/Oslo": "W. Europe Standard Time",
    "Europe/Prague": "Central Europe Standard Time",
    "Europe/Budapest": "Central Europe Standard Time",
    "Europe/Warsaw": "Central European Standard Time",
    "Europe/Athens": "GTB Standard Time",
    "Europe/Bucharest": "GTB Standard Time",
    "Europe/Helsinki": "FLE Standard Time",
    "Europe/Kyiv": "FLE Standard Time",
    "Europe/Kiev": "FLE Standard Time",
    "Europe/Sofia": "FLE Standard Time",
    "Europe/Tallinn": "FLE Standard Time",
    "Europe/Riga": "FLE Standard Time",
    "Europe/Vilnius": "FLE Standard Time",
    "Africa/Cairo": "Egypt Standard Time",
    "Africa/Johannesburg": "South Africa Standard Time",
    "Europe/Moscow": "Russian Standard Time",
    "Europe/Istanbul": "Turkey Standard Time",
    "Asia/Istanbul": "Turkey Standard Time",
    "Asia/Riyadh": "Arab Standard Time",
    "Asia/Kuwait": "Arab Standard Time",
    "Asia/Qatar": "Arab Standard Time",
    "Asia/Baghdad": "Arabic Standard Time",
    "Africa/Nairobi": "E. Africa Standard Time",
    # Asia & Oceania
    "Asia/Tehran": "Iran Standard Time",
    "Asia/Dubai": "Arabian Standard Time",
    "Asia/Muscat": "Arabian Standard Time",
    "Asia/Karachi": "Pakistan Standard Time",
    "Asia/Kolkata": "India Standard Time",
    "Asia/Calcutta": "India Standard Time",
    "Asia/Dhaka": "Bangladesh Standard Time",
    "Asia/Bangkok": "SE Asia Standard Time",
    "Asia/Ho_Chi_Minh": "SE Asia Standard Time",
    "Asia/Saigon": "SE Asia Standard Time",
    "Asia/Jakarta": "SE Asia Standard Time",
    "Asia/Shanghai": "China Standard Time",
    "Asia/Chongqing": "China Standard Time",
    "Asia/Harbin": "China Standard Time",
    "Asia/Hong_Kong": "China Standard Time",
    "Asia/Macau": "China Standard Time",
    "PRC": "China Standard Time",
    "Asia/Urumqi": "China West",
    "Asia/Taipei": "Taipei Standard Time",
    "Asia/Singapore": "Singapore Standard Time",
    "Asia/Kuala_Lumpur": "Singapore Standard Time",
    "Asia/Manila": "Singapore Standard Time",
    "Australia/Perth": "W. Australia Standard Time",
    "Asia/Tokyo": "Tokyo Standard Time",
    "Japan": "Tokyo Standard Time",
    "Asia/Seoul": "Korea Standard Time",
    "Australia/Adelaide": "Cen. Australia Standard Time",
    "Australia/Brisbane": "E. Australia Standard Time",
    "Australia/Sydney": "AUS Eastern Standard Time",
    "Australia/Melbourne": "AUS Eastern Standard Time",
    "Australia/Canberra": "AUS Eastern Standard Time",
    "Australia/Hobart": "Tasmania Standard Time",
    "Pacific/Noumea": "Central Pacific Standard Time",
    "Pacific/Auckland": "New Zealand Standard Time",
}


def map_iana_zone(iana_name: str) -> str:
    """Convert an IANA timezone name to a daylight.py zone name, or '' if unmapped."""
    name = str(iana_name or "").strip()
    if not name:
        return ""
    return IANA_TO_WINDOWS.get(name, "")


def system_iana_zone(localtime_path: str | Path = "/etc/localtime") -> str:
    """Read the computer's IANA time zone name from /etc/localtime or TZ."""
    tz_env = os.environ.get("TZ", "").strip()
    if tz_env and not tz_env.startswith(":"):
        if tz_env in IANA_TO_WINDOWS:
            return tz_env
    try:
        resolved = os.path.realpath(str(localtime_path)).replace("\\", "/")
    except OSError:
        return ""
    marker = "/zoneinfo/"
    idx = resolved.find(marker)
    if idx < 0:
        return ""
    zone = resolved[idx + len(marker):].lstrip("/")
    if zone.startswith("posix/"):
        zone = zone[6:]
    elif zone.startswith("right/"):
        zone = zone[6:]
    return zone


def time_zone() -> str:
    return map_iana_zone(system_iana_zone())
