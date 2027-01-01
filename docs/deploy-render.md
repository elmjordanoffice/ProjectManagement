# Putting the demo on Render

This page puts a **demo copy** of Almodeer on the internet with Render (render.com), so people can try it from a link. It takes about half an hour, most of it waiting.

> **This is a demo copy, for fictional data only.** Anyone who has its link can sign in as any of the demo people, with no password, and see and change everything that person can. Never put a real contract, a real person's name or a customer's document in it.

The demo copy is the fictional company Sarab Systems with three projects, all made up:

- **Qamar patient portal**, a contract project that is running late. It is the one to start with.
- **Wadi Ghaim refill app**, a project run in sprints.
- **Qamar lab results app**, a finished project, with its closing papers, what was learned and what it was worth.

Deputy answers from hand-written answers, not a live AI model, and the app treats 10 March 2027 as today, so the plans always look the same.

## Before you start

- **Costs.** Render charges by the month for each part. See Render's pricing page, https://render.com/pricing, for today's prices. The Blueprint asks for a paid web service ("Starter"), because the disk that keeps uploaded files needs one, and a small paid database ("Basic-256mb"), because a free Render database expires after a few weeks. These points are from memory and were not checked against Render's current terms; Render shows the price of each part before you confirm.
- **Region.** The demo runs in Frankfurt, the nearest region Render has: it has none in the Middle East. Decision E6 (`docs/architecture.md` section 10) keeps real customer data in the UAE, so Render suits this demo, or a pilot that uses fictional data only. It is not the place for real customers.

## Steps

1. **Create a Render account.** Go to https://render.com and choose **Get Started**. Sign up with **GitHub**, using the GitHub account that can see the Almodeer repository (`elmjordanoffice/ProjectManagement`).
2. **Give Render access to the repository.** GitHub asks which repositories Render may see. Choose **Only select repositories**, pick `ProjectManagement`, and confirm. If you skipped this, it is in Render's account settings, under GitHub, **Configure**.
3. **Create the Blueprint.** In the Render dashboard, choose **New**, then **Blueprint**. Pick the `ProjectManagement` repository. Set the branch to `claude/amazing-albattani-5zhcs7`. Give the Blueprint a name, such as "Almodeer demo".
4. **Apply.** Render reads `render.yaml` from the branch and lists what it will create: a web service called `almodeer-demo` and a database called `almodeer-demo-db`, both in Frankfurt. Check the prices it shows, add a card if asked, and choose **Apply** (the button may say **Deploy Blueprint**).
5. **Wait for the build.** Open `almodeer-demo` and its **Logs**. The first build takes a while, perhaps ten to twenty minutes (an estimate); later ones are quicker. It is ready when the service says **Live**. The last lines of the log then include `start.demo_seeded` and `samples.added` (the first time) and `server.start`.
6. **Open the link.** The address is at the top of the `almodeer-demo` page, such as `https://almodeer-demo.onrender.com` (Render may add a few letters if the name is taken). Share this link only with people who should see the demo.
7. **Sign in.** The sign-in page lists the demo people under **Development sign-in**. Choose one; there is no password. Start with Layla Haddad, the project manager.

| Person | Email | Role in the demo |
|---|---|---|
| Layla Haddad | layla@sarab.example | Project manager |
| Hana Aziz | hana@sarab.example | Co-manager |
| Yousef Karim | yousef@sarab.example | Team member |
| Omar Saleh | omar@sarab.example | Sponsor |
| Faris Nasser | faris@sarab.example | Organisation owner |
| Noura Al-Faisal | noura@sarab.example | Portfolio lead |
| Maha Qasim | maha@sarab.example | Organisation administrator |
| Salma Rahman | salma@qamar-health.example | Client representative |
| Rami Aoun | rami@bayan-hosting.example | Vendor representative |
| Lina Farouk | lina@sarab.example | Team member of Wadi Ghaim refill app |
| Reem Khatib | reem@wadi-ghaim.example | Client representative of Wadi Ghaim refill app |

