-- Dawa Setu schema. Applied by scripts/neon-seed.mjs (idempotent). Government tables are reloaded from data/build on every seed.
CREATE TABLE IF NOT EXISTS banned_fdc (
  id serial PRIMARY KEY, ingredients text[] NOT NULL, text text, form text, condition text,
  status text NOT NULL, rule text, notice text, date text, source text);
CREATE TABLE IF NOT EXISTS alerts (
  id serial PRIMARY KEY, type text NOT NULL, batch text NOT NULL, product text, brand text, maker text,
  mfg text, exp text, result text, lab text, month text, note text);
-- Same normalisation as shared/matcher.js bkey(): upper case, symbols dropped, O->0, I->1, B->8 (common misreads).
CREATE OR REPLACE FUNCTION bkey(text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN translate(regexp_replace(upper($1), '[^A-Z0-9]', '', 'g'), 'OIB', '018');
DROP INDEX IF EXISTS alerts_batch_idx;
CREATE INDEX IF NOT EXISTS alerts_bkey_idx ON alerts (bkey(batch));
CREATE TABLE IF NOT EXISTS h2_brands (serial int PRIMARY KEY, brand text NOT NULL, product text);
CREATE TABLE IF NOT EXISTS nlem (id serial PRIMARY KEY, code text, name text NOT NULL, ingredients text[], levels text[], forms text[]);
CREATE TABLE IF NOT EXISTS jan_aushadhi (code int PRIMARY KEY, name text NOT NULL, grp text, unit text, mrp numeric);

-- One row per check someone ran: only the tool, the verdict and the official ingredient names. No user data.
CREATE TABLE IF NOT EXISTS checks (
  id bigserial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('combo', 'batch', 'photo', 'msg', 'chat')),
  level text NOT NULL CHECK (level ~ '^[a-z_]{2,20}$'),
  names text[] NOT NULL DEFAULT '{}' CHECK (cardinality(names) <= 8),
  day date NOT NULL DEFAULT current_date);
CREATE INDEX IF NOT EXISTS checks_day_idx ON checks (day);
