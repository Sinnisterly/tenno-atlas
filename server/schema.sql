CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, token TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (guild TEXT PRIMARY KEY, config TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS deliveries (guild TEXT, event TEXT, state TEXT, sent INTEGER, PRIMARY KEY(guild,event));

CREATE TABLE IF NOT EXISTS profiles (guild TEXT, member TEXT, player TEXT NOT NULL, PRIMARY KEY(guild,member));
CREATE INDEX IF NOT EXISTS delivery_age ON deliveries(sent);
