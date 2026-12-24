# Putting Almodeer on a host

Almodeer is one container image. It holds the server, the web app, the background worker and the browser that prints PDFs, and it runs the same on any host that runs containers. This page takes you from the code to a working copy, whichever host you choose. For the public demo with fictional data, see `docs/deploy-render.md`.

## What you need

| What | Why |
|---|---|
| **An address**, such as `pm.example.com`, that you can point at the host | People open it, and sign-in works only over `https://` |
| **A way to sign in**: Google, Microsoft, or any provider that speaks OpenID Connect | Almodeer keeps no passwords |
| **PostgreSQL 16** | Everything but the uploaded files |
| **A place for files**: a disk that lasts, or storage that speaks the S3 interface | Contracts and other uploads, encrypted before they are stored |
| About 2 GB of memory for each copy of the server | Printing a PDF starts a browser. An estimate, not a measurement |
| *If you want Deputy:* a key to the AI provider | Everything else works without it, and the pages say that Deputy is off |

No email service is needed: an invitation is a link you copy and send yourself.

## Which way

| | Choose it when | Files | Database |
|---|---|---|---|
| **A. One machine** | You have, or can rent, one Linux machine. The simplest, and the cheapest | On its disk | On the same machine |
| **B. A container host** with a managed database, such as AWS | You want the host to keep the database, its backups and several servers running | Object storage | The host's own |
| **C. Render** | You want the fewest steps, with one server | A Render disk | Render's own |

You can move later: see *Moving* below.

## What only you can decide

| | What hangs on it |
|---|---|
| **The host** | One of the three ways above. The image and the settings are the same, so it can be changed later |
| **The region**, the country where the data is kept | What your customers' contracts and the law ask for, and what the host has there. See below |
| **How people sign in** | Which provider, and who registers Almodeer with it. See *Sign-in* |
| **Who may open an account** | Only people who were invited and those you name: single addresses, or a whole domain |
| **Deputy** | On or off, with whose key and which model. What it reads, contracts among it, goes to that provider |
| **The backups** | Where they are kept, for how long, and who keeps `FILE_ENCRYPTION_KEY` in a second place. Without that key the uploaded files can't be read, by anyone |

**The region.** The owner's decision E6 (`docs/prd.md` section 2) keeps stored data on AWS in the UAE, `me-central-1`. It was made before what follows was looked up. These are reports, read in search results on 24 December 2026: the pages themselves could not be opened from where this was written, and neither could AWS's own status page.

