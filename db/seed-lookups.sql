-- Lookup data for the pitch (applied 2026-12-24). Safe to re-run.
INSERT INTO categories(name,slug) VALUES ('Cricket','cricket') ON CONFLICT (slug) DO NOTHING;
INSERT INTO areas(city,name,slug) VALUES ('Karachi','DHA','dha'),('Karachi','Clifton','clifton'),('Karachi','Gulshan-e-Iqbal','gulshan-e-iqbal'),('Karachi','Gulistan-e-Johar','gulistan-e-johar'),('Karachi','North Nazimabad','north-nazimabad'),('Karachi','PECHS','pechs'),('Karachi','Bahadurabad','bahadurabad'),('Karachi','Malir','malir'),('Karachi','Korangi','korangi'),('Karachi','Saddar','saddar') ON CONFLICT (slug) DO NOTHING;
