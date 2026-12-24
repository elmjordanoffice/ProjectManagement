-- The words that would settle a point of Deputy's, ready to add to the section it is about
-- (docs/ui/pages/paper.md section 5). Null when no line of the plan would settle it. A figure that no
-- record gives is left blank in them, for the project manager to give.
alter table plan_challenge
  add column words text check (words is null or length(words) between 1 and 600);