- Drones hit AWS data centres in the UAE at the start of March 2026 ([The Register, 2 March 2026](https://www.theregister.com/2026/03/02/amazon_outages_middle_east/)).
- On 15 September 2026 AWS wrote on its Health Dashboard that what was kept only in one of the region's three zones, `mec1-az2`, can't be restored, and that it is still recovering the two others. It wrote that its Bahrain region can't be restored ([The National, 15 September 2026](https://www.thenationalnews.com/future/technology/2026/09/15/amazon-web-services-unable-to-restore-bahrain-data-network-knocked-out-by-iran/); [InfoQ, September 2026](https://www.infoq.com/news/2026/09/aws-middle-east-data-loss/)).
- AWS said in March 2024 that it will open a region in Saudi Arabia in 2026 ([AWS, March 2024](https://press.aboutamazon.com/2024/3/aws-to-launch-an-infrastructure-region-in-the-kingdom-of-saudi-arabia)). No announcement that it is open was found.

What holds today only AWS can say: its [Health Dashboard](https://health.aws.amazon.com/health/status), and its support before you sign anything. This page recommends no region.

## Sign-in

Do this first, for any of the three ways. You tell the provider one address, called the redirect address, and it gives you an id and a secret. In these, `pm.example.com` stands for your address.

- **Google.** In Google Cloud, open *Google Auth Platform*, then *Clients*, and create a client of the type *Web application*. Under *Authorised redirect URIs* add `https://pm.example.com/api/auth/callback/google`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- **Microsoft.** In Microsoft Entra, under *App registrations*, register an app with the *Web* redirect address `https://pm.example.com/api/auth/callback/microsoft`, and make a client secret for it. Under *Token configuration*, add the optional claims `email` and `verified_primary_email` to the ID token: without them Microsoft does not say that an email address is the person's own, and Almodeer opens no account on an address that nobody confirmed. Set `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, and `MICROSOFT_TENANT_ID` to your organisation's tenant.
- **Another provider** (Keycloak, Okta, Auth0, Zitadel and others that speak OpenID Connect; the names are examples, not tried). Create a confidential web client with the redirect address `https://pm.example.com/api/auth/callback/oidc` and the scopes `openid`, `email` and `profile`. Set `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, and `OIDC_NAME` for the button. The provider must say that the address is confirmed (`email_verified`). If its certificate comes from your organisation's own authority, give the container that authority's file and its path in `NODE_EXTRA_CA_CERTS`.

**Who may open an account.** Only people with an invitation, and those `ALMODEER_SIGN_UP_EMAILS` names: put your own address there, or your organisation's domain, such as `@example.com`. To let in everyone the provider lets in, set `ALMODEER_SIGN_UP=anyone`.

## A. One machine

1. Rent a Linux machine with at least 2 processors, 4 GB of memory and 40 GB of disk (estimates), and install Docker with its Compose plugin.
2. Point your address at the machine: an `A` record with its IP address, at the company that sold you the name. Open ports 80 and 443 to everyone, and nothing else but your own way in.
3. Get the code onto the machine, and go to its `deploy` folder.
4. Make the settings: `./make-settings.sh pm.example.com you@example.com`. It writes `.env`, with every secret made on the spot.
5. Open `.env` and fill in the sign-in provider. **Keep a copy of this file somewhere safe, away from the machine:** without its `FILE_ENCRYPTION_KEY`, nobody can read the uploaded files again.
6. Start: `docker compose up --detach --build --wait`. The first time takes a while, because it builds the image.
7. Open `https://pm.example.com`. The certificate is fetched by itself, and renewed.

- **See what it says:** `docker compose logs app`. A setting that is missing or wrong is said there in plain words. What goes wrong while people work is there as an event and a code, never with what they wrote. Three warnings about `canvas`, `DOMMatrix` and `Path2D` at each start are the PDF reader's and mean nothing here: it reads text, and draws no pages.
- **A new version:** get the new code, take a backup, then run step 6 again. The database is brought up to date as it starts.
- **Back up:** `./backup.sh` writes the database and the files together into `backups/`, while people work. Run it every night, and copy the folder to another place. The database in it is not encrypted, so guard it. A line for `crontab -e`: `0 2 * * * /path/to/deploy/backup.sh`
- **Restore:** `./restore.sh backups/<which>` puts it back, on this machine or on a new one that has the same `.env`.

## B. A container host with a managed database

The same on every such host:

1. **Build the image** and put it in the host's registry: `docker build --tag <registry>/almodeer .`, then `docker push <registry>/almodeer`. Build on the same kind of processor as the host's, x86 or ARM.
2. **Create the database**, PostgreSQL 16, that only your containers can reach. Note the address of its owner. Add `?sslmode=verify-full` to the address, and give the host's certificate authority in `DATABASE_CA_CERT`.
3. **Create a bucket** that is closed to the public, with its versions kept, and let the containers read, write, delete and list in it.
4. **Put the secrets** in the host's place for secrets. `docs/settings.md` has each setting and the command that makes it.
5. **Prepare the database**, once now and again before every new version: run the image with the command `prepare`, and `DATABASE_OWNER_URL`, `DATABASE_CA_CERT`, `ALMODEER_APP_DB_PASSWORD` and `ALMODEER_AUTH_DB_PASSWORD`. It makes the two users the server works as, and the tables. Only this step needs the owner's address.
6. **Run the server** with the command `serve`, one or more of it, with `DATABASE_URL` and `AUTH_DATABASE_URL`: the owner's address with the users `almodeer_app` and `almodeer_auth` and their two passwords. Set `ALMODEER_WORKER=0`.
7. **Run one worker** with the command `worker` and the same settings. It reads documents and prepares reports. More than one is fine: no work is done twice. It looks for new work every two seconds, so a file waits at most that long before it is read. For a small copy leave the worker out, and leave `ALMODEER_WORKER` unset.
8. **Put the host's load balancer in front**, with `https://`, and set `TRUSTED_PROXIES` to the range it sits in, or `private`.

What the load balancer and the host need to know:

| | |
|---|---|
| Port | 8787, or what `PORT` says |
| Is it alive | `/healthz` |
| Is it ready for people | `/readyz`: the database answers and is prepared for this version. It says no more than yes or no |
| Idle time-out | 60 seconds or more. Live updates say something every 25 seconds |
| Buffering | None, for live updates. The server asks for none in its answers |
| The largest upload | 51 MB; 501 MB when Deputy reads a new project's contract with nine annexes at once |
| Stopping | 30 seconds. The server finishes what it is doing in 20, and hands a longer job to the next worker |
| User | Any host that forbids root: `10001:10001` |
| Files | The root can be read-only, with a writable `/tmp` |

If your host's database user may not make users, ask whoever may to make both, as plain users that sign in with a password, and leave the two passwords out of step 5:

```sql
create role almodeer_app login password '…';
create role almodeer_auth login password '…';
```

**Back up** both halves. The database: the host's automatic backups, or `pg_dump --format custom` with the owner's address. The files: the bucket's versions and a copy in another place, or `copy-files s3 disk` (below). Back the database up first and the files after it, so that no file the database knows is missing.

### On AWS

| Step | On AWS |
|---|---|
| 1 | Elastic Container Registry |
| 2 | RDS for PostgreSQL, not public. Its first user may make the two others. It accepts only encrypted connections from version 15 on. `DATABASE_CA_CERT` is the bundle at https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem, or that of your region in the same place |
| 3 | S3, with `S3_BUCKET`, `S3_REGION` and no key: give the *task role* `s3:GetObject`, `s3:PutObject` and `s3:DeleteObject` on `arn:aws:s3:::<bucket>/*`, and `s3:ListBucket` on `arn:aws:s3:::<bucket>` |
| 4 | Secrets Manager, passed to the container under *secrets* in the task definition. The *task execution role* must be allowed to read them |
| 5 | A task of its own on ECS Fargate, whose command is `prepare` |
| 6, 7 | Two ECS services on Fargate, with the commands `serve` and `worker`. ECS gives a container 30 seconds to stop unless told otherwise |
| 8 | An Application Load Balancer with a certificate from Certificate Manager, whose target group asks `/readyz`. Its idle time-out is 60 seconds by default, which is enough |

**App Runner is closed to new customers** since 30 April 2026, and AWS points them to ECS Express Mode ([AWS](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html)).

The region is yours to choose: see *What only you can decide*.

## C. Render

`render.yaml` makes the demo, not a real copy. For a real copy, make a web service from the repository's `Dockerfile` with a disk mounted at `/var/data`, and a PostgreSQL 16 database, and set: `DATABASE_OWNER_URL` (the database's internal address), `ALMODEER_APP_DB_PASSWORD`, `ALMODEER_AUTH_DB_PASSWORD`, `BETTER_AUTH_SECRET`, `FILE_ENCRYPTION_KEY`, `FILE_SIGNING_SECRET`, `ALMODEER_SIGN_UP_EMAILS`, `TRUSTED_PROXIES=private`, and a sign-in provider. Set `BETTER_AUTH_URL` for an address of your own. Set none of the demo's settings. The health check is `/readyz`. A service with a disk runs as one server; for more, use object storage and no disk. Render has no region in the Middle East.

## The first day

1. Open the address and sign in with the account you named in `ALMODEER_SIGN_UP_EMAILS`.
2. You have a space of your own. Open *Organisation*, then *Settings*, and give it your organisation's name.
3. *New project*, with its contract.
4. *Team and roles*, *Invite someone*: copy the link and send it yourself. It works for 14 days, for that email address alone.

## Moving

- **Files from a disk to object storage.** Set the `S3_` settings, run the image with `copy-files disk s3` and the disk still mounted, while people work. Then set `FILE_STORAGE=s3`, start the server again, and run the copy once more for what came in between. It removes nothing, can be stopped and run again, and names any file it can't read. `copy-files s3 disk` goes the other way.
- **To another host.** Back up here, restore there, with the same `FILE_ENCRYPTION_KEY`. Then point the address at the new host.

## What was tried, and what was not

On 24 December 2026, on one Linux machine with x86 processors:

- **Tried, and kept as tests** (`pnpm walk`, which continuous integration runs on every change): the real image in production mode, from an empty database. It refuses each demo setting by name; one person signs in, names the organisation, makes a project, uploads a contract, exports a report to PDF and Word, and invites a second; a stranger is turned away; everything stops and starts again, and nothing is gone. Once as in B, with two servers, a worker, a database that takes encrypted connections alone and files in object storage; once as one container with its files on a disk, which then move to object storage. And as in A, with the folder `deploy` as it is: brought up, backed up, destroyed, restored, and the contract opened again.
- **Tried once:** the uploaded files against two S3-compatible servers by other authors, Versity's gateway and SeaweedFS.
- **Not tried:** any real host, AWS and Render included; Amazon S3 itself, and a container's role as its key; Google, Microsoft or any real sign-in provider, whose place a test provider took; a certificate for a real address; the steps in a browser with the image on ARM processors, where continuous integration built it and walked the rest; how many people one server carries.
- **Not there yet: a phone app for a copy of your own.** People open Almodeer in a browser, at your address. A phone app would have to be given that address when it is built, and nothing here does that.
- **Not read:** the pages of AWS, Render, Docker and Caddy could not be opened from where this was written. What this page says about them comes from search results of the same day, from the copies of Docker's and Caddy's documentation on GitHub, and from Microsoft's own page. That is why it names what to make on a host and not which buttons to press.
