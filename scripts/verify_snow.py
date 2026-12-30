"""Audit the date-indexed snow series against a second FMI response format."""
from snow import ROOT, WFS, STATIONS, ET, dt, fetch, json
from calendar import isleap


def check(station, day, value):
    query = WFS.replace("multipointcoverage", "simple")
    selection = STATIONS[station][1]
    url = f"{query}&{selection}&starttime={day}T00:00:00Z&endtime={day}T23:59:00Z&parameters=snow"
    doc = ET.fromstring(fetch(url))
    pairs = [(r.findtext("{*}Time")[:10], r.findtext("{*}ParameterValue"))
             for r in doc.findall(".//{*}BsWfsElement")
             if r.findtext("{*}ParameterName") == "snow"]
    if value is None:
        assert not pairs or pairs == [(day, "NaN")], (day, pairs)
    else:
        assert len(pairs) == 1 and pairs[0][0] == day and float(pairs[0][1]) == value, (day, value, pairs)


def main():
    meta = ET.fromstring(fetch("https://opendata.fmi.fi/meta?observableProperty=observation&param=snow&language=eng"))
    assert meta.find("{*}uom").get("uom") == "cm"
    for place, ids in [("karjanlahti", [101503]), ("lankamaa", [101558,137208])]:
        archive = json.loads((ROOT / "data" / f"{place}-snow.json").read_text())
        assert archive["unit"] == "cm" and archive["parameter"] == "snow"
        assert set(archive["years"]) == {str(y) for y in range(1990,2026)}
        for station in ids:
            name, _, start, end = STATIONS[station]
            values = {}
            for year in range(start, end+1):
                row = archive["years"][str(year)]
                assert row["station"] == station and len(row["cm"]) == 365 + isleap(year)
                for i, v in enumerate(row["cm"]):
                    assert v is None or (type(v) is int and v >= -1)
                    values[str(dt.date(year,1,1)+dt.timedelta(days=i))] = v
            peak = max(v for v in values.values() if v is not None)
            dates = {d for d,v in values.items() if v == peak}
            for test in (None, -1, 0):
                match = next((d for d,v in values.items() if v == test), None)
                if match:
                    dates.add(match)
            dates.update([min(values),max(values)])
            dates.update(d for d in values if d.endswith("-02-29"))
            for day in sorted(dates):
                check(station,day,values[day])
            print(name,len(dates),"checks passed",flush=True)


if __name__=="__main__":
    main()
