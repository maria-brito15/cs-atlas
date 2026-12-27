# Historical data

Imported: Valve VRS snapshots, 2024-08 to present; match dates reach back to 2024-02.
The import is incremental and resumable: one transaction per snapshot, recorded in `import_checkpoint`.

**How a match is identified.** Valve has no stable match id across snapshots and relabels lineups when a team renames.
A match is matched on date + lineup + result, with the opponent checked. Checked against the latest snapshot for 359 rosters:
294 counts are exact; 65 differ, and overall we hold 11,029 against 10,599 listed (+4%). Part of that excess is expected
(a check counting any 3 shared players includes earlier line-ups); some may be duplicates. Not yet measured which.

**Known gaps:** everything before 2024; CS 1.6 and early CS:GO; scores, maps, event names per match; unranked activity.
No licensed source for these was secured. Coverage is visible at `/coverage`.
