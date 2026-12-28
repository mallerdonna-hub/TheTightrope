-- What kind of exercise it was, and how much in its own units. 'metres' stays as the kilometres it earned. No activity means a run.
ALTER TABLE entries ADD COLUMN activity TEXT;
ALTER TABLE entries ADD COLUMN amount REAL;