Any other email address, typed under **Another address**, gets a new, empty account of its own.

## After that

- **Every push to the branch `claude/amazing-albattani-5zhcs7` redeploys the demo.** Render builds the new version, then restarts the demo on it, so the demo may be unavailable for a minute or so. What people did in the demo stays: the demo company is created only on the first start, and later starts add only the sample projects a new version brings that the demo does not hold yet. The start that adds them takes a few minutes longer.
- **If a deploy fails**, the reason is at the end of the service's **Logs**. Problems with the settings are written in plain words, with what to do. One of them says the database user "may not create the database role": Almodeer needs two database roles of its own, and if Render's database user is not allowed to create them, ask Render support to create them as the message describes. If the logs say the service ran out of memory, choose a larger instance type in the service's **Settings**.
- **To start the demo afresh**, delete the Blueprint's service and database in Render, then apply the Blueprint again.

## How it works

For whoever looks after it:

- `Dockerfile` builds one image: the server, the web app it serves from the same address, the background worker, and the headless Chromium that prints plans and reports to PDF.
- The written answers and the program that makes the other two projects (`apps/server/scripts/samples.ts`) are in the image only because `render.yaml` sets `AI_PROVIDER` to `fixture`, which Render hands to the build with the service's other settings. That is how Render's documentation describes it in search results; the page itself could not be opened and it was not tried on Render. If they are missing all the same, the copy starts with Deputy off and the first project alone, and its log says `server.no_written_answers`.
- `render.yaml` is the Blueprint: one Docker web service with a 1 GB disk for uploaded files, and one PostgreSQL 16 database. Render generates the secrets (`generateValue`). The health check is `/healthz`.
- Before the server starts, its start step (`apps/server/src/start.ts`, `apps/server/src/deploy.ts`) connects as the database's owner, creates the two login roles the database rules expect (`almodeer_app` and `almodeer_auth`, without the right to bypass row-level security) and sets their passwords from `ALMODEER_APP_DB_PASSWORD` and `ALMODEER_AUTH_DB_PASSWORD` on every start, applies the migrations (what one of them had to put right in the data is logged as `start.migration_found`, with the migration and the numbers), seeds the demo company if it is missing, goes on as an unprivileged user, adds the sample projects that are missing, played through the app's own server on the days of their stories, and then starts the server. A sample that can't be made is logged as `start.samples_not_added` and keeps nothing from starting.
- The public address (`BETTER_AUTH_URL` and `APP_ORIGIN`) comes from `RENDER_EXTERNAL_URL`, which Render sets for a web service. For a domain of your own, set both in the service's **Environment** to that address.
- The file key comes from `FILE_ENCRYPTION_SECRET`, so files stay readable as long as that setting is unchanged.

**What was checked, and what was not.** The image was built and run locally with Docker against PostgreSQL 16, with a database user that may create roles but is not a superuser, as Render's is expected to be: the roles were created, the migrations applied, the demo seeded once and not again on restart, signing in as Layla and opening Today worked, a plan exported to PDF, and an uploaded PDF was read. On 24 December 2026 the image was built again as `render.yaml` has it built and run with that file's settings, without a browser: it started, seeded once and not again, signed Layla in, read an uploaded PDF and exported a report to PDF. At the turn of the year the update itself was rehearsed, from the version that was on Render then and from the first one that could run there: the older version was started with its own data, a contract was uploaded and read in it, and the new image was then started on the same database and the same disk, held to 512 MB of memory and half a processor while it updated the database and added the samples. The pages were opened afterwards with more room, so how quick they are on a small instance wasn't measured. Each time the projects, the documents and the files were as they had been, the two newer sample projects were added beside them, a new contract could be uploaded and a new report written, and 43 pages opened without a fault for each of eight people of the demo. `render.yaml` was written from Render's Blueprint specification as known, **not checked against Render's current specification**. Whether Render's database user may create roles, the prices, and how long Render's build takes were not checked either.

## A real copy

A real copy, for a real customer, is a different setup from this demo, on Render or on any other host: `docs/deploy.md`.
