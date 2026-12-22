# The Canopticon video look: everything is made of the full stop

First drawn 22 December 2026, after the author asked for "a more canopticon kind of style and
system of video … sleek and professional", made of many different components rather than one long
scene. The logo is a c and a full stop. In these videos the full stop is the material.

## Rules

1. **One material.** Every object is built from the same glossy dot: a protein, a cup, a car, a scale.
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

`kit.py` has the camera, light, type, tags and the stop cut; `dots.c` draws the dots; `sim.py` works
out the protein chains. A video is a file of shots: `whey.py`, `stell.py`.

    gcc -O3 -march=native -ffast-math -shared -fPIC dots.c -o dots.so -lm && python3 sim.py
    python3 run.py whey stills out 1.6,3.6,7.0        # look at stills first
    python3 run.py whey film part 0 2 & python3 run.py whey film part 1 2 ; join the parts

A shot is `(function, seconds)`. Set the seconds to his recorded line and the words follow. No model
is called and nothing is bought: about half a second to a second a frame on one core.
