# Client kit

What we need from you to put your project on the interactive map, and the exact
format of each part. Follow these and your data works without custom development.

| Part | Guide | Needed |
|---|---|---|
| Your units, live | [UNITS-API.md](UNITS-API.md) | One of these two |
| Your units, as a workbook | [SPREADSHEET.md](SPREADSHEET.md) | One of these two |
| Plans, photos, tours, PDFs | [FILES.md](FILES.md) | Yes |

**The one rule behind everything: the Unit ID.** Each unit has one ID, the same in
your API, your workbook and your file names. It never changes and is never reused.
Use letters, digits, `-`, `_` and `.` only, for example `C1-401` or `MT07-020`.

**If your API and your workbook disagree, the API is right.** With both, the
workbook only fills in what the API doesn't have.

**Don't send what visitors may not see.** Leave out prices that aren't public.

## Steps

1. Choose your project type and take its workbook from `workbooks/`.
2. Send one image per level: the masterplan or site, each building, each floor.
   At least 3000 px wide, with the outlines of plots or units clearly visible.
3. Fill in the workbook, or give us the address of your API (and its token,
   separately and never by email).
4. Name the files by the rule and send them as one folder.
5. We run the checker on all of it and send back what needs fixing, if anything.

| Project type | Workbook |
|---|---|
| Apartment building, floor by floor | `workbooks/floors-first.xlsx` |
| Villa community or masterplan | `workbooks/masterplan-villas.xlsx` |
| Towers with façade videos | `workbooks/facade-video.xlsx` |
| Building you can turn (drone orbit) | `workbooks/orbit-tower.xlsx` |
