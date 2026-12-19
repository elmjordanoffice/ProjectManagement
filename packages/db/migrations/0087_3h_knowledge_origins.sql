-- Step 3h-b: the moments that draft a lesson (docs/knowledge-and-archive.md section 13.3; decision
-- E75). A lesson is drafted when a change request is signed and when a contract date is missed, so
-- `register_origin` names both. A value added with `alter type ... add value` cannot be used in the
-- transaction that adds it, so the rest of step 3h-b's knowledge is migration 0088.

alter type register_origin add value if not exists 'change_request';
alter type register_origin add value if not exists 'contract_date';
