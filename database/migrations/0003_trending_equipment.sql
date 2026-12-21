-- Apply once to the existing GPSTORE D1 database after deploying the update.
-- No demo products are inserted. Existing products, prices, stocks and enquiries are preserved.
INSERT OR IGNORE INTO records (section,id,data) VALUES
('categories','trending','{"id":"trending","name":"Trending Products","image":"assets/category-1.webp","description":"","active":true,"sort":0}');

-- Restore the two original category photos (including any earlier photo swap).
UPDATE records SET data=json_set(data,'$.image','assets/category-1.webp','$.sort',0,'$.active',json('true'))
WHERE section='categories' AND id='trending';
UPDATE records SET data=json_set(data,'$.image','assets/category-0.webp','$.sort',1)
WHERE section='categories' AND id='gadgets';
UPDATE records SET data=json_set(data,'$.sort',2)
WHERE section='categories' AND id='educational';
UPDATE records SET data=json_set(data,'$.sort',3)
WHERE section='categories' AND id='gifts';

-- Add the separate Equipment category without affecting products or media.
INSERT OR IGNORE INTO records (section,id,data) VALUES
('categories','equipment','{"id":"equipment","name":"Equipment","image":"assets/category-equipment.webp","description":"","active":true,"sort":4}');

-- Preserve products that had previously been assigned to the old Trending category.
UPDATE records SET data=json_set(data,'$.trending',json('true'))
WHERE section='products' AND json_extract(data,'$.category')='trending'
AND json_type(data,'$.trending') IS NULL;

UPDATE revision SET version=version+1 WHERE id=1;
