INSERT INTO products(slug,name,category,active,game_id_pattern,zone_id_pattern,zone_required)
VALUES('free-fire','Free Fire','Game',true,'^[0-9]{5,20}$','^[0-9]{3,10}$',false)
ON CONFLICT(slug) DO UPDATE SET game_id_pattern=EXCLUDED.game_id_pattern, zone_required=false;
