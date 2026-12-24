# Petter House

A small, private, installable web app for one household: dinners and groceries, family memories, dates and plans.

This repository holds **code only**. Names, photos, notes and recipes live in a private database that needs a sign-in.

- `public/` static app, no build step (ES modules, service worker, vendored supabase-js and fonts)
- `api/import.py` reads a recipe page's published recipe data for the signed-in account
- `db/schema.sql` tables and row-level security
- `tools/` local preview, seed, icon and font scripts; `private/` is git-ignored

Local preview: `python tools/dev_server.py`, then open `http://localhost:5174/public/index.html?local=1`.
Tests: `http://localhost:5174/public/tests/index.html?local=1`.
