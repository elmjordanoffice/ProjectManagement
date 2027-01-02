# Putting Almodeer on a host

Almodeer is one container image: a package with the server, the web app, the background worker and the browser that prints PDFs, which runs on any host that runs containers. For the public demo, see `docs/deploy-render.md`.

In the examples, `pm.example.com` stands for your address and `you@example.com` for your email. What stands in `<…>` is yours to fill in.

## What you need

| What | Why |
|---|---|
| **An address**, such as `pm.example.com`: a name you have bought, or a part of one | Where you bought it, you point it at the host |
| **A way to sign in**: Google, Microsoft, or any provider that speaks OpenID Connect | Almodeer keeps no passwords |
| **A database**, PostgreSQL 16 | Everything but the uploaded files. Way A brings its own |
| **A place for files**: a disk that lasts, or object storage that speaks the S3 interface, such as Amazon S3 | The uploaded files, encrypted before they are stored |
| About 2 GB of memory for each copy of the server | Measured with 512 MB: everything works, a few files at a time. But an archive of more than 80 MB can't be exported, and a PDF of more than 7 MB has no preview. Worked out from that, 2 GB are enough for an archive of up to 690 MB and for a preview of every PDF |
| *If you want Deputy*, the AI assistant that reads contracts and drafts plans: a key from Anthropic | Everything else works without it |
| *If your people are to have the phone app*, once there is one for others: an app that was built with your address written into it | Only then does the way back from signing in belong to the app alone. See *The phone app* below |

No email service is needed: an invitation is a link you copy and send yourself.

## Which way

| | Choose it when |
|---|---|
| **A. One machine** | You want the fewest parts. Any Linux machine will do, at AWS or elsewhere |
| **B. A container host**, such as AWS, with its own database and object storage | You want several servers, and the host to keep the data |
| **C. Render** | You want Render to run it |

## What only you can decide

| | What hangs on it |
|---|---|
| **The region**, where the data is kept | What your customers' contracts and the law ask for. See below |
| **The host**, and **how people sign in** | One of the three ways, and which provider |
| **Who may open an account** | Those who were invited, and those you name |
| **Deputy** | On or off, with whose key and which model. What it reads, contracts among it, goes to Anthropic |
| **The backups** | Where they are kept, for how long, and who keeps `FILE_ENCRYPTION_KEY` in a second place |

**The region.** The owner's decision E6 (`docs/prd.md` section 2) keeps stored data on AWS in the UAE, `me-central-1`. These reports were found later, on 24 December 2026, in search results; the pages themselves could not be opened.

