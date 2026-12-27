"""Builds src/data/dataset.json from the source workbooks in data/source/.

Usage: python3 scripts/build_data.py
Faculty work emails are deliberately NOT copied into the JSON (it is committed to git).
"""
import json, re, datetime, openpyxl

SRC = 'data/source/'
OUT = 'src/data/dataset.json'
DROP = {'WorkEmail'}


def camel(s):
    s = re.sub(r'[^0-9A-Za-z]+', ' ', s).strip()
    parts = s.split()
    return parts[0][0].lower() + parts[0][1:] + ''.join(p[:1].upper() + p[1:] for p in parts[1:])


def table(wb, name):
    ws = wb[name]
    it = ws.iter_rows(values_only=True)
    head = next(it)
    out = []
    for row in it:
        if all(v is None for v in row):
            continue
        rec = {}
        for h, v in zip(head, row):
            if h is None or h in DROP:
                continue
            if isinstance(v, (datetime.datetime, datetime.date)):
                v = v.strftime('%Y-%m-%d')
            if isinstance(v, str):
                v = v.strip() or None
            rec[camel(h)] = v
        out.append(rec)
    return out


tt = openpyxl.load_workbook(SRC + 'Timetable_data_-_website.xlsx', data_only=True)
cal = openpyxl.load_workbook(SRC + 'Calendar_and_holidays_-_website.xlsx', data_only=True)

data = {
    'meta': {'term': 'Even Semester 2026-27', 'campus': 'CMS Lalbagh Campus', 'sourceDate': '2026-12-27'},
    'timetable': table(tt, 'Timetable'),
    'faculty': table(tt, 'Faculty'),
    'sections': table(tt, 'Sections'),
    'courses': table(tt, 'Courses'),
    'allotment': table(tt, 'Allotment'),
    'classTeachers': table(tt, 'Class_Teachers'),
    'rooms': table(tt, 'Rooms'),
    'externals': table(tt, 'Externals'),
    'toConfirm': table(tt, 'To_Confirm'),
    'sourceChecks': table(tt, 'Checks'),
    'events': table(cal, 'Events'),
    'holidays': table(cal, 'Holidays'),
}
with open(OUT, 'w') as f:
    json.dump(data, f, indent=1, ensure_ascii=False)
print({k: len(v) for k, v in data.items() if isinstance(v, list)})
