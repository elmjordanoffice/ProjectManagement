-- Whether a key pressed by itself does something anywhere in the app (docs/architecture.md section 7.6): "?" lists the shortcuts, and
-- "[" and "]" move a bar of the Schedule. Speech and a key pressed by accident set such keys off, so a person can turn them off
-- (WCAG 2.1.4). It is on until they do, and is kept with their account as their language and appearance are.
alter table app_user add column one_key_shortcuts boolean not null default true;
grant update (one_key_shortcuts) on app_user to almodeer_app;
