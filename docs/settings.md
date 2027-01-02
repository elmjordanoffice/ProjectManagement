# Settings

Everything a copy of Almodeer is told from outside, as environment variables. `docs/deploy.md` says which of them your way of hosting needs; `deploy/make-settings.sh` writes most of them for a single machine.

- **An empty value counts as unset.** A server that is missing something it needs, or is given something that can't be right, says so by the setting's name and does not start.
- **Secrets** are made once and kept. Make each with the command beside it, on your own computer, and put it in your host's place for secrets. Never in the repository, never in an email.
- A test (`apps/server/src/settings.test.ts`) fails when the code reads a setting that is not on this page, or this page names one the code no longer reads.

## The address

| Setting | What it is | Needed | Without it |
|---|---|---|---|
| `BETTER_AUTH_URL` | The address people open, such as `https://pm.example.com`, with nothing after the name. It must start with `https://`. | Yes | The server does not start. On Render alone, the address Render gives is used. |
| `APP_ORIGIN` | The address of the web app, when it is not the server's own. | No | The same as `BETTER_AUTH_URL`. |
| `PORT` | The port the server listens on. | No | 8787. Most hosts set it themselves. |
| `TRUSTED_PROXIES` | What stands in front of the server and says where each request comes from: addresses, ranges such as `10.0.0.0/16`, or the word `private` for every private network, separated by commas. | Behind a load balancer or proxy | Everyone behind it counts as one person for the limit on sign-in attempts. Never name what you don't run: it could then claim any address. |

## The database

| Setting | What it is | Needed | Without it |
|---|---|---|---|
| `DATABASE_OWNER_URL` | The connection string of the database user that owns the database: `postgres://user:password@host:5432/name`. Only the step that prepares the database uses it. Add `?sslmode=verify-full` for an encrypted connection, which a managed database should have. | To prepare the database | `serve` and `worker` don't need it. `start` and `prepare` say it is missing. |
| `ALMODEER_APP_DB_PASSWORD` | The password the start step gives the database user `almodeer_app`, which the server works as. `openssl rand -hex 32` | With `DATABASE_OWNER_URL` | Give both addresses below instead. |
| `ALMODEER_AUTH_DB_PASSWORD` | The same for `almodeer_auth`, which signs people in. `openssl rand -hex 32` | With `DATABASE_OWNER_URL` | Give both addresses below instead. |
| `DATABASE_URL` | The address `almodeer_app` signs in with, where someone else made the two users, or for `serve` and `worker` without the owner's address. | Instead of the two passwords | Worked out from the owner's address and the password. |
| `AUTH_DATABASE_URL` | The address `almodeer_auth` signs in with. | With `DATABASE_URL` | As above. |
| `DATABASE_CA_CERT` | The certificate authority of the database, as text (new lines may be written `\n`), when it is not one every computer knows. A managed database offers it for download; on AWS take your region's, since the one for all regions is too long for a setting. | When the connection is encrypted and the server says it does not know the certificate | Only authorities every computer knows are believed. |
| `DATABASE_CA_FILE` | The same, as a file the server can read. | Instead of `DATABASE_CA_CERT` | As above. |

## Sign-in

At least one provider is needed, or the server does not start. `docs/deploy.md` says how to get each.

| Setting | What it is | Needed | Without it |
|---|---|---|---|
| `BETTER_AUTH_SECRET` | Signs the sessions. `openssl rand -hex 32` | Yes | The server does not start. Changing it signs everyone out. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Sign-in with Google. | One provider is | No Google button. |
| `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` | Sign-in with Microsoft. | One provider is | No Microsoft button. |
| `MICROSOFT_TENANT_ID` | Whose Microsoft accounts: your organisation's tenant id, or `common` for any. | No | `common` |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | Sign-in with any other provider that speaks OpenID Connect. The issuer is the address its discovery document names. | One provider is | No button for it. |
| `OIDC_NAME` | What its button says: "Continue with …". | No | The issuer's host name. |
| `ALMODEER_SIGN_UP` | Who may open a new account: `invited`, people with an open invitation and those the next setting names; or `anyone` whom a provider lets in. Either way only on an address that the provider has confirmed. | No | `invited` |
| `ALMODEER_SIGN_UP_EMAILS` | Email addresses, and whole domains such as `@example.com`, that may open an account without an invitation, separated by commas. | Yours, on a new copy | With nobody named and nobody there yet, the server says that nobody could open the first account, and does not start. |

## Uploaded files

Files are encrypted before they are stored, wherever that is.

