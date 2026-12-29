"""Verify snapshots and cross-check extrema and sample days with short API queries."""
import datetime as dt
import json
from archive import ROOT, START, END, FIELDS, PLACES, query

for place in PLACES:
    raw=json.loads((ROOT/'data'/(place+'.json')).read_text())
    d=raw['daily']
    assert raw['daily_units']==FIELDS
    assert len(d['time'])==(END-START).days+1
    for i,day in enumerate(d['time']):
        assert day==str(START+dt.timedelta(days=i))
        assert d['precipitation_sum'][i]>=0
        assert d['temperature_2m_min'][i]<=d['temperature_2m_mean'][i]<=d['temperature_2m_max'][i]
    dates={START, END, dt.date(2000,2,29),dt.date(2010,6,12)}
    for key,fn in [('precipitation_sum',max),('temperature_2m_mean',max),('temperature_2m_mean',min),('temperature_2m_max',max),('temperature_2m_min',min)]:
        value=fn(d[key])
        days=[dt.date.fromisoformat(d['time'][i]) for i,v in enumerate(d[key]) if v==value]
        print(place,key,value,days,flush=True)
        dates.update(days)
    for day in sorted(dates):
        fresh=query(place,day,day)['daily']
        for field in FIELDS:
            a,b=d[field][(day-START).days],fresh[field][0]
            assert a==b,(place,day,field,a,b)
    print(place,'Verified',len(dates),'dates,',len(d['time']),'complete days',flush=True)