- Drones hit AWS data centres in the UAE at the start of March 2026 ([The Register, 2 March 2026](https://www.theregister.com/2026/03/02/amazon_outages_middle_east/)).
- On 15 September 2026 AWS wrote that what was kept only in one of the region's three zones, `mec1-az2`, can't be restored, that it is still recovering the two others, and that its Bahrain region can't be restored ([The National, 15 September 2026](https://www.thenationalnews.com/future/technology/2026/09/15/amazon-web-services-unable-to-restore-bahrain-data-network-knocked-out-by-iran/); [InfoQ, September 2026](https://www.infoq.com/news/2026/09/aws-middle-east-data-loss/)).
- AWS said in March 2024 that it will open a region in Saudi Arabia in 2026 ([AWS, March 2024](https://press.aboutamazon.com/2024/3/aws-to-launch-an-infrastructure-region-in-the-kingdom-of-saudi-arabia)). No announcement that it is open was found.

What holds today only AWS can say, on its [Health Dashboard](https://health.aws.amazon.com/health/status) or through its support. This page recommends no region.

## Sign-in

Do this first, whichever way you choose. You tell the provider one address, the redirect address, and it gives you an id and a secret for the settings named here.

- **Google.** In [Google Cloud](https://console.cloud.google.com), open *Google Auth Platform*. Under *Audience*, choose *Internal* if everyone is in your own Google Workspace, and otherwise *External*, and publish it. Under *Clients*, create one of the type *Web application* with the authorised redirect URI `https://pm.example.com/api/auth/callback/google`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- **Microsoft.** In [Microsoft Entra](https://entra.microsoft.com), under *App registrations*, register an app with the *Web* redirect address `https://pm.example.com/api/auth/callback/microsoft`. Its overview shows `MICROSOFT_CLIENT_ID`, the *Application (client) ID*, and `MICROSOFT_TENANT_ID`, the *Directory (tenant) ID*. Make a client secret: `MICROSOFT_CLIENT_SECRET` is its *Value*, not its ID. Under *Token configuration*, add the optional claims `email` and `verified_primary_email` to the ID token. Without them Microsoft does not say that an email address is the person's own, and Almodeer opens no account.
- **Another provider**, such as Keycloak, Okta, Auth0 or Zitadel (none of them tried). Create a confidential web client with the redirect address `https://pm.example.com/api/auth/callback/oidc` and the scopes `openid`, `email` and `profile`. Set `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, and `OIDC_NAME` for the button. The provider must say that the email address is confirmed (`email_verified`). If its certificate comes from your organisation's own authority, name that authority's file in `NODE_EXTRA_CA_CERTS`.

**Who may open an account.** Only people with an invitation, and those `ALMODEER_SIGN_UP_EMAILS` names: your own address to begin with, or a whole domain, such as `@example.com`.

## A. One machine

Type these on the machine as root, which `sudo -i` makes you.

1. Rent a machine with Ubuntu 24.04, at least 2 processors, 4 GB of memory and 40 GB of disk (estimates). On AWS that is an EC2 machine of the type `t3.medium`, with an *Elastic IP*, so that its number stays the same.
2. Where you bought your address, add an `A` record for it with the machine's IP number. In the machine's firewall, on AWS its *security group*, open ports 80 and 443 to everyone, and port 22, your own way in, to yourself alone.
3. Install [Docker Engine](https://docs.docker.com/engine/install/ubuntu/). `docker compose version` answers once it is there.
4. Get the code: `git clone --depth 1 <the repository's address> almodeer`, then `cd almodeer/deploy`. The address is behind *Code* on the repository's page on GitHub. It brings about 1 GB, nearly all of it pictures of the design, which the image leaves out; without `--depth 1` it is more than twice that.
5. Make the settings: `./make-settings.sh pm.example.com you@example.com`. It writes them to `.env` in that folder and makes every secret. The email is the one that may open the first account.
6. Fill in the sign-in provider: `nano .env`, between the single quotes. For Deputy, fill in its two lines too (`docs/settings.md`). **Then keep a copy away from the machine:** `cat .env` shows it, for your password manager. Without its `FILE_ENCRYPTION_KEY`, nobody can read the uploaded files again.
7. Start: `docker compose up --detach --build --wait`. It builds the image, which takes a while, and comes back when Almodeer is ready. A build that ends with *Killed* ran out of memory: take a larger machine.
8. Open `https://pm.example.com`. The certificate is fetched by itself once the address points here, and renewed.

From then on, in the same folder:

- **See what it says:** `docker compose logs app`. A setting that is missing or wrong is named there in plain words. The warnings about `canvas`, `DOMMatrix` and `Path2D` mean nothing.
- **Change a setting:** edit `.env`, then run step 7 again.
- **Memory:** the app takes 2 GB at most, and the rest of the machine is the database's. On a larger machine, write `ALMODEER_MEMORY=4g` in `.env`, leave the database 2 GB, and run step 7 again.
- **A new version:** back up, `git pull`, then run step 7 again.
- **Back up:** `./backup.sh` writes the database and the files together into a new folder in `backups`, while people work. For every night at two, by the machine's clock, `crontab -e` and the line `0 2 * * * /root/almodeer/deploy/backup.sh`. Copy each one to another place, such as `scp -r backups/<which> <user>@<another machine>:`, and guard it: its database is not encrypted. Nothing removes old ones.
- **Restore:** `./restore.sh backups/2027-03-10-020000` puts that one back. On a new machine, do steps 1 to 4, put your `.env` and the backup in the folder, and run `docker compose build` first.

## B. A container host with a managed database

What each step is called on AWS stands below.

1. **Build the image** on a computer with Docker, in the repository's folder, and put it in the host's registry, its store of images: `docker build --tag <registry>/almodeer .`, then `docker push <registry>/almodeer`. If your computer's processor is of another kind than the host's, add `--platform linux/amd64` for x86 or `--platform linux/arm64` for ARM.
2. **Create the database**, PostgreSQL 16, named `almodeer`, that only your containers can reach. Name its owner `almodeer_owner`, with a password of letters and digits alone, since it becomes part of an address.
3. **Create a bucket** for the files, closed to the public, with its versions kept. No two copies of Almodeer ever share one.
4. **Write down the settings**. What holds a key or a password goes in the host's place for secrets. Each `<random>` is a new `openssl rand -hex 32`.

   For the server and the worker:

   ```
   BETTER_AUTH_URL=https://pm.example.com
   ALMODEER_SIGN_UP_EMAILS=you@example.com
   GOOGLE_CLIENT_ID=<or the settings of another provider>
   GOOGLE_CLIENT_SECRET=<…>
   BETTER_AUTH_SECRET=<random>
   FILE_SIGNING_SECRET=<random>
   FILE_ENCRYPTION_KEY=<openssl rand -base64 32; keep a copy in a second place>
   FILE_STORAGE=s3
   S3_BUCKET=<the bucket's name>
   S3_REGION=<its region, such as eu-west-1>
   DATABASE_URL=postgres://almodeer_app:<app password>@<database host>:5432/almodeer?sslmode=verify-full
   AUTH_DATABASE_URL=postgres://almodeer_auth:<auth password>@<database host>:5432/almodeer?sslmode=verify-full
   DATABASE_CA_CERT=<the certificate authority the host offers for its databases, as text>
   TRUSTED_PROXIES=private
   ALMODEER_WORKER=0
   ```

   For step 5 alone, which is the only one that needs the owner:

   ```
   DATABASE_OWNER_URL=postgres://almodeer_owner:<owner password>@<database host>:5432/almodeer?sslmode=verify-full
   DATABASE_CA_CERT=<the same>
   ALMODEER_APP_DB_PASSWORD=<app password: random>
   ALMODEER_AUTH_DB_PASSWORD=<auth password: random>
   ```

   Outside AWS the bucket also needs `S3_ENDPOINT`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. `docs/settings.md` has every setting.
5. **Prepare the database:** run the image once with the command `prepare`. It makes the tables, and the two users the server works as. It is done when the container ends with code 0, and otherwise its log says why.
6. **Run the server** with the command `serve`, one or more of it.
7. **Run one worker** with the command `worker`. It reads documents and prepares reports. For a small copy, leave the worker and `ALMODEER_WORKER` out.
8. **Put the host's load balancer in front**, with a certificate for your address, and point the address at it.

**A new version:** steps 1 and 5, then start the servers and the worker again on the new image.

What the load balancer and the host need to know:

| | |
|---|---|
| Port | 8787, or what `PORT` says |
| Is it alive, is it ready | `/healthz`, `/readyz` |
| Idle time-out | 60 seconds or more, and no buffering, for live updates |
| The largest upload | 51 MB; 501 MB for a new project's contract with nine annexes |
| Time to stop | 30 seconds |
| Where root is forbidden | The user `10001:10001`. The files can be read-only, but for `/tmp` |

If the database's owner may not make users, ask whoever may to make both, with the passwords you chose, and leave the two passwords out of step 5:

```sql
create role almodeer_app login password '<app password>';
create role almodeer_auth login password '<auth password>';
```

**Back up** both halves, the database first and the files after it: the host's automatic backups, or the first two lines below, and a copy of the bucket in another place. Guard them: the database is not encrypted in its backup.

The lines need PostgreSQL's own programs, of the database's version or a later one, on a machine that reaches the database. `<owner address>` is step 5's `DATABASE_OWNER_URL`, and the file in the first line holds what `DATABASE_CA_CERT` does.

```sh
export PGSSLROOTCERT=<the certificate authority's file>
pg_dump --format custom "<owner address>" > almodeer.dump
```

**Restore** into an empty database and an empty bucket, so that what you have stays as it is until the restored copy is seen to work. A backup the host made itself comes back as a new database with its users in it, so begin at the third step.

1. Make both, as in steps 2 and 3, and the two users, with the two `create role` lines above. The backup's rights name them, so nothing is restored without them.
2. Put the database back: `pg_restore --exit-on-error --single-transaction --dbname "<the new owner address>" < almodeer.dump`.
3. Copy the files into the new bucket, each under the name it had.
4. Run `prepare` on the new database, as in step 5. A backup of an older version is brought up to date here.
5. Stop the old servers and the old worker. Start new ones on the new database and bucket, with everything else as it was, above all `FILE_ENCRYPTION_KEY`.

### On AWS

For one small copy, way A on an EC2 machine has fewer parts. In way B, ECS runs the containers on Fargate, AWS's own machines. A *task definition* names the image, command and settings; a *task* is one of them running; a *service* keeps tasks running.

| Step | On AWS |
|---|---|
| 1 | Elastic Container Registry: a repository named `almodeer`. Its *View push commands* shows how to sign in, and its address, such as `123456789012.dkr.ecr.eu-west-1.amazonaws.com/almodeer` |
| 2 | RDS for PostgreSQL, not public. Set the *initial database name* to `almodeer`, or there is none. Choose the password yourself: one that RDS manages [changes every seven days](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-secrets-manager.html). `<database host>` is its *endpoint*. `DATABASE_CA_CERT` is your region's bundle, such as https://truststore.pki.rds.amazonaws.com/eu-west-1/eu-west-1-bundle.pem. The one for all regions is too long |
| 3 | S3. No key: give the *task role*, which is what the container may do, `s3:GetObject`, `s3:PutObject` and `s3:DeleteObject` on `arn:aws:s3:::<bucket>/*`, and `s3:ListBucket` on `arn:aws:s3:::<bucket>` |
| 4 | Secrets Manager for the secrets, named under *secrets* in the task definition, and the rest under *environment*. The *task execution role*, which starts the container, must be allowed to read them |
| 5 | A task run once, in the database's network, whose command is `prepare` |
| 6, 7 | Two services, `serve` and `worker`, with 1 processor and 2 GB for each task to begin with (an estimate). They need a way out, to the registry, the sign-in provider and Anthropic: a public subnet with a public IP, or a private one with a NAT gateway |
| 8 | An Application Load Balancer with a certificate from Certificate Manager, and a target group of the type *IP* on port 8787 that asks `/readyz`. Where you bought your address, add a `CNAME` record with the load balancer's name |
| Who reaches whom | By security groups: everyone the load balancer on 443, the load balancer the servers on 8787, the containers the database on 5432 |

App Runner, which older guides name, [takes no new customers](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html) since 30 April 2026.

## C. Render

`render.yaml` makes the demo, not a real copy. For a real copy, make a web service from the repository's `Dockerfile`, with no command of its own and a disk mounted at `/var/data`, and a PostgreSQL 16 database, and set: `DATABASE_OWNER_URL` (the database's internal address), `ALMODEER_APP_DB_PASSWORD`, `ALMODEER_AUTH_DB_PASSWORD`, `BETTER_AUTH_SECRET`, `FILE_ENCRYPTION_KEY`, `FILE_SIGNING_SECRET`, `ALMODEER_SIGN_UP_EMAILS`, `TRUSTED_PROXIES=private`, and a sign-in provider. Way B's step 4 shows how each is made. Set `BETTER_AUTH_URL` for an address of your own, and none of the demo's settings. The health check is `/readyz`. Render has no region in the Middle East.

## The first day

1. Open the address and sign in with the account you named in `ALMODEER_SIGN_UP_EMAILS`.
2. *Organisation*, then *Settings*: give your space your organisation's name.
3. *Organisation*, then *Projects*, *New project*, with its contract.
4. In the project, *Team and roles*, *Add someone*: say that they will sign in, then copy the link and send it yourself. It works for 14 days, for that email address alone.

## Keeping it safe

- **When somebody leaves,** remove them in Almodeer: *Organisation*, then *Members*. Blocking them at your sign-in provider keeps them from signing in again, but a browser they are signed in with already goes on for up to 14 days.
- **Somebody lost a phone or a laptop:** in their own *Settings* they can sign out on all their other devices at once.
- **Links that open without an account** work for whoever has them, and their addresses begin with `/r/` or `/p/`. Almodeer writes no such address in its own log. A load balancer or another front may write every address in its log: keep that log from others, and only for as long as you need it. A link can be withdrawn at any time where it was made.
- **Many requests from one place.** Almodeer limits sign-ins by address and heavy work by person, and no other requests by address. On a public address, set such a limit at your load balancer or at the host's own protection, if it has one.
- **The key of the files,** `FILE_ENCRYPTION_KEY`. Change it when somebody saw it who shouldn't have, or when whoever kept it leaves. People can go on working meanwhile.
  1. Back up. Make the new key with `openssl rand -base64 32`, and keep a copy of it in a second place.
  2. Set `FILE_ENCRYPTION_KEY` to the new key and `FILE_ENCRYPTION_OTHER_KEY` to the one you had, and start the server again. It opens files with both and seals new ones with the new key. A copy that had `FILE_ENCRYPTION_SECRET` in place of a key leaves that as it is, and sets only the new key.
  3. Run the image once with the command `seal-again`: on one machine, `docker compose run --rm app seal-again`. It can be stopped and run again, and goes on where it was. A file that neither key opens is left as it is and named at the end.
  4. When it says that every file opens with the new key alone, take `FILE_ENCRYPTION_OTHER_KEY` out (and `FILE_ENCRYPTION_SECRET`, if you had that), and start the server again.
  - With several servers, a file that one has sealed with the new key can't be opened by one that hasn't heard of it. So start them all once with the old key as it was and the new one as `FILE_ENCRYPTION_OTHER_KEY`. Then change the two round and go on with step 2.
  - Backups from before, and older versions that a bucket keeps, still open with the old key. Whoever has both can read them, so make a new backup, then delete those. If you keep one, keep its key with it.
- **The other secrets.** A new `BETTER_AUTH_SECRET` signs everybody out. A new `FILE_SIGNING_SECRET` ends the download links that are open, which last five minutes. Nothing else changes with either.
- **On a shared computer,** open Almodeer in a private window. Signing out clears what the app keeps, but a browser can leave traces of it in its own files for a while.
- **Have somebody from outside try to break in** before people outside your organisation are let in, on the real host. What we test ourselves, we test on our own machine.

## Moving

- **Files from a disk to object storage.** Add the bucket's settings from B, with `FILE_STORAGE=disk` for now. Run the image once with the command `copy-files disk s3` and the disk still mounted, while people work: on one machine, `docker compose run --rm app copy-files disk s3`. Then set `FILE_STORAGE=s3`, start the server again, and run the copy once more for what came in between. `copy-files s3 disk` goes the other way.
- **A copy to try something on.** Start it from a backup with a database, a bucket or folder, and an address of its own, and copy the files into its bucket or folder first. Never point it at the files of the real one: what is deleted in the copy is deleted from the files it was given, and the real one then can't open them.
- **Files that nothing needs any more** go by themselves. Those that this copy's database doesn't know of stay, since they may be another copy's. `unused-files` says how many there are and how large: on one machine, `docker compose run --rm app unused-files`. `unused-files remove` takes them out, and that can't be undone.
- **To another host.** Back up here, restore there, with the same `FILE_ENCRYPTION_KEY`. Then point the address at the new host.

## The phone app, before anybody outside the team has it

There is a test version for Android, made by the *Phone* workflow (`.github/workflows/phone.yml`), for trying only. Three things come first:

- **A key of our own to sign it with.** The test version is signed with the public debug key that every such project has. Android then can't tell the next version of ours from one that somebody else made. The key goes into a safe place with a second copy: a new version signed with another one doesn't go over the old one.
- **An address of our own for the way back from signing in.** After signing in, the browser hands the session to the app at `almodeer://`. That name belongs to nobody: another app on the same Android phone could claim it too and be offered the session instead. An iPhone's own sign-in window gives the answer only to the app that opened it, whoever else claims the name. With a domain of ours the way back becomes an `https` address that belongs to the app and that no other app can claim:
  - on Android an App Link, proven by the file `/.well-known/assetlinks.json` on the domain, which names the app and the key it is signed with. So the key above comes first;
  - on an iPhone a universal link, proven by `/.well-known/apple-app-site-association`, which names our team at Apple and the app. So the developer account comes first. It isn't needed for a safe sign-in there, but the same file lets the links in our messages open the app.
  - Both are written into the app when it is built. A copy of Almodeer on another organisation's domain needs its own domain written in, or its people sign in by the way back that we have now.
- **Notices, crash reports and the stores' forms**, none of which is there.

A phone takes only `https`, so the copy it opens needs a certificate that phones trust.

## What was tried, and what was not

From 24 December 2026 to 1 January 2027:

- **Tried, and kept as tests** (`pnpm walk`, which continuous integration runs on every change, on x86 and ARM processors): the real image in production mode, from an empty database, as in B, as in A, backed up, destroyed and restored, and as one container whose files then move to object storage. Since 1 January 2027 it also uploads a PDF and looks at the picture of each page the image draws of it, which the image could not do before that day.
- **Tried once:** the uploaded files on two S3-compatible servers, Versity's gateway and SeaweedFS.
- **Tried once by hand, on 25 December 2026:** way B from an empty database, with stand-ins for the sign-in provider, the bucket and the load balancer. A first person signed in, named the organisation, made a project from a contract, planned it, invited a second person, downloaded a report and archived a project. Both servers and the worker were restarted, and the copy was then backed up and restored as above. Every row and the contract's file came back the same.
- **Not tried:** any real host, AWS and Render included, so nobody has followed these steps on one; a build on a machine as small as in A; Amazon S3, and a role as its key; any real sign-in provider; a certificate for a real address; how many people one server carries.
- **Not there yet:** a phone app that others may have (see above).
- **Not read:** most pages of AWS, Google, Render, Docker and Caddy could not be opened. What is said of them comes from search results, documentation on GitHub and memory, so a button may have another name by now.
