-- Whether a person's phone vibrates at the few moments the app has for it (docs/architecture.md section 7.6). It is on until
-- they turn it off, and is kept with their account as their language and appearance are.
alter table app_user add column vibration boolean not null default true;
grant update (vibration) on app_user to almodeer_app;
