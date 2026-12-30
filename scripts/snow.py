"""Rebuild FMI station-day snapshots. Optional first argument caches annual WFS responses."""
import datetime as dt
import json
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WFS = "https://opendata.fmi.fi/wfs?request=getFeature&storedquery_id=fmi::observations::weather::daily::multipointcoverage"
# A closed station cannot be queried by ID. Use a narrow bounding box and check its ID.
STATIONS = {
    101503: ("Kauhava lentokenttä", "fmisid=101503", 1990, 2025),
    101558: ("Laukaa Äijälä Hyyppäänmäki", "bbox=26.01,62.53,26.02,62.54", 1990, 2004),
    137208: ("Jyväskylä lentoasema", "fmisid=137208", 2005, 2025),
}

def fetch(url, path=None):
    if path and path.exists():
        return path.read_bytes()
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url,timeout=25) as r:
                body=r.read()
            if path:
                path.write_bytes(body)
            time.sleep(.3)
            return body
        except OSError:
            if attempt==2:
                raise
            time.sleep(2)

def station_year(station, year, cache):
    name, selection, _, _ = STATIONS[station]
    url=f"{WFS}&{selection}&starttime={year}-01-01T00:00:00Z&endtime={year}-12-31T23:59:00Z&parameters=snow"
    doc=ET.fromstring(fetch(url, cache / f"{station}-{year}.xml" if cache else None))
    ids=[n.text for n in doc.findall('.//{*}identifier') if n.get('codeSpace','').endswith('/fmisid')]
    if ids!=[str(station)] or name not in [n.text for n in doc.findall('.//{*}name')]:
        raise ValueError(f"Unexpected station {ids} for {year}")
    if [n.get('name') for n in doc.findall('.//{*}field')]!=["snow"]:
        raise ValueError("Unexpected observation type")
    positions=doc.findtext('.//{*}positions').split()
    raw=doc.findtext('.//{*}doubleOrNilReasonTupleList').split()
    if len(positions)!=3*len(raw):
        raise ValueError("Positions and observations differ")
    days=(dt.date(year+1,1,1)-dt.date(year,1,1)).days
    values=[None]*days
    prev=-1
    for stamp,text in zip(positions[2::3],raw):
        point=dt.datetime.fromtimestamp(int(stamp),dt.timezone.utc)
        k=point.timetuple().tm_yday-1
        if point.year!=year or point.time()!=dt.time() or k<=prev:
            raise ValueError("Invalid date")
        prev=k
        if text=="NaN":
            continue
        v=float(text)
        if not v.is_integer() or v < -1:
            raise ValueError(f"Unexpected snow code {text}")
        values[k]=int(v)
    return dict(station=station,source=url,cm=values)

def main(cache):
    for place,ids in [('karjanlahti',[101503]),('lankamaa',[101558,137208])]:
        archive=dict(unit="cm",parameter="snow",provider="Ilmatieteen laitos",years={})
        for sid in ids:
            name,_,start,end=STATIONS[sid]
            for year in range(start,end+1):
                archive["years"][year]=station_year(sid,year,cache)
            days=[(v,str(dt.date(y,1,1)+dt.timedelta(days=i))) for y in range(start,end+1)
                  for i,v in enumerate(archive['years'][y]['cm']) if v is not None]
            peak=max(v for v,_ in days)
            stamps=[s for v,s in days if v==peak]
            print(name,len(days),'days, peak',peak,stamps,flush=True)
        path=ROOT/"data"/f"{place}-snow.json"
        path.write_text(json.dumps(archive,ensure_ascii=False,allow_nan=False,separators=(',',':'))+"\n")

if __name__=="__main__":
    main(Path(sys.argv[1]) if len(sys.argv)>1 else None)
