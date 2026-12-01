---
slug: "descend-the-bill-of-materials"
title: "Descend the bill of materials"
dek: "Start from a product whose demand is rising, list what it is made of, and keep going down, tier by tier, until you reach inputs with one or two suppliers. Score each by supplier share, lead time and the years new capacity takes, and check the record for notices and new entrants."
theory: "the-buried-bottleneck"
version: 1
date: "2026-12-01"
glance_formula: "a rising demand → what it is made of, tier by tier → stop at one or two suppliers → score share × lead time × years to capacity → check the record"
use_when: "When demand for a product, technology or build-out is rising fast and you want to know which input will limit it, who supplies that input, and how long the limit could last, before it shows up as a shortage."
input: "The product or build-out whose demand is rising, and any lists of its parts, materials and suppliers you already have."
output: "A tree of the product's inputs, tier by tier; the inputs with one or two suppliers, each scored by supplier share, lead time and years to new capacity; the evidence for each score; and the next descent to run once a link widens."
steps:
  - step: "Name the product whose demand is rising, and why."
  - step: "List its main parts, then the parts and materials of each, tier by tier."
  - step: "Count the suppliers of each input, and stop a branch at one or two producers holding most of the market."
  - step: "Score each narrow input by supplier share, lead time and years to new capacity, with a source for each."
  - step: "Check the record for allocation and price notices, capacity plans and firms entering."
  - step: "Rank the inputs, and note the next descent to run once the top link widens."
---

This method turns the theory of [the buried bottleneck](/theories/the-buried-bottleneck) into a procedure. When demand for a finished product rises, the input that limits it tends to sit several tiers down, at a material or processing step made by one or two firms the buyers at the top do not track. The method walks down the bill of materials to find those inputs and scores them, so the limit is found before the shortage announces it.

## What it rests on

- **Deep disruptions travel up.** After the 2011 earthquake in Japan, the shock spread to indirect suppliers and customers, and Toyota's lines stopped for microcontrollers from a fourth- or fifth-tier supplier.
- **Visibility falls with depth.** Toyota tracked suppliers to the second tier; in surveys of supply-chain leaders, few could see to the third tier or beyond.
- **Concentration is often highest at processing steps.** Refining of key energy minerals is more concentrated than their mining, and semiconductors have more than 50 points where one region holds over 65% of world share.
- **Relief moves the limit.** When the narrowest link widens, the next becomes the constraint.

The studies, their numbers and what was read of each are on the [theory's page](/theories/the-buried-bottleneck).

## Steps

1. **Name the demand.** Write the product or build-out whose demand is rising, and the evidence that it is rising: orders, backlogs, announced projects.
2. **List what it is made of.** Write its main parts. Under each, write that part's own parts and materials. Keep going, one tier at a time. Industry teardown reports, company filings and trade press list most of them.
3. **Count the suppliers.** For each input, write how many firms make it and the share the largest holds. Stop descending a branch when one or two producers hold most of the market; descend further where many firms compete, since one of them may depend on a narrow input below.
4. **Score each narrow input.** Record three numbers, each with its source: the supplier share, the lead time now against before the surge, and the years a new plant or line takes to build and qualify. Mark any number you could not find as missing.
5. **Check the record.** Search for allocation or price notices from the supplier, its capacity plans and dates, and firms entering. A notice from a supplier you had to look up is the usual first sign.
6. **Rank and repeat.** Rank the narrow inputs by the three scores together. Note which input would become the limit next if the top one were relieved, and run the descent again when it is.

## The instruction

Paste this into a conversation with a language model that can search the web, or download it as a skill below.

```text
Help me find the input most likely to limit a product whose demand is rising, by descending its bill of materials. Work in this order and do not skip ahead.

1. Ask me which product or build-out I mean and why I think demand is rising. Restate it in one line.

2. List its main parts. Under each, list that part's own parts and materials, tier by tier, as a tree. Say where each level of the tree comes from (teardown, filing, trade press). Mark anything you are unsure of as uncertain.

3. For each input, say how many firms make it and the share the largest holds, with a source. Stop descending a branch when one or two producers hold most of the market. Where many firms compete, go one tier further. Never state a market share without a source; if you cannot find one, write "share not found".

4. For each narrow input, give three numbers with sources: supplier share, lead time now against before the surge, and years for a new plant or line to build and qualify. Mark missing numbers as missing. Do not estimate them.

5. Search for allocation or price notices from each narrow supplier, its capacity plans with dates, and firms entering. Report what you find with dates.

6. Rank the narrow inputs. For the top one, say which input would become the limit if it were relieved. End with what you could not verify and the next descent worth running.

Do not give investment advice, and do not say who will profit; a shortage does not show that.
```

## Worked example

**Power for an AI data centre.** A reader wants to know what limits new data-centre power in North America in late 2026.

1. *Demand.* GE Vernova's gas turbine backlog and slot reservations rose from 116 to 122 GW in the third quarter of 2026, and its grid equipment backlog was $42.2 billion, up 60% in a year.
2. *What it is made of.* Power for a site needs a grid connection with transformers and switchgear, or on-site gas turbines. A transformer needs a core of grain-oriented electrical steel, copper windings and a tank. A gas turbine needs hot-section blades and vanes cast as single crystals.
3. *Suppliers.* Transformer makers are several, but in the United States one mill, Cleveland-Cliffs' Butler Works, makes grain-oriented electrical steel, and imports of transformer cores grew from $126 million in 2018 to $524 million in 2025. Single-crystal turbine castings have historically come from three or four foundries worldwide.
4. *Scores.* Castings: a handful of qualified foundries, order books reported booked toward 2030, years to qualify a new foundry. Electrical steel: one domestic mill, the rest imported. Grid connections: lead times of seven to ten years in some metro areas, against a year or more for critical equipment.
5. *Record.* GE Aerospace agreed to buy the casting maker CPP for $11.75 billion in September 2026, and SpaceX is building its own blade foundry: buyers moving down the chain to secure the narrow step.
6. *Rank.* Grid connections and turbine castings rank highest; electrical steel follows. If castings widen, the descent should be run again on turbine assembly and on gas supply to the site.

The figures and their sources are set out in the brief [AI data centres, descended](/articles/ai-data-centres-descended). This example is an illustration of the steps; the ranking is a reading of those figures, not a measured forecast.

## Where it fails

- **The tree is never complete.** Bills of materials run to thousands of parts, and public sources list few of them; the descent finds the inputs others have already named more easily than the ones nobody has.
- **Shares are hard to source.** Market shares for specialised materials often come from analysts or trade press, and a figure repeated everywhere may trace to one estimate.
- **Concentration is not shortage.** Many single-source inputs never run short; the score says where to look, and the record has to show the pressure.
- **Buyers adapt.** Stockpiles, second sources and redesigns can remove a bottleneck before the descent finishes.
- **It says nothing about profit.** A scarce input does not show which firm, if any, will earn more from it.
