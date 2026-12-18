# Seasonal Section for Jellyfin

Adds a **seasonal row to the home page**. The row's name changes with the time of year
("Christmas Magic" in December, "Spooky Season" in October) and it fills itself with the
movies and shows in your library that fit the season.

Only administrators can change anything. Regular users just see the row.

## What it does

- Shows a row on the home page during each season's dates, and nothing outside them.
- Finds items by **title, tags and genres**. If you use TMDb metadata, its keywords are stored as tags, which gives the best matches.
- Per season, the admin chooses:
  - the **section name** (a separate name for movies and for shows when they are split)
  - the **start and end date** (windows that cross New Year, like Dec 27 to Jan 3, work)
  - the **layout**: one mixed row, movies only, shows only, or two separate rows
  - the **keywords** used to find items
  - whether the season is on or off
- Admin-wide settings: turn the whole section on or off, choose where the row sits (top, after Continue Watching / Next Up, or bottom) and how many items each row shows.
- Built-in seasons: Christmas, New Year, Valentine's Day, Easter, Halloween, and Thanksgiving (off by default). Add, delete, reorder or reset them.
- If two seasons overlap, both rows are shown. If nothing in your library matches, no row appears.

## Settings (admin only)

**Dashboard > Plugins > Seasonal Section.**

Each season has a **Preview in this browser** button. It shows that season on your own home
page right now, regardless of dates, so you can check the result. Nobody else sees it.

Changes reach pages that are already open within about 10 minutes. A page refresh shows them straight away.

Notes:
- Easter moves every year, so its dates are fixed in the defaults. Adjust them once a year.
- Keywords are matched against words, so "elf" finds *Elf* but not *Shelf Life*.
- Descriptions are not searched, only titles, tags and genres.

## Install

### From a plugin repository
1. **Dashboard > Plugins > Repositories > Add**
2. Paste: `https://raw.githubusercontent.com/Ranul618/jellyfin-seasonal-sections-plugin/main/manifest.json`
3. Open **Catalog**, install **Seasonal Section**, restart Jellyfin, and press Ctrl+F5 in the browser.

### On a native Windows install (build it yourself)
Open PowerShell **as Administrator** in this folder and run:

```
winget install Microsoft.DotNet.SDK.10
.\build.ps1
```

The script detects your Jellyfin version and data folder, builds the plugin, copies it into
`plugins\Seasonal`, and restarts Jellyfin if it runs as a service. If Jellyfin runs from the tray,
start it again yourself.

## Releasing (for the repository link)
1. Put this folder in its own GitHub repository.
2. **Settings > Actions > General > Workflow permissions > Read and write permissions.**
3. **Actions > Release > Run workflow.**

This builds the plugin, publishes a release and creates or updates `manifest.json`.

## Requirements
- Jellyfin 12 (built against 12.4). For 10.11, build with `-p:JellyfinVersion=10.11.0` and change `net10.0` to `net9.0` in the csproj.
- The web client (browser, desktop app and Android TV web app). Apps with their own native UI do not show it.

## License
GPL-3.0. See `LICENSE`.
