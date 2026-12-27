-- A new account has no language until the app has given it the one of the browser it is first opened in. English stood there from
-- the first moment, so nothing told a language somebody reads from one nobody had chosen, and each sign-in wrote over it with
-- that computer's own. An account that has one keeps it.
alter table app_user alter column locale drop default, alter column locale drop not null;
