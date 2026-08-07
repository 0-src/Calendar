# Calendar

A local-first personal finance calendar built with SvelteKit, SQLite, and Tauri.

Calendar organizes transactions by date and includes CSV/OFX imports, categories, recurring
charges, budgets, and spending statistics. Data stays in a local SQLite database.

Packaged upgrades keep that database in Tauri's app-data directory. Before an existing database
is opened by a different Calendar version, the app creates a SQLite backup in an adjacent
`backups` directory and then runs the bundled Drizzle migrations. The current version, release
link, and latest upgrade-backup path are shown under Manage → Settings.

## Development

Requires Node.js 22, Rust, and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)
for your platform.

```sh
cp .env.example .env
npm install
npm run db:migrate
npm run tauri dev
```

Quality checks:

```sh
npm run check
npm run lint
npm test
```

## Releases

Releases are built locally for Windows and Linux, then uploaded to GitHub. New installations start
with an empty database and no predefined categories or groups.

```sh
npm run release:linux
npm run release:windows
```

Build each release on its matching operating system. The commands run the privacy audit, checks,
and tests before producing AppImage/Debian packages on Linux or an NSIS setup executable on
Windows. If Linux uses a distribution-provided Node launcher, set `CALENDAR_NODE_BINARY` to the
executable from an official Node.js distribution.
