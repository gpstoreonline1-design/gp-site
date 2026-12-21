-- Hide only the obsolete, unmodified demonstration banners.
-- The new fixed brand banner is a public asset and never depends on D1.
UPDATE records
SET data=json_set(data,'$.active',json('false'))
WHERE section='banners'
  AND ((id='opening' AND json_extract(data,'$.image')='assets/banner-opening.webp' AND json_extract(data,'$.alt')='Online ordering coming soon' AND coalesce(json_extract(data,'$.link'),'')='')
    OR (id='progress' AND json_extract(data,'$.image')='assets/banner-progress.webp' AND json_extract(data,'$.alt')='Work in progress' AND coalesce(json_extract(data,'$.link'),'')=''));
UPDATE revision SET version=version+1 WHERE id=1;
