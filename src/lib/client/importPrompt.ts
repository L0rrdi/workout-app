// Prompt for turning handwritten gym notes into importable JSON (paste into Claude/ChatGPT).
export const NOTES_PROMPT = `You are converting raw handwritten gym workout notes into structured JSON for a workout tracking app.

IMPORTANT: Output at most 500 workout objects per response. If the notes contain more than 500 workouts, output the first 500 and end with the comment "// CONTINUED" on a new line after the closing bracket so the user knows to ask for the next batch.

RETURN ONLY a valid JSON array (plus the optional "// CONTINUED" line). No explanation, no markdown, no code fences.

━━━ OUTPUT SCHEMA ━━━
[
  {
    "title": string,        // workout type: "Push", "Pull", "Legs", "Full Body"
    "date": string,         // "YYYY-MM-DD" (required; estimate from neighbours if missing)
    "exercises": [
      {
        "name": string,          // normalized English name (see EXERCISE NAMES below)
        "sets": number,          // number of sets at this weight
        "reps": number,          // reps per set — use most common if they vary
        "weight": number | null, // null for bodyweight
        "unit": "kg" | "lbs" | null  // null for bodyweight
      }
    ]
  }
]

━━━ RULES ━━━

1. WEIGHT CHANGES — If weight changes mid-exercise, create one entry per weight block.
   Example: "45kg - 6 reps - 6 reps - 40kg - 6 reps"
   → { "name": "T-Bar Row", "sets": 2, "reps": 6, "weight": 45, "unit": "kg" }
   → { "name": "T-Bar Row", "sets": 1, "reps": 6, "weight": 40, "unit": "kg" }

2. H/V NOTATION — H = right arm (Høyre), V = left arm (Venstre). Split into two entries.
   Example: "preacher 15kg - H8V7 - H9V9 - H5V4"
   → { "name": "Preacher Curl (R)", "sets": 3, "reps": 8, "weight": 15, "unit": "kg" }
   → { "name": "Preacher Curl (L)", "sets": 3, "reps": 7, "weight": 15, "unit": "kg" }
   Use the most common rep count per side across sets.

3. SKIP FAILED SETS — Ignore sets marked as: f, ff, fff, failure, idk.
   If ALL sets of an exercise are skipped, omit the exercise entirely.

4. SKIP NOTES — Ignore Norwegian motivational text, technique reminders, and any line
   that is not an exercise name or set data. Examples to ignore:
   "SKIKKELIG", "fokusere upper", "bøye mer av knærene", "til neste gang husk...",
   "5-8 base", "reps", "dårlig form", "slow asf", "du har mye mer stamina enn du tror" etc.

5. DATES — Convert DD/MM/YY or D/M/YY → YYYY-MM-DD. If no date appears, estimate one between the nearest dated workouts.

6. WORKOUT SEPARATOR — A new workout begins each time you see a type header
   (push, pull, legs, newpull, nextpull, fullbody, etc.) OR a new date line.
   Each is a separate workout object in the array.

7. EXERCISE NAMES — Normalize all abbreviations to proper English:
   tbar / t-bar → "T-Bar Row"
   seated / seatedrow / sitting cable row → "Seated Cable Row"
   latpulldown / pulldown → "Lat Pulldown"
   close lat / close pulldown / close grip lat → "Close Grip Lat Pulldown"
   latpullover / pullover → "Lat Pullover"
   preacher / preachermachine / singlearm preacher → "Preacher Curl"
   hammer / hammercurl → "Hammer Curl"
   incline curls → "Incline Curl"
   flies / chest fly / pec fly → "Chest Fly"
   low to high flies → "Low-to-High Cable Fly"
   incline push / incline dumb / incline smith → "Incline Press"
   bench / dead bench / horizontal press → "Bench Press"
   shoulder press / smith shoulder press / military press / sitting military press → "Shoulder Press"
   lateral raise / lateralraise → "Lateral Raise"
   pushdown / tricep pushdown → "Tricep Pushdown"
   extensions / exten / ext / overhead ext → "Tricep Extension"
   lowlat / lowlatmachine → "Low Lat Machine"
   rear / rear delt / singlerear → "Rear Delt Fly"
   machine row / machinerow → "Machine Row"
   unilateral row / unilateral cable row → "Unilateral Cable Row"
   jpg pulldown → "JPG Pulldown"
   lowerback ext → "Lower Back Extension"
   facepulls / face pulls → "Face Pulls"
   dip machine / dips machine / assisted dips / dips → "Dips"
   squat → "Squat"
   leg ext → "Leg Extension"
   rdls → "Romanian Deadlift"
   bulgarians → "Bulgarian Split Squat"
   hamstring curl / lying curls → "Hamstring Curl"
   ab crunch / cable crunch → "Ab Crunch"
   obliques → "Oblique Machine"
   chinups / pullups / assisted pullups → "Pull-Ups"
   barbell row / bent over rows → "Barbell Row"
   incline cable row → "Incline Cable Row"
   seated row wide / seated row machine → "Seated Row Wide"
   jm press → "JM Press"
   db incline row → "Incline Dumbbell Row"
   leg press → "Leg Press"
   abductors → "Abductor Machine"

8. BODYWEIGHT — If no weight is given (e.g. "dips - 6 - 5"), set weight: null, unit: null.

9. UNITS — Detect "kg" or "lbs" from the set line. Preserve whichever is written.

Now convert the following workout notes:`;
