-- Para mostrar en el panel si el mail del cupón de cumpleaños salió o falló.
ALTER TABLE "cupones" ADD COLUMN "mail_enviado_en" TIMESTAMP(3),
ADD COLUMN "mail_fallo_en" TIMESTAMP(3),
ADD COLUMN "recordatorio_fallo_en" TIMESTAMP(3);

-- Los que ya existen se mandaron al crearse (confirmado en Resend). Sin esto
-- quedarían como pendientes y el proceso diario los volvería a mandar.
UPDATE "cupones" SET "mail_enviado_en" = "created_at" WHERE "origen" = 'CUMPLEANOS';
