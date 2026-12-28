-- One row for each phone that asked for the Sunday round-up.
CREATE TABLE push_subs (endpoint TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, last TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL);
CREATE INDEX push_subs_member ON push_subs (member);
