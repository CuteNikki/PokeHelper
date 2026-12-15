-- Messages are made of parts now: blocks on their own and boxes of blocks, each box with its own color and spoiler.
-- What was stored before as { color, blocks } had all its blocks in one box, which it becomes, or nothing when it had no blocks
CREATE FUNCTION pg_temp.with_boxes(content jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN content IS NULL OR jsonb_typeof(content -> 'blocks') IS DISTINCT FROM 'array' THEN content
    WHEN jsonb_array_length(content -> 'blocks') = 0 THEN jsonb_build_object('parts', '[]'::jsonb)
    ELSE jsonb_build_object('parts', jsonb_build_array(jsonb_build_object(
      'id', 'box',
      'type', 'box',
      'color', CASE WHEN jsonb_typeof(content -> 'color') = 'number' THEN content -> 'color' ELSE 'null'::jsonb END,
      'spoiler', false,
      'blocks', content -> 'blocks'
    )))
  END
$$;

UPDATE "CustomMessage" SET "draft" = pg_temp.with_boxes("draft"), "published" = pg_temp.with_boxes("published")
WHERE "draft" ? 'blocks' OR "published" ? 'blocks';

UPDATE "WelcomeMessage" SET "content" = pg_temp.with_boxes("content") WHERE "content" ? 'blocks';
