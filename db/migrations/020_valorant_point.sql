INSERT INTO products(slug,name,category,active,game_id_pattern,zone_id_pattern,zone_required)
VALUES('valorant-point','Valorant Point','Game',true,'^[A-Za-z0-9 _.-]{3,32}$','^#[A-Za-z0-9]{3,10}$',true)
ON CONFLICT(slug) DO UPDATE SET game_id_pattern=EXCLUDED.game_id_pattern, zone_id_pattern=EXCLUDED.zone_id_pattern, zone_required=true;
