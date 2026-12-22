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
4. **The full stop is the cut.** On two or three cuts a video, the stop opens into the next shot.
   The rest are straight cuts, so the device stays special.
5. **No two shots in a row look alike.** Change at least two of: scale, camera, light, number of dots, shot type.
6. **One bright shot.** One card in a dark video is white, for the fact it turns on.
7. **Colour means something.** White is the thing itself, cobalt what we are counting or the charge,
   red heat or danger. No amber.
8. **It loops.** The last shot's camera ends where the first begins.
9. **Every fact on screen is in the piece** it comes from, with its source.

## Shot types

Object (the thing, whole) · Inside (one small part, close) · Measure (a scale filling as it changes)
· Count (a figure as that many dots) · Card (the bright shot) · Side by side (two things, same light)
· Many (a crowd acting on each other) · Come apart (the object stops being one)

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

A shot is `(function, seconds)`. Set the seconds to his recorded line and the words follow. No model
is called and nothing is bought: half a second a frame for the dots and about four for the cup,
on one core. The whey film's 38 seconds take about a quarter of an hour on two.

Fine touches worth keeping: falling dots are drawn at five moments a frame, so a pour streaks;
hot air makes the picture waver (`haze`); a pulse of light runs the length of a chain to show it
is one chain; charge is a soft cobalt field round each chain; the subject is sharp and only the
background goes soft.