| Setting | What it is | Needed | Without it |
|---|---|---|---|
| `FILE_ENCRYPTION_KEY` | The key the files are encrypted with. `openssl rand -base64 32` | Yes, or the next one | The server does not start. **Lose it and every uploaded file is lost.** Keep a copy apart from the backups. |
| `FILE_ENCRYPTION_SECRET` | At least 32 random characters the key is worked out from, for a host that makes secrets itself. | Instead of the key | |
| `FILE_ENCRYPTION_OTHER_KEY` | The key the files had before, or are about to get, while it is being changed. It opens files and seals none. `docs/deploy.md`, *Keeping it safe*, has the steps. | While changing the key | Files that the other key sealed don't open |
| `FILE_SIGNING_SECRET` | Signs the download links, which work for five minutes. `openssl rand -hex 32` | Yes | The server does not start. |
| `FILE_STORAGE` | `disk`, a folder on a disk that lasts, or `s3`, storage that speaks the S3 interface. | With a bucket | `disk`. With `S3_BUCKET` set, the server does not start until this says which. |
| `FILE_STORAGE_DIR` | The folder, for this copy alone. In the image it is `/var/data/files`: mount a disk that lasts at `/var/data`. | No | The image's own |
| `S3_BUCKET` | The bucket's name. Two copies never share a bucket, unless each has its own `S3_PREFIX`. | With `s3` | The server does not start. |
| `S3_REGION` | The bucket's region. A store without regions says what to put here, often `auto` or `us-east-1`. | With `s3` | `AWS_REGION`, which AWS sets in a container. |
| `S3_ENDPOINT` | The store's address, when it is not AWS, such as `https://storage.example.com`. | Not on AWS | AWS |
| `S3_PATH_STYLE` | `1` to name the bucket in the path, `0` to name it in the host. | No | In the path for every store but AWS. |
| `S3_PREFIX` | Goes before every name in a bucket that holds other things too, such as `almodeer/`. | No | None |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | The key to the bucket. The third belongs to temporary keys alone. | With `s3`, but not on AWS with a role | The role of the container or the machine it runs on, which is better: there is no key to keep. |
| `AWS_REGION`, `AWS_CONTAINER_CREDENTIALS_RELATIVE_URI`, `AWS_CONTAINER_CREDENTIALS_FULL_URI`, `AWS_CONTAINER_AUTHORIZATION_TOKEN`, `AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE` | How AWS hands a container its region and its role. | Never set by hand | |

## Deputy

Everything but Deputy works without these. A project's reading, drafts, suggestions and answers need them.

| Setting | What it is | Needed | Without it |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | A key from Anthropic, the AI provider, [made for one workspace](https://platform.claude.com/docs/en/get-api-key). It is shown once. | For Deputy | Deputy is off, and the pages say so. |
| `AI_MODEL` | The model's id, from [Anthropic's current list](https://platform.claude.com/docs/en/models/overview). | For Deputy | Deputy is off. The code names no model. |
| `AI_PROVIDER` | `anthropic`, or `off` to keep Deputy off though there is a key. | No | `anthropic` |
| `AI_EFFORT` | How much work the model puts into reading: `low`, `medium`, `high`, `xhigh` or `max`. | No | `high` |
| `ALMODEER_DEPUTY_WAIT_MINUTES` | How long a message in a project's conversation waits before Deputy reads it, 0 to 60. | No | 5 |
| `ALMODEER_DEPUTY_DAY_LIMIT` | The most Deputy may use for one organisation in a day, in millions of tokens that the model reads. One that it writes counts as five, as it costs. So a day costs this number times what your model asks for a million input tokens, at most. Worked out from the longest answers it may give, thirty is enough to read and plan about ten long contracts, or for five hundred questions. Once it is used, Deputy says so and goes on the next day; everything else works. | No | 30 |

## Running it

| Setting | What it is | Needed | Without it |
|---|---|---|---|
| `ALMODEER_WORKER` | `1` runs the background worker in the server, `0` leaves it out because a separate one runs. The `worker` command sets `only` itself. | With a separate worker | `1` |
| `CHROMIUM_PATH` | Another browser to print PDFs with. | No | The one in the image |
| `WEB_DIST` | The folder of the built web app. | No | The image's own |
| `ALMODEER_SERVICE_USER` | The user the container goes on as when it starts as root. | No | The image's own, `almodeer` (10001) |
| `NODE_ENV` | Leave it unset. Unset is production; `development` and `test` are for developers and the demo. | No | Production |

## Never on a real copy

They belong to the demo (`render.yaml`), to development and to the tests. In production the server refuses to start with any of them.

| Setting | What it does |
|---|---|
| `ALMODEER_DEV_SIGNIN` | Lets anyone sign in as anyone, with no password. |
| `ALMODEER_DEMO_SEED` | Fills an empty database with the fictional company, and adds the samples it does not hold yet. |
| `ALMODEER_TODAY` | Stands still on one day. |
| `ALMODEER_DEV_CLOCK` | Lets a signed-in person move that day. |
| `AI_FIXTURES`, and `AI_PROVIDER` set to `fixture` or `replay` | Puts written answers in Deputy's place. |
| `AI_RECORD`, `AI_RECORDINGS_DIR` | Writes what Deputy reads and answers to plain files, and reads them again. The folder alone does nothing. |

Two more are read elsewhere: Render sets `RENDER_EXTERNAL_URL` for its services, and `EXPO_PUBLIC_API_URL` names the server for the development web server when the web app is built (never for the image, whose app and server share one address).
