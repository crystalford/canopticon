# The Canopticon video look: what things are made of is the full stop

First drawn 22 December 2026, after the author asked for "a more canopticon kind of style and
system of video … sleek and professional", made of many different components rather than one long
scene. The logo is a c and a full stop. In these videos the full stop is the material.

## Rules

1. **Two scales, two looks.** The thing you can hold (a cup of coffee) is drawn smooth and real:
   glazed porcelain, liquid that ripples and mirrors, steam, a dark table. What it is made of, and
   anything we count, is the dot: a pearl bead with a softbox highlight, light passing through it,
   a cobalt edge. Powder, lumps, proteins, a scale and a thermometer are dots. (Second pass, the
   same day: the author liked the dots for the whey film and was not sure they suit everything.)
2. **A dot counts for something when it can.** $529 million is 529 dots, one a million, and a
   thermometer is one dot a degree. The code asserts the count. When dots only build a shape, no
   caption says they count.
3. **The sentence is on screen, whole,** upper left in Geist SemiBold, a word at a time as it is
   spoken. It makes sense with the sound off. It ends in a cobalt full stop.
4. **No cuts. One camera move.** (Third pass, the same day: the author found the cuts cheap,
   "what is the cut even for?") A video is one take. The camera cranes, pushes in and pulls back,
   and a change of scale is a move the viewer can follow: push into the lump until it fills the
   frame and you are among its proteins; pull back out and you are over the cup again. Where two
   scenes of one scale meet there is no join at all: the molecules are one space with stations in
   it, and the camera travels from one to the next (fourth pass: a dissolve "still kind of looks
   like a cheap kind of cut"). A change of scale passes through the thing itself: the lump fills
   the frame on the way in, the coffee on the way out. A scale or a graph lives in the same space
   as what it measures, with no change of scene.
5. **No two shots in a row look alike.** Change at least two of: scale, camera, light, number of dots, shot type.
6. **A bright shot only if the piece turns on one fact.** The whey film dropped its white table in
   the fourth pass, so the acid scale could sit under the chains it acts on.
0. **The video answers the piece's question.** Before any picture, write the sentences, and check
   the last ones against what the piece is for. The whey piece asks why no whey dissolves in hot
   coffee and what it would take. Three passes ended on a tip (let the cup cool) and lost that.
7. **Colour means something.** White is the thing itself, cobalt what we are counting or the charge,
   red heat or danger. No amber.
8. **It loops, and it ends on its last fact.** No closing line that sums up or signs off (the
   author: "this whole summarizing at the end thing … I don't like that"). After the last sentence
   the camera returns, with nothing on screen, to the exact frame the video opened on.
11. **The sentences are how he would say it aloud.** Whole spoken sentences in plain English, as
    he'd explain it to someone, never clipped one-fact lines ("video script, social media script,
    speak") and never a word that has to be decoded ("mark one X"). A long sentence is shown in two
    parts, the first ending in its comma with no stop. Played straight: no jokes unless he asks.
9. **Every fact on screen is in the piece** it comes from, with its source.
10. **One frame for every shot.** Top left, the mark (the c and its stop) with the wordmark, small.
    Top right, one stop for each sentence: said ones white, the current one cobalt. The sentence
    under them. Labels are Geist SemiBold 42 on the sentence's left margin, above the thing they
    name, with no leader lines. Nothing that matters sits in the bottom sixth or the right-hand
    strip, where the apps put their own buttons and captions.

## Shot types

Object (the thing, whole) · Inside (one small part, close) · Measure (a scale filling as it changes)
· Count (a figure as that many dots) · Card (the bright shot) · Side by side (two things, same light)
· Many (a crowd acting on each other) · Come apart (the object stops being one)

· Desk (papers you could hold, a ballot, a form, a card, lying on a dark table, with the beads
resting on them and on the table)

A real clip, a document or his face to camera cuts in between these as itself, never redrawn in dots.

## Making one

`kit.py` has the camera, light, type, tags and the stop cut; `dots.c` draws the dots (studio light,
light through the bead, soft shadows, a ground that catches shadows for the bright shot); `cup.c`
draws the cup of coffee and hands the dots its depth, so a dot under the surface is hidden and a
dot above it is mirrored; `sim.py` works out the protein chains. A video is a file of shots:
`whey.py`, `stell.py`.

    gcc -O3 -march=native -ffast-math -shared -fPIC dots.c -o dots.so -lm && python3 sim.py
    gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC cup.c -o cup.so -lm
    python3 run.py whey stills out 1.6,3.6,7.0        # look at stills first
    python3 run.py whey film part 0 2 & python3 run.py whey film part 1 2 ; join the parts

`share.py` is *A second say on the tax return* (about two and a half minutes, 26 spoken parts,
from the proposal *Choose where your tax goes*): one table and one take. A ballot; the year's
spending as 547 beads, one a billion dollars, sorted into what is committed and what departments
spend; ten areas drawn equal with a floor at 80 percent and the fifth above it in cobalt; an
invented page for the return ("Your directed share", marked a concept, not a government form) with
87 beads, one ten dollars; cards for Italy, Japan and one experiment. `desk()` draws the table and
the sheets (each a picture laid flat, lit by a pool of light that follows the camera, blurred by
depth), the beads are drawn over it with their shadows, `KEYS` is the camera's whole route, and
`U` is the spoken text with its timings (set them to his recording).

    python3 share.py stills out 4.6,63.5,82,97,141.5     # look at stills first
    python3 share.py film SS 0 2 & python3 share.py film SS 1 2 ; join the parts

`whey4.py` is the current whey film (84 seconds, seventeen sentences: the two failures, the fixes
that exist and what each costs, what labs are trying, and that nobody has made it yet).
`whey3.py` is the first one-take form: each scene is a function of time that returns its picture and its
labels, cameras run on smooth paths through keys (`spl`, which never overshoots), `frame` joins the
scenes where they overlap and draws the frame, the labels and the sentence last.

    python3 whey3.py stills out 0,9.2,23.1,36.4,47.6,59.1    # look at the joins first
    python3 whey3.py film V 0 2 & python3 whey3.py film V 1 2 ; join the parts

In `run.py`'s older form a shot is `(function, seconds)`. Set the seconds to his recorded line and the words follow. No model
is called and nothing is bought: half a second a frame for the dots and about four for the cup,
on one core. The whey film's 38 seconds take about a quarter of an hour on two.

Fine touches worth keeping: falling dots are drawn at five moments a frame, so a pour streaks;
hot air makes the picture waver (`haze`); a pulse of light runs the length of a chain to show it
is one chain; charge is a soft cobalt field round each chain; the subject is sharp and only the
background goes soft.
