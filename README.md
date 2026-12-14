# Team-Empire-Test

Team Empire Performance Portal (static PWA on GitHub Pages).

## Shared storage (Google Sheet) – "Unknown action" fix

The forms (Callback Input, Observation, Requirement/Requests) talk to a Google
Apps Script Web App whose URL is in `config.json` → `backendUrl`.

If a page shows **"Unknown action"** (or **"Unknown kind"**), the deployed Apps
Script is an older `Code.gs` than the page expects. The page now detects this
automatically and falls back to the old request format, so forms keep working
and the banner warns that the script is old. To remove the warning:

1. Open the Apps Script project behind the `/exec` link.
2. Replace `Code.gs` with [`backend/Code.gs`](backend/Code.gs) and save.
3. **Project Settings → Script properties**: set `ADMIN_KEY` (any secret).
   Optionally set `SHEET_ID` (spreadsheet id of the storage sheet).
4. **Deploy → Manage deployments → Edit (✏) → Version: New version → Deploy.**
   (Execute as: Me · Who has access: Anyone.)
5. Requests → Setup → **Test connection** should now say *Connected · new format*.

One-time repair: an earlier script build wrote some `roster_requirements` rows
one column to the left (EID in `forDate`, date in `agentName`, shift in `tl`).
Run `repairShiftedRosterRows()` once from the Apps Script editor to fix them.
The page also corrects those rows on read, so nothing is lost if you don't.

Notes:
- `forms.js` also maps the old column names (`agentEid`, `date`, `kind`,
  `duration`, `itemTitle`, `text`, `type`, `number`, `name`) to the field names
  the page uses, so old and new sheet layouts both display correctly.
- Bump the service-worker version in `sw.js` (the `VERSION` line) whenever
  static files change, so phones pick up the new code.
