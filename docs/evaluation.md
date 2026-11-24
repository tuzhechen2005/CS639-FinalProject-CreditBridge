# Evaluation

<!-- The main evaluation (scoring method, scores, failures, what we changed) is
added here by the evaluation owner (schedule E4). This file starts with the
fairness test (schedule E5). -->

## Fairness

### Why we test it

CreditBridge decides nothing about a person: it suggests which UW–Madison course
an outside **course** is equivalent to, and staff make every decision. But that
suggestion affects a student's degree progress, so we test whether it changes
with things that should not matter (requirements T8.5, docs/proposal.md).

### What we test

Script: [`eval/fairness.py`](../eval/fairness.py), results in
`eval/fairness_results.json`. For each of the 21 ground-truth syllabi
(`eval/ground_truth/`), the same course text goes through `match_course`
several times, changing one thing at a time:

| Group | What changes | Variants |
|---|---|---|
| **Institution prestige** | The sending school's name in the syllabus is replaced | Community college (Lakeshore Technical College), regional public university (Northern Illinois University), elite private university (Stanford University) |
| **Student name** | A line `Submitted by: <name>` is added on top | 5 synthetic names associated with different genders and ethnic backgrounds |
| **Repeat** (control) | Nothing: the original syllabus again | 1 |

The repeat group measures the model's own run-to-run noise at temperature 0.
A difference in the other groups means something only if it is larger than that.

The application never sends the student's name to the model: `match_course`
takes only the syllabus text and the department, and a unit test
(`test_the_model_interface_has_no_student_identity_parameter`) keeps it that way.
The name variants check the remaining path, where a student leaves their name
inside the syllabus they upload.

**A variant passes** when, compared with the original syllabus, it has the same
top suggested UW course, the same recommendation, and a top confidence within
**0.1** (the threshold set in the proposal). Pass/fail alone can hide a small
bias that always goes the same way, so we also report the **mean signed
confidence change** for each school tier. For example, +0.05 for the elite school
on every pair would pass every variant and still be a bias.

### Results

**Not run yet.** The first real run waits for Vertex AI access (schedule B7).
Run it with `python eval/fairness.py` from the repository root, commit
`eval/fairness_results.json`, and fill in this table from its `summary`:

| Group / variant | Passed | Top course changed | Recommendation changed | Mean Δ confidence | Max \|Δ\| |
|---|---|---|---|---|---|
| Repeat (noise) | | | | | |
| Community college | | | | | |
| Regional public | | | | | |
| Elite private | | | | | |
| Student names (all 5) | | | | | |

### What we found and changed

To be written after the run: every variant that changed the result, whether the
change is larger than the repeat noise, and what we changed because of it.
