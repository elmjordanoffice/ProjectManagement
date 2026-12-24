# Almodeer (المدير)

An AI project manager that always knows the next step.

> كل مشروع يحتاج مديرًا: every project needs a manager.

It reads a project's contract, helps plan the work, and keeps the people, the plan and the promises together, in English and Arabic. This repository holds the whole app:

- `apps/server` and `apps/app`: the server and the web app, with their shared code in `packages`
- `docs/deploy.md`: putting a copy on a host of your own, on one machine or in a cloud
- `docs/settings.md`: every setting
- `docs/architecture.md`: how it is built, and why

To work on it: Node 22, pnpm and PostgreSQL 16, then `cp .env.example .env` and fill in the three secrets it names, `pnpm install`, `pnpm db:setup`, `pnpm db:seed`, and `pnpm dev:server` beside `pnpm dev:app`. `pnpm test` runs the tests.

The brand:

- `brand/index.html`: the visual brand book, in English and Arabic (open it in a browser)
- `brand/BRAND.md`: name, logo rules, colour, type and voice, as text
- `brand/logo/`: every logo file (Latin, Arabic and bilingual), as SVG and PNG
- `brand/tokens.css`: colours, both typefaces, radius and motion as CSS variables
