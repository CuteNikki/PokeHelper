-- Welcome and leave messages are made of blocks, like the message builder's. Null is the default message
ALTER TABLE "WelcomeMessage" ADD COLUMN "content" JSONB;

-- Messages that were changed keep how they look: the text with the picture beside it, and the image under it.
-- A text that's null is still the default one, in the server's language
UPDATE "WelcomeMessage"
SET "content" = jsonb_build_object(
  'color', "color",
  'blocks', jsonb_build_array(
    jsonb_build_object(
      'id', 'text',
      'type', 'text',
      'text', "text",
      'accessory', CASE WHEN "thumbnail" IS NULL THEN NULL ELSE jsonb_build_object(
        'type', 'picture',
        'picture', jsonb_build_object('id', 'thumbnail', 'source', jsonb_build_object('url', "thumbnail"), 'description', NULL, 'spoiler', false)
      ) END
    )
  ) || CASE WHEN "image" IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(
    jsonb_build_object(
      'id', 'pictures',
      'type', 'pictures',
      'pictures', jsonb_build_array(
        jsonb_build_object('id', 'image', 'source', jsonb_build_object('url', "image"), 'description', NULL, 'spoiler', false)
      )
    )
  ) END
)
WHERE "text" IS NOT NULL OR "image" IS NOT NULL OR "color" IS NOT NULL OR "thumbnail" IS DISTINCT FROM '{user.avatar}';

ALTER TABLE "WelcomeMessage" DROP COLUMN "text", DROP COLUMN "image", DROP COLUMN "thumbnail", DROP COLUMN "color";
