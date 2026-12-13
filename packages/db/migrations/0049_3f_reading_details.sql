-- Step 3f-a: the reading holds the contract's parties and what the agreement is for, with when it
-- starts and when its work must be complete (docs/delivery-and-agile.md sections 4.2 and 4.5), so the
-- New project sheet fills its details from facts the reading cites word for word.
--
--   party       a party to the contract: its name as written, and whether it is the client, the
--               supplier or another party.
--   agreement   what the agreement is for, as the contract names it, and its start and finish, each a
--               date or a rule.
--
-- Both are contract items like any other: cited, checked, reviewed and confirmed. Their fields follow
-- the Zod schema in packages/domain/src/contract.ts, as every kind's do.

alter type contract_item_kind add value if not exists 'party';
alter type contract_item_kind add value if not exists 'agreement';
