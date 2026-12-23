/** Wadi Ghaim refill app, Sprint 4 on its ninth of ten working days (`sprints.board`, `sprints.current`) and the plan for Sprint 5 (`sprints.planning`). */
export const NAME = 'Wadi Ghaim refill app';
export const SPRINT = {n: 4,from: "2027-02-28",to: "2027-03-11",goal: "Reorder in one tap and know when a refill is ready."};
export const DONE_MEANS = ["Meets its acceptance criteria.","Reviewed by someone who did not build it."];
export const COLUMNS = [
  { id: 'to_do', limit: null, items: [
] },
  { id: 'in_progress', limit: null, items: [
    {kind: "story",name: "Choose a branch for pick-up",epic: "Pick-up and payment",points: 3,by: ["tariq"],release: 1,rules: ["Shows the branches near the patient.","A patient can change the branch until approval."],from: 3},
    {kind: "story",name: "Show each branch’s opening hours",epic: "Pick-up and payment",points: 1,by: ["sami"],release: 1,rules: ["Hours show for every branch.","Today’s hours come first."]},
  ] },
  { id: 'in_review', limit: 3, items: [
    {kind: "story",name: "Pharmacist approves or queries a refill",epic: "Pharmacist review",points: 5,by: ["sami"],release: 1,rules: ["The pharmacist approves, or asks the patient a question.","A question waits for the patient’s answer before approval."]},
  ] },
  { id: 'done', limit: null, items: [
    {kind: "story",name: "Reorder a refill from the prescription history",epic: "Refill ordering",points: 5,by: ["tariq"],release: 1,rules: ["One tap reorders a past prescription.","The reorder keeps the last branch and pick-up time."]},
    {kind: "story",name: "See when a refill is ready",epic: "Refill ordering",points: 3,by: ["dana"],release: 1,rules: ["The patient sees the refill ready for pick-up.","The ready time shows in the patient’s language."]},
    {kind: "story",name: "Pay on pick-up or online",epic: "Pick-up and payment",points: 2,by: ["dana"],release: 1,rules: []},
    {kind: "bug",name: "The refill list shows expired prescriptions",epic: "Refill ordering",points: 2,by: ["lina"],release: 1,rules: ["Expired prescriptions are left out of the refill list."],added: 1},
  ] },
];
export const NEXT = {n: 5,from: "2027-03-14",to: "2027-03-25",average: 16,best: 18,past: [[1,16,13],[2,18,18],[3,20,17]]};
export const BACKLOG = [
  {kind: "story",name: "Pay with a saved card",epic: "Pick-up and payment",points: 5,release: 1,rules: ["A patient saves a card for later payments.","A saved card can be removed."]},
  {kind: "story",name: "Order a refill for a family member",epic: "Refill ordering",points: 8,release: 1,rules: ["A patient adds a family member’s prescription with their consent.","Each request shows whose prescription it is for."]},
  {kind: "story",name: "Pharmacist sees the refill history",epic: "Pharmacist review",points: 5,release: 1,rules: ["Lists a patient’s past refills with their dates.","Shows who approved each refill."]},
  {kind: "story",name: "Show a pick-up code at the counter",epic: "Pick-up and payment",points: 3,release: 1,rules: ["The patient shows a code at the counter.","The code works once."]},
  {kind: "story",name: "Cancel a pick-up",epic: "Pick-up and payment",points: 3,release: 1,rules: ["A patient cancels a pick-up before the day.","The branch sees the cancellation."]},
  {kind: "story",name: "Switch between Arabic and English",epic: "Refill ordering",points: 3,release: 1,rules: ["Every screen reads in Arabic and in English.","The choice is kept for the next visit."]},
  {kind: "story",name: "Branch stock of each medicine",epic: "Branch tools",points: 8,release: 2,rules: ["Branch staff see the stock of each medicine.","Stock goes down when a refill is collected."]},
  {kind: "story",name: "Branch staff see the day’s pick-ups",epic: "Branch tools",points: 8,release: 2,rules: ["Lists the day’s pick-ups by time.","Shows which refills are ready."]},
  {kind: "story",name: "Mark a refill as collected",epic: "Branch tools",points: 5,release: 2,rules: ["Branch staff mark a refill collected at the counter.","The patient’s history shows it collected."]},
  {kind: "story",name: "Branch manager’s daily summary",epic: "Branch tools",points: 8,release: 2,rules: ["Counts the day’s refills requested, ready and collected.","Arrives each morning."]},
  {kind: "story",name: "Move a refill to another branch",epic: "Branch tools",points: 8,release: 2,rules: ["Branch staff move a refill to another branch.","The patient is told the new branch."]},
  {kind: "story",name: "Branch staff set the opening hours",epic: "Branch tools",points: 5,release: 2,rules: ["Branch staff set the hours for each day.","Patients see the new hours at once."]},
  {kind: "story",name: "Print a pick-up slip",epic: "Branch tools",points: 3,release: 2,rules: ["Prints the patient’s name, the medicine and the code.","Fits a receipt printer."]},
  {kind: "story",name: "Branch staff search for a patient",epic: "Branch tools",points: 5,release: 2,rules: ["Finds a patient by name or phone number.","Shows only the branch’s own patients."]},
  {kind: "story",name: "Hold a refill past its pick-up day",epic: "Branch tools",points: 5,release: 2,rules: ["Branch staff hold a refill for up to three more days.","The patient is told the new last day."]},
  {kind: "story",name: "Branch report of uncollected refills",epic: "Branch tools",points: 5,release: 2,rules: ["Lists refills not collected after their last day.","Can be exported to Excel."]},
  {kind: "task",name: "Set up the build pipeline",epic: null,points: null,release: null,rules: ["Every change is built and tested."]},
];
