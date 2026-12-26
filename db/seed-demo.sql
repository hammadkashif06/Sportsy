-- Demo venues for the pitch (Karachi, cricket). Fictional names, illustrated photos.
-- Safe to re-run (skips if the demo business exists). Remove everything with:
--   DELETE FROM businesses WHERE subdomain = 'demo';
DO $$
DECLARE
  biz uuid; cat uuid; v uuid; vid uuid; a uuid; i int; k int; d int;
  scene text; svg text;
  r record;
BEGIN
  IF EXISTS (SELECT 1 FROM businesses WHERE subdomain = 'demo') THEN RETURN; END IF;
  SELECT id INTO cat FROM categories WHERE slug = 'cricket';
  INSERT INTO businesses (name, subdomain, status) VALUES ('Sportsy Demo Venues', 'demo', 'active') RETURNING id INTO biz;

  FOR r IN SELECT * FROM (VALUES
    ('Falcon Indoor Arena', 'falcon-indoor-arena', 'indoor', 'dha', 'Floodlit indoor cricket hall with premium turf, bowling machine and a spectator lounge. Perfect for night matches and corporate leagues.', 'Phase 6, Khayaban-e-Shamsheer, DHA, Karachi', '0300 1112233', 60, 4500, 2, '10:00', '23:59', '#1D4A35', '#2f6b4a'),
    ('Red Zone Box Cricket', 'red-zone-box-cricket', 'indoor', 'gulshan-e-iqbal', 'Fast-paced box cricket with high nets, LED lights and a cafe next door. Great for friends and office teams.', 'Block 13-D, Gulshan-e-Iqbal, Karachi', '0301 2223344', 60, 3000, 2, '16:00', '23:59', '#7a2e2e', '#3b5f4a'),
    ('Seaview Cricket Ground', 'seaview-cricket-ground', 'ground', 'clifton', 'Open-air turf ground near the sea with floodlights, a pavilion and parking for 40 cars. Full-size and half-size pitches.', 'Beach Avenue, Clifton, Karachi', '0302 3334455', 120, 12000, 1, '07:00', '23:00', '#1f4e6b', '#4a7a3b'),
    ('Johar Sports Complex', 'johar-sports-complex', 'ground', 'gulistan-e-johar', 'Two well-kept grounds with night lights, changing rooms and a practice nets area. Popular for weekend tournaments.', 'Block 15, Gulistan-e-Johar, Karachi', '0303 4445566', 120, 8000, 2, '06:00', '23:00', '#5a4a1d', '#5d8a3b'),
    ('Night Owl Cricket Hall', 'night-owl-cricket-hall', 'indoor', 'north-nazimabad', 'Open until late: an indoor hall built for night cricket, with air cooling and a quiet seating area.', 'Block H, North Nazimabad, Karachi', '0304 5556677', 60, 3500, 1, '00:00', '23:59', '#2d2a55', '#3b5f7a')
  ) AS t(name, slug, type, area, descr, addr, phone, slot, price, units, opens, closes, c1, c2)
  LOOP
    SELECT id INTO a FROM areas WHERE slug = r.area;
    INSERT INTO venues (business_id, area_id, category_id, name, slug, type, description, address, phone, payment_instructions, slot_minutes)
    VALUES (biz, a, cat, r.name, r.slug, r.type::venue_type, r.descr, r.addr, r.phone,
            E'Easypaisa / JazzCash: ' || r.phone || E'\nAccount title: ' || r.name || E'\nSend the payment screenshot on WhatsApp.', r.slot)
    RETURNING id INTO vid;
    FOR i IN 1..r.units LOOP
      INSERT INTO venue_units (business_id, venue_id, name, sort_order)
      VALUES (biz, vid, (CASE WHEN r.type = 'indoor' THEN 'Hall ' ELSE 'Pitch ' END) || i, i - 1);
    END LOOP;
    FOR d IN 0..6 LOOP
      INSERT INTO opening_hours (venue_id, weekday, opens_at, closes_at) VALUES (vid, d, (r.opens || ':00')::time, (r.closes || ':00')::time);
    END LOOP;
    INSERT INTO price_rules (venue_id, weekday, from_time, to_time, price) VALUES (vid, NULL, '00:00:00', '23:59:59', r.price);

    FOR k IN 0..2 LOOP
      IF k = 0 THEN
        scene := format('<rect y="190" width="400" height="110" fill="%s"/><polygon points="130,300 270,300 235,190 165,190" fill="#d9c9a0" fill-opacity=".85"/><rect x="190" y="196" width="20" height="4" fill="#fff" fill-opacity=".8"/><rect x="0" y="0" width="400" height="48" fill="#000" fill-opacity=".35"/>', r.c2)
              || (SELECT string_agg(format('<circle cx="%s" cy="24" r="8" fill="#f6e3a8"/>', x), '') FROM unnest(ARRAY[60,140,220,300,360]) x);
      ELSIF k = 1 THEN
        scene := format('<rect y="150" width="400" height="150" fill="%s"/><ellipse cx="200" cy="230" rx="180" ry="50" fill="#fff" fill-opacity=".12"/><rect x="180" y="190" width="40" height="90" fill="#d9c9a0"/><rect x="176" y="186" width="48" height="3" fill="#fff"/><rect x="176" y="282" width="48" height="3" fill="#fff"/>', r.c2);
      ELSE
        scene := format('<rect y="200" width="400" height="100" fill="%s"/>', r.c2)
              || (SELECT string_agg(format('<line x1="%s" y1="40" x2="%s" y2="220" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>', x, x), '') FROM generate_series(20, 380, 20) x)
              || '<rect x="150" y="215" width="100" height="70" fill="#d9c9a0" fill-opacity=".9"/>';
      END IF;
      svg := format('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="#0d1a14"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/>%s</svg>', r.c1, scene);
      INSERT INTO venue_photos (business_id, venue_id, content_type, data_base64, sort_order)
      VALUES (biz, vid, 'image/svg+xml', encode(convert_to(svg, 'UTF8'), 'base64'), k);
    END LOOP;
  END LOOP;
END $$;
