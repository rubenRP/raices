-- Uploads used the file name as the title, which for screenshots and camera files is noise
-- ("Screenshot 2026-12-14 at 17.19.13", "IMG_1234"). Clear those so the app shows a title built
-- from the kind and links instead (shared/utils/media.ts, mediaTitle). Only names made of a known
-- camera/screenshot prefix followed by numbers, dates and times match.
UPDATE "media" SET "title" = ''
WHERE "title" ~* '^(screenshot|screen shot|captura de pantalla|captura|img|dsc|dscn|dscf|pxl|photo|scan|scanned|whatsapp image|image|imagen)[ _-]*[0-9][0-9 ._:()-]*((at|a las|a la\(s\)) [0-9][0-9 ._:()-]*)?$';
