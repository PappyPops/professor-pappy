-- Read-aloud per child: NULL = automatic by age, 1 = on, 0 = off.
ALTER TABLE child ADD COLUMN read_aloud INTEGER;
