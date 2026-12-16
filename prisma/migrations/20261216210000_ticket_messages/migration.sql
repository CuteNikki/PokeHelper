-- AlterTable
ALTER TABLE "TicketPanel" ADD COLUMN     "message" JSONB;

-- AlterTable
ALTER TABLE "TicketType" ADD COLUMN     "message" JSONB;

-- Panels with a title or description of their own become the default message with those in it. A text that's null is the default one
UPDATE "TicketPanel"
SET "message" = jsonb_build_object('parts', jsonb_build_array(jsonb_build_object(
  'id', 'box',
  'type', 'box',
  'color', NULL,
  'spoiler', false,
  'blocks', jsonb_build_array(
    jsonb_build_object('id', 'title', 'type', 'text', 'text', '### ' || "title", 'accessory', NULL),
    jsonb_build_object('id', 'description', 'type', 'text', 'text', "description", 'accessory', NULL),
    jsonb_build_object('id', 'ticketTypes', 'type', 'slot', 'slot', 'ticketTypes')
  )
)))
WHERE "title" IS NOT NULL OR "description" IS NOT NULL;

-- Types with an opening text of their own, the same
UPDATE "TicketType"
SET "message" = jsonb_build_object('parts', jsonb_build_array(jsonb_build_object(
  'id', 'box',
  'type', 'box',
  'color', NULL,
  'spoiler', false,
  'blocks', jsonb_build_array(
    jsonb_build_object('id', 'mentions', 'type', 'text', 'text', '{user} {ticket.staff}', 'accessory', NULL),
    jsonb_build_object('id', 'opening', 'type', 'text', 'text', "openingText", 'accessory', NULL),
    jsonb_build_object('id', 'answersDivider', 'type', 'divider', 'line', true, 'spacing', 'small'),
    jsonb_build_object('id', 'ticketAnswers', 'type', 'slot', 'slot', 'ticketAnswers'),
    jsonb_build_object('id', 'footerDivider', 'type', 'divider', 'line', true, 'spacing', 'small'),
    jsonb_build_object('id', 'footer', 'type', 'text', 'text', NULL, 'accessory', NULL),
    jsonb_build_object('id', 'ticketButtons', 'type', 'slot', 'slot', 'ticketButtons')
  )
)))
WHERE "openingText" IS NOT NULL;

-- AlterTable
ALTER TABLE "TicketPanel" DROP COLUMN "description",
DROP COLUMN "title";

-- AlterTable
ALTER TABLE "TicketType" DROP COLUMN "openingText";
