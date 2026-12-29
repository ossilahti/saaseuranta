"""Rebuild the two historical snapshots from the Open-Meteo archive API."""
import datetime as dt
import json
import math
from pathlib import Path
import urllib.parse
import urllib.request
import time

ROOT = Path(__file__).resolve().parents[1]
FIELDS = {"time":"iso8601", "precipitation_sum":"mm", "temperature_2m_mean":"°C",
          "temperature_2m_min":"°C", "temperature_2m_max":"°C"}
PLACES = {"karjanlahti": (63.1509,23.15083), "lankamaa":(62.42364,26.1855)}
START = dt.date(1990,1,1)
END = dt.date(2025,12,31)
API = "https://archive-api.open-meteo.com/v1/archive?"

def query(place,start,end):
    lat,lon=PLACES[place]
    params = dict(latitude=lat,longitude=lon,daily=",".join(list(FIELDS)[1:]),
                  timezone="Europe/Helsinki",start_date=start,end_date=end,models="era5_seamless")
    url=API+urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url,timeout=120) as r:
                reply=json.load(r)
            break
        except OSError:
            if attempt==2: raise
            time.sleep(3)
    daily=reply["daily"]
    dates=[str(start+dt.timedelta(days=i)) for i in range((end-start).days+1)]
    if reply["daily_units"]!=FIELDS or reply["timezone"]!=params["timezone"] or daily["time"]!=dates:
        raise ValueError("Unexpected units, dates or timezone")
    if any(len(daily[k])!=len(dates) for k in FIELDS):
        raise ValueError("Incomplete series")
    if abs(reply["latitude"]-lat)>.15 or abs(reply["longitude"]-lon)>.2:
        raise ValueError("Unexpected grid point")
    for day,rain,mean,low,high in zip(*(daily[k] for k in FIELDS)):
        if not all(isinstance(v,(float,int)) and math.isfinite(v) for v in (rain,mean,low,high)) or rain<0 or not low<=mean<=high:
            raise ValueError(f"Check {place} {day}: {rain} {mean} {low} {high}")
    return {"source":url,"retrieved":dt.datetime.now(dt.timezone.utc).isoformat(),
            **{k:reply[k] for k in ("latitude","longitude","elevation","timezone","daily_units","daily")}}

if __name__=="__main__":
    for place in PLACES:
        snapshot=query(place,START,END)
        (ROOT/"data"/(place+".json")).write_text(json.dumps(snapshot,ensure_ascii=False,allow_nan=False,separators=(",",":"))+"\n")
        print(place,len(snapshot["daily"]["time"]),snapshot["source"],flush=True)
