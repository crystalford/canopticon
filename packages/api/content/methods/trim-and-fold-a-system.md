---
slug: "trim-and-fold-a-system"
title: "Trim and fold a system"
dek: "When a product, site, workflow or routine has grown by adding, lay out its skeleton: every part beside the one job it does. Then trim the parts with no job, fold the parts that share a job, sharpen what is left, and automate last."
theory: "trim-and-fold"
version: 1
date: "2026-12-01"
glance_formula: "a grown system → the skeleton, each part beside its job → trim → fold → hone → automate what is left"
use_when: "When a product, website, codebase, workflow, tool kit or routine has grown by adding over months or years, before redesigning it, handing it to someone new, or automating any part of it."
input: "A list or description of the system's parts (features, pages, steps, files, tools, subscriptions), with whatever is known about who uses each and how often."
output: "A skeleton table of every part and its job, the parts to trim, the groups to fold and into what, what to sharpen in each kept part, the parts to automate, and the date of the next pass."
steps:
  - step: "List every part, and beside each the one job it does, who uses it and how often."
  - step: "Mark parts whose job nobody can state, and find out why each was added."
  - step: "Trim each part that does no job now, hiding it first where removal is risky."
  - step: "Sort by job, and fold each group of parts that does one job into a single part."
  - step: "Hone each kept part: fewer steps, clearer names, one place for each fact."
  - step: "Automate the kept parts that repeat in a stable form, and set the date of the next pass."
---

This method turns the theory of [trim and fold](/theories/trim-and-fold) into a procedure. Systems grow by addition: people look for what to add before what to remove, parts outlive their jobs, and parts doing the same job drift apart. The method makes removal visible by writing each part beside its job, and it keeps automation for last so that only what survived is automated.

## What it rests on

- **People overlook removal.** In eight experiments, people improving something searched for what to add and found subtractive changes mainly when cued; a replication found 1,155 additive ideas against 297 subtractive ones.
- **Unused parts still cost upkeep.** In one business system watched for two years, a quarter of its methods were never run, and 7.6% of the changes made to it went to them.
- **Duplicates drift into faults.** In five systems, more than half of the groups of duplicated code had been changed inconsistently, and about half of the unintended changes were faults.
- **Some duplicates are deliberate.** A study of cloning found many copies were intended and served a purpose, so a part's job has to be known before it is folded.
- **Automate after removing.** Automating a process before cutting its unneeded steps runs them faster and leaves people the hard cases.

The studies, their numbers and what was read of each are on the [theory's page](/theories/trim-and-fold).

## Steps

1. **Lay out the skeleton.** List every part: each feature, page, step, file, tool or subscription. Beside it, write the one job it does in a line, who uses it and how often. Use logs or records where they exist; otherwise write your best estimate and mark it as one.
2. **Ask about the unknowns.** Mark every part whose job nobody can state. Before deciding anything about it, find out why it was added: ask whoever added it, read its history, or look for what depends on it.
3. **Trim.** Remove each part that does no job now. Where you cannot be sure, hide or disable it first and wait a set period to see whether anyone notices before deleting it.
4. **Fold.** Sort the skeleton by job. Where two or more parts do the same job, keep the best one, move anything unique from the others into it, and send the old places to it. Leave alone any duplicate whose job is to be a backup or a second check.
5. **Hone.** For each kept part, make it do its one job better: fewer steps, clearer names, one place for each fact.
6. **Automate and schedule.** Automate the kept parts that repeat in the same form; automating before the trim and fold would have run the clutter too. Then put the next pass on a calendar, since the system will grow again.

## The instruction

Paste this into a conversation with a language model, with a list or description of the system, or download it as a skill below.

```text
Help me trim and fold a system that has grown by adding. Work through these steps in order and do not skip ahead.

1. Ask me what the system is and for a list or description of its parts (features, pages, steps, files, tools, subscriptions). Ask what I know about who uses each part and how often.

2. Lay out the skeleton as a table with one row per part: the part, the one job it does in a line, who uses it, how often, and how sure we are (measured, estimated, or unknown). If I cannot say what a part's job is, write "unknown" and do not guess.

3. List every part with an unknown job and ask me to find out why it was added before anything is decided about it. Do not recommend removing a part whose job is unknown.

4. Trim: list the parts that do no job now. For each, say what would break if it went, and whether to delete it or hide it first and wait.

5. Fold: sort the skeleton by job. For each job done by two or more parts, name the part to keep, what to move into it from the others, and where the old places should point. Keep any duplicate whose job is to be a backup or a second check, and say so.

6. Hone: for each kept part, suggest one or two ways to make it do its job better: fewer steps, clearer names, one place for each fact.

7. Automate: only now, list the kept parts that repeat in a stable form and could be handed to a machine. For each, say why it is ready.

8. End with the counts before and after (parts, parts per job, places to look for one common task) and suggest a date for the next pass.
```

## Worked example

**A one-person online shop's tools.** A seller of handmade goods wants to automate order handling and first lays out the skeleton of what she uses.

1. *Skeleton.* Eleven parts: a shop platform, a second marketplace listing, two spreadsheets of customers, an email tool, a newsletter tool, a shipping-label service, a separate tracking-email app, an accounting tool, a printed packing checklist, and a social scheduling app.
2. *Unknowns.* The second marketplace has had no sale in eight months, but she was not sure why she opened it; it turned out to have been for a craft fair that has ended.
3. *Trim.* The marketplace listing and the social scheduling app, which she stopped using in the spring, are hidden for a month and then closed.
4. *Fold.* The two customer spreadsheets do one job, and so do the email and newsletter tools; each pair becomes one. The tracking-email app does a job the label service already does, so it goes.
5. *Hone.* The packing checklist is cut from fourteen lines to the six that catch real mistakes.
6. *Automate and schedule.* With six parts left, sending order details to the label service and the accounting tool is automated. The next pass is set for six months out.

Eleven parts became six, and the automation connects three tools instead of the six it would have had to keep in step. This example is an illustration. It shows the steps; it has not been run as a study.

## Where it fails

- **Logs miss quiet use.** A part used once a year, or by one person who never complains, can look unused. Hiding before deleting catches some of these, not all.
- **Duplicates can be the point.** Backups, safety checks and second opinions look like folds. The skeleton has to name that job, or the method removes it.
- **Folding couples parts.** Merging two parts makes them change together, which can be worse than drift when they serve different people.
- **The pass costs time.** For a system that will soon be replaced, the skeleton may cost more than it saves.
- **The order is untested.** That skeleton, trim, fold, hone and automate work best in that order follows from the theory and has not been compared with other orders.
