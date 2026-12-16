-- AlterTable
ALTER TABLE "ReactionRoleMenu" ADD COLUMN     "message" JSONB;

-- Menus with a title or description of their own become the default message with those in it. A text that's null is the default one
UPDATE "ReactionRoleMenu"
SET "message" = jsonb_build_object('parts', jsonb_build_array(jsonb_build_object(
  'id', 'box',
  'type', 'box',
  'color', NULL,
  'spoiler', false,
  'blocks', jsonb_build_array(
    jsonb_build_object('id', 'title', 'type', 'text', 'text', '### ' || "title", 'accessory', NULL),
    jsonb_build_object('id', 'description', 'type', 'text', 'text', "description", 'accessory', NULL),
    jsonb_build_object('id', 'roleList', 'type', 'slot', 'slot', 'roleList'),
    jsonb_build_object('id', 'roleButtons', 'type', 'slot', 'slot', 'roleButtons')
  )
)))
WHERE "title" IS NOT NULL OR "description" IS NOT NULL;

-- AlterTable
ALTER TABLE "ReactionRoleMenu" DROP COLUMN "description",
DROP COLUMN "title";
