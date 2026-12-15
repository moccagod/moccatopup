INSERT INTO products(slug,name,category,active,game_id_pattern,zone_id_pattern,zone_required)
VALUES('magic-chess-go-go','Magic Chess: Go Go','Game',true,'^[0-9]{5,20}$','^[0-9]{3,10}$',true)
ON CONFLICT(slug) DO UPDATE SET game_id_pattern=EXCLUDED.game_id_pattern, zone_id_pattern=EXCLUDED.zone_id_pattern, zone_required=true;
