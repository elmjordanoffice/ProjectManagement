/** Connection settings for local work and CI. Production supplies its own through the environment. */
export const env = {
  superuserUrl: process.env.PG_SUPERUSER_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres',
  database: process.env.PG_DATABASE ?? 'almodeer',
  host: process.env.PG_HOST ?? 'localhost:5432',
};

export function roleUrl(role: 'owner' | 'app' | 'auth', database = env.database): string {
  const name = `almodeer_${role}`;
  return `postgres://${name}:${name}@${env.host}/${database}`;
}

/** The superuser's address of one database. */
export function superuserUrl(database = env.database): string {
  const url = new URL(env.superuserUrl);
  url.pathname = `/${database}`;
  return url.toString();
}
