-- Solo datos: no cambia la estructura. Deja lo ya cargado igual que lo que
-- guarda la app desde ahora (email en minúsculas, nombres sin espacios de más).

-- Si dos clientes tienen el mismo email con distintas mayúsculas, se deja uno
-- solo normalizado (el que ya estaba en minúsculas o, si no, el más viejo): el
-- otro no se toca, porque "mail" es único y unificarlos es una decisión manual.
UPDATE "personas" p
SET "mail" = lower(btrim(p."mail"))
WHERE p."mail" <> lower(btrim(p."mail"))
  AND NOT EXISTS (
    SELECT 1 FROM "personas" o
    WHERE o."idPersona" <> p."idPersona"
      AND lower(btrim(o."mail")) = lower(btrim(p."mail"))
      AND (o."mail" = lower(btrim(o."mail")) OR o."idPersona" < p."idPersona")
  );

UPDATE "personas"
SET "nombre" = btrim("nombre"), "apellido" = btrim("apellido")
WHERE "nombre" <> btrim("nombre") OR "apellido" <> btrim("apellido");
