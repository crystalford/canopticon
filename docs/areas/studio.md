# Studio

The author's own videos: commentary over a clip, the news package, video essays and their ideas, Practice, Productions, and the look of the original films.

> Moved here from `CLAUDE.md` on 2026-12-22, text unchanged. Until then the whole project was described in that one file.
> Entries are dated. **Where two entries disagree, the later date wins.** Paths are in `packages/api` unless they say otherwise.

## Log

New entries go here, newest first: the date, what changed, where the code is, and why.

- **2027-01-01, the sound and the pictures of a video are made at once.** The sound was a minute of
  three, and nothing was drawn until it was done. They run side by side unless a clip's words still
  have to be found, which settles where its picture starts (`spokenFilm`, `clips/spoken.ts`). In the
  renderer the voices and the music's chords are worked out side by side; the file is the same, bit
  for bit (`montage/sound.py`).

- **2027-01-01, a video can be deleted from its own page and from the Studio.** The author: "there
  needs to be cancel and delete." Delete stands at the top of the recording page, whatever it is doing,
  and under each card in the Studio; it asks once. One being made is stopped first, where before it
  said to wait until it had finished. `site/pages/say.ts`, `operator/routes/say.ts`. Test:
  `tests/read-it-out-pages.test.ts`.

- **2027-01-01, a video with a long line in it is made in minutes again.** The author pressed Make on
  a minute and a half and was told 50 minutes: "we really need to make these faster." Timed on a copy.
  Four causes, each changed:
  - One line of his is one shot, and a shot was drawn by one processor of the container's four.
    `drawn` in `montage/draw.py` splits the frames over them; the file is the same, frame for frame.
  - A shot over three minutes was given up and begun again at the next try, so 45 seconds of him went
    round. It is given longer by its length (`shotMs`), its two shapes go to two containers
    (`laneFor`), and the longest is drawn first (`clips/montage-make.ts`).
  - His video stood behind the clips of other videos being got ready. It has its own line in
    `runJobs` (`clips/jobs.ts`).
  - The time left was worked out from the sound stage, where the bar stands still. It is worked out
    from the drawing only (`site/pages/say-js.ts`).
  Tests: `tests/montage-make.test.ts`.

**2027-01-01, closer to his voice, and no jump from him to him.** After the tariff video
he asked for three things next time. (1) "It should cut a little bit closer to when I stop
speaking at the beginnings and the endings." The speech recogniser counts the quiet before
the first word as part of that word. The studio step now measures where he starts and stops
by sound (`said` in `montage/studio.py`, `said` on a recording), and a line is cut 0.08 s
before and 0.16 s after that (`within`, `CLOSE_S` in `clips/spoken.ts`). (2) "It's only me
and then another cut of me ... either that has to be all in one, or we sandwich another
clip in between." The writer is told never to put two of his lines in a row, and two that
come back in a row are joined into one when they can be read in one go (`readScript`).
(3) "Direct, plain English, no guesswork": EASY TO SAY in `clips/talk.ts`. Videos already
made are as they were; one made again is cut the new way. A renderer that does not answer
with the ends (`x-said`) is the one before this change, and is asked again later.

**2027-01-01, a Short of a video he read out.** `POST /v1/admin/videos/short?id=` with
`{keep:[part ids]}` now works for these too (`shorterOf` in `clips/spoken.ts`): the same
lines and recordings as a video of its own, with some of its clips left out, at most three
minutes.

**2027-01-01, studio sound on every line he records.** He heard two of his lines three
ways and said "the studio version sounds the best". Each recording a video uses now goes
once through Sidon (an open model, MIT), which says it again without the room
(`montage/studio.py` in the renderer, `/montage/voice`). The result is kept beside the
recording (`<key>.studio1.flac`) and used for the sound (`studioVoices` in
`clips/spoken.ts`, `mine.voice`). It is done while he reads, so making the video does not
wait for it. A result that does not follow the loud and quiet of what he recorded is
refused. Until every line has one, all are heard as recorded, and the finished line says
so. The model is its own part of the image, kept in the registry (`deploy-video.yml`).
The camera picture and the clips are untouched. Raise `STUDIO` in `stack.ts` if the model
or its settings change.

**2027-01-01, his voice is left as his microphone heard it.** He heard "this weird,
like, tinny, clangy kind of digitization" on his lines. His recordings are clean; the
sound came from what was done to them. Noise removal (`afftdn`) took soft parts of his
words for noise, his tone was pulled to the average of news clips (5 dB up in the middle),
and two compressors and a 9 dB fader lifted the room. In `montage/sound.py`, `his_voice`
now turns the room and the button clicks down between words (`hushed`), adds a little
warmth and air (`WARM`), and holds him with one light compressor. Clips are unchanged.
On his 13 lines DNSMOS, a model's guess at how good speech sounds, went from 2.87 to 3.20
(untouched recordings 3.22). Sidon, an open model (MIT, 1 GB) that makes speech again as
a studio would hear it, scored 3.31 with every word the same, but its voice is a little
further from his own; not built in until he has heard both.

**2027-01-01, hearing a line as it was recorded.** `/clips/in/<id>/line/<n>` gives
back one recording untouched, with the key of an open slot and nothing else
(`site/routes.ts`), so how his voice is cleaned can be judged against what his
microphone heard.

- **2027-01-01, nothing on the recording page traps him.** The microphone box closes on a press
  anywhere else, on Escape and by its own button. "Add an opening" is not offered when a video opens
  on a few seconds of somebody with him straight after; any line can be deleted, with an Undo, and
  an empty one never holds a video up. A finished video on the Studio has "Record my lines again". `say-js.ts` (`need`, `bare`, `gear`), `spoken.ts` (`reEdit`, `drop`).


- **2027-01-01, making a video can be stopped, and is never one wrong press away.** He waited a
  morning to record, pressed Make the video thinking it began the recording, and had no way back.
  While one is being made there is "Stop, and go back to my lines" (`clips/jobs.ts`, `stopMaking`);
  what is drawn and the last finished video stay. With a finished video and nothing new recorded,
  nothing stands beside the red one, and the finished page has "Record my lines again". Once every
  line has been read, "Make the video" is at the top of the page whatever is being read again: it had
  gone when he pressed "Read it all again" by mistake (`say-js.ts`, `canMake`, `data-make-top`). Test: `tests/read-it-out-pages.test.ts`.


- **2027-01-01, nothing drawn by an old renderer is kept.** The renderer says which drawing it is
  (`DRAWS`, `x-draws`) and the site waits for the one it wants (`HIS_DRAWN`). Raise both together.


- **2027-01-01, the renderer deploys in a few minutes.** Its image was sent whole every time, several
  gigabytes, and at 16:43 UTC the registry's password ran out part way and the deploy failed.
  `Dockerfile.video-renderer` is in two halves: `heavy` is built and sent once, named for what is in
  it, and `app` starts from it (`deploy-video.yml`, "The heavy half of the image").


- **2027-01-01, a machine that does not answer is asked again.** A video ended on "Maximum number of
  running container instances exceeded" while the renderer was being replaced. Drawing falls back to
  one container (`montage-make.ts`), the job begins again by itself up to three times from where it
  was (`clips/jobs.ts`, `machineGone`), and only then says so, in plain words. ⚠️ The site deploys in
  two minutes and the renderer in about fifteen: a change to `draw.py` wants `HIS_DRAWN` raised after
  the renderer is out, or pieces drawn by the old one are kept under the new name.


- **2027-01-01, he can be on camera, and what he reads is drawn while he reads on.**
  - **Camera.** Voice or Camera on the recording page (key C), kept for next time, and it can change
    from line to line. Each line is then one file with his picture and his voice. In the film he is
    in a small rounded rectangle while he speaks: bottom right on a wide frame, under the picture on a
    tall one; a graphic is laid out in what he leaves. `say-js.ts` (`camera`, `setCam`),
    `spoken.ts` (`cam`), `draw.py` (`film_me`). Without a camera, his voice still records.
  - **Something always comes up out of the dark.** "It should fade to dark and then the graphic comes
    up, or the stock footage." A graphic comes up half a second in, and 2.2 seconds at the latest
    (`opens`); footage at 0.7 seconds, fading up (`GOES_DARK_S`). The writer gives every line over ten
    words something to see: his first film sat dark for almost 15 seconds over Jean Charest.
  - **Faster.** Each stretch is drawn as soon as its lines are read (`drawAhead`, `getReady`), and
    stops when he asks for the video; drawing goes to three containers (`LANES`, `x-lane`); the two
    shapes share one mix (`mix`) and are joined together; the finished film is not listened to again;
    a tall frame takes about a third less work. Two things now write to one video at once, so each
    write checks nothing changed underneath (`changeRow`).
  - **The page** is cards: the clip, what is on screen and where it comes from, his line, the whole
    script. "Read it all again" goes from the top and keeps what he had until a line is read again.
    Tests: `tests/on-camera.test.ts`.


- **2027-01-01, his script rules are in the writer, and "Explain it" is a choice.** "You just
  remember that, because the biggest thing is the script." `clips/talk.ts` (every line: whole
  sentences, real names, no sums aloud, no line that leans on another) and `clips/writer.ts`
  (`EXPLAIN_HOW`: who wants what, what they did, what it does to somebody real, what the other side
  did, where it stands; his lines may come two or three in a row, each its own recording). A video
  may now open on up to eight seconds of somebody before him. Tests: `tests/video-writer.test.ts`.
- **2027-01-01, the box of finished jobs in Admin's menu says what and when.** "It doesnt tell me
  what clip or what time this occured at." Each has the video's or clip's name, a picture, what
  happened, the time it ended and how long it took, and the whole of it opens the thing; several that
  ended on one video are one. `clips/jobs.ts` (`jobsNamed`), `site/script.ts`. Test: `tests/jobs.test.ts`.


- **Footage under his lines, seen plainly, and a finished video re-edited** (2027-01-01, the
  author, on a dark picture for the first twenty seconds: "something has to go on the screen").
  A line can carry `over`, footage in the line's own seconds, drawn at full light (`lit`).
  `POST /v1/admin/videos/say/edit?id=` puts a clip in before a part, or changes what is under a
  line, and leaves every recording alone (`reEdit` in `clips/spoken.ts`).

- **The whole script beside the line being read** (2027-01-01, the author: "it got worse with the
  script broken up into little pieces because i cant see the whole").
  - On the recording page the line he is on stands large, with every line before and after it and
    what each clip says, and any of them can be pressed (`whole` in `site/pages/say-js.ts`). On a
    phone what comes before is left out. A line with no clip of its own keeps the last one beside it.
  - On the writing: say what the video is about in the first line; name a real company and car;
    no "the work", "that" or "it" whose meaning is in another line.

- **Short lines, one after another** (2027-01-01, the author: "the script is very long, so the
  chunks of me having to record are long").
  - His lines can stand one after another with no clip between. They are laid as one stretch
    (`laidSpoken` in `clips/spoken.ts`): the picture stays dim and carries on, a graphic they
    share stays up, and its parts arrive on words in any of them.
  - The recording page no longer shows the notes written for whoever writes a line ("Say what 35
    is a count of", "Nothing here gives the figure"): the author, "confusing". What is on screen
    and the sources are folded under the line. A number with a dollar or percent sign says what
    it is, so it is never asked about.
  - On the recording page a first good take brings the next line up by itself. "Last line again"
    goes back one (`site/pages/say-js.ts`).

- **Graphics that move, and three new kinds** (2027-01-01, the author: "I definitely like
  the infographics and whatever else you can do, graphs and cool stuff like that").
  - Bars run the whole width on a track, each number counting up, the one that matters lit
    (`film_bars` in the renderer's `montage/draw.py`).
  - **split**: a car or a banknote cut in two, the part charged and the part not, then what it
    comes to. **cross**: a part or a parcel going over a border, free, then stopped and charged.
    **fork**: somebody in the middle and two sides pulling. `clips/shows.ts`, checked in
    `shownBy` (`clips/writer.ts`): every figure has to be in a source, and a split falls where
    its two figures put it.
  - **Each part arrives on his words.** An item can carry `on`, a few words of his line;
    `cued` in `clips/spoken.ts` finds when he says them, allowing for pauses cut out. If one is
    not found, all of them come in by the clock.
  - The picture behind a graphic is out of focus, so writing in it cannot be read through it.
  - Found by watching the tariff video through with a stand-in voice: a chart whose first figure
    is a while off waits for it (`opens` in `draw.py`) and does not stand there empty; a long
    label goes above its figure on a tall split; somebody who sits low in his picture keeps his
    chin in the wide crop (`frameFrom`). `POST /v1/admin/videos/say/frame?id=&part=` sets where
    one turn is looked at, and with `words` cuts it on its words again (`caps` corrects
    them line for line).
  - `POST /v1/admin/videos/say/show?id=&part=` changes the graphic under one line and leaves
    his words and recordings alone.
  - On a tall video a graphic uses the space his words used to take. Long dates no longer run
    over their text on a wide timeline.

- **2026-12-31, the Studio's pictures load.** He sent a picture of the Studio with every picture broken. The address of a turn's picture (`/admin/videos/<id>/turn/<shot>.jpg`, `site/routes.ts`) had been written since #934 in a form Hono cannot read, so every request failed. `tests/route-shapes.test.ts` holds every address to a form it can.

- **He opens, he is louder, nothing of his is written, and a new way of writing**
  (2026-12-31, the author, of the first one he recorded: "it's great, actually").
  - **Opens on him**: "there should be always me at the beginning. It also sets the
    tone." The writer starts with him (`SAY_HOW`; `writeScript` puts the point first
    if it did not), and a video that starts on a clip offers Add an opening
    (`openOn` in `spoken.ts`).
  - **Every voice to one loudness** (`montage/sound.py`): clips at -19.5 LUFS before
    the mix, his 2 dB over them (`HIS_LUFS`), measured as broadcasters do. His quiet
    words are brought up (`ridden`), and his microphone moved towards how a voice
    sounds on air (`toned`): it had 8 dB less between 600 and 1,200 Hz than CTV's,
    and his lines ran from 4 dB under the clips to level with them.
  - **Nothing of his is written on the picture**: "definitely not my words and then
    my name". It dims. Charts, documents and dates stay.
  - **How his lines are written** (`talk.ts`, replacing the long explained lines of
    that afternoon, which he found "too much"): one point that is a judgement, and
    short reactions as the clip runs. From transcribing one Moose on the Loose
    episode on the same interview. Each line comes with two other ways to say it
    (`alts`), which he picks from on the page.
  - **The finished page** stays one size however long the video is: a bar of his
    lines under the video, and only the one being heard is shown. "Make a short of
    it" is now "Make this part its own video", and says what that does.
- **Whose words a clip is** (2026-12-31, from the Carney trial). An exchange kept
  without a speaker had its headline printed as the person's name. The writer now
  names who is speaking (`who` on a clip part, `writer.ts`), and with nobody known the
  outlet stands alone (`asTurns` in `spoken.ts`). The writer also said Carney had not
  explained something he explains in the clip: it reads everything a person says
  first. The recording screen's underlined actions are buttons (`say-css.ts`).
- **How his lines are written** (2026-12-31, the author: "compressing things into
  this weird speak"). The rules every writer of his spoken lines shares are in
  `clips/talk.ts`; the reasons, with before and after, are under "Weird speak" in
  `docs/commentary-voice.md`. A script to read out is now also heard once by a
  reader given only what a viewer hears, so it costs about 55 cents. Tests:
  `tests/video-writer.test.ts`, `tests/plain-speech.test.ts`.
- **What is on screen while he talks, and four looks** (2026-12-31). A line he
  reads can now show a document's words marked on the page they stand on
  (`contextOf` in `clips/writer.ts` keeps what is before and after them),
  somebody's own words with the part he answers underlined and the picture
  stopped, what was said beside what the record says, or dates in a row, as well
  as a chart. `shownBy` keeps one only when its words are in a clip or a source.
  A film he reads takes the look after the last one's: Night, Ink, Paper, Deep
  (`FILM_STYLES`, `STYLES` in `montage/draw.py`); he can change it under Change
  something. None is amber. In these the tall picture and its words sit above
  what TikTok and YouTube write along the bottom, and the rest of the frame is
  the same picture out of focus. Films made before keep the look they had: only
  a plan with `mt.style` is drawn this way. Source Serif 4 is vendored for it.
  Tests: `tests/on-screen.test.ts`, the renderer's `tests/montage.test.ts`.
- **Reading a line, made easier** (2026-12-31, the author: "make the system
  better and like easy to use and look great", then of the plan: "Let's just
  build it"). On `/admin/say/<id>`: a check of his sound once a day (level, noise
  in the room, and it plays back); every take of a line kept with its shape and
  what was wrong with it, the newest one used unless it was too loud or too quiet
  and an earlier one was not (`pickTake` in `clips/stack.ts`, `part`, `wave` and
  `flaw` on a recording; a take nobody uses is never listened to when it is
  made); his line broken where a breath goes, and a note under it when it reads
  like something written (`clips/plain-speech.ts`, which runs on the page and
  costs nothing); Play it through, which plays the clips and his takes in order
  before anything is made; how far the making is, in steps, with the time left
  measured from how fast it is going; a word from the browser when it is ready.
  The Studio's first card is the one next thing: watch a finished one, carry on
  reading, or pick a story. Tests: `tests/plain-speech.test.ts`,
  `tests/read-it-out-pages.test.ts`.
- **What the first film through Read it out showed** (2026-12-31). (1) A line he read as written now shows as written when the machine writes a number its own way ("45%" for "forty-five percent"): `plainWords` in `clips/spoken.ts`. One he said his own way still shows as heard. (2) The tall film look is darker behind the name, which a white lectern swallowed (`montage/draw.py`). (3) The page says how long making takes: about six minutes for two minutes. The signed-in pages, a line sent up, Make the video and the whole script step (picking what to check, looking it up, writing, asking for the clips) are run against a real database, with a stand-in for the model: `tests/read-it-out-pages.test.ts`, `tests/video-writer.test.ts`.

- **Read it out: a story, his lines, a finished video, on one screen** (2026-12-31,
  the author, after YouTube removed the second channel: "I want it to be as easy
  as possible to make original content ... it should be, as easy as loading up the
  thing. Okay, I see that the script is written for me"; `clips/spoken.ts`,
  `site/pages/say.ts`, `say-js.ts`, `say-css.ts`, `operator/routes/say.ts`,
  `tests/read-it-out.test.ts`). The top of the Studio is what waits to be read, or the
  last four days' stories to have one written. **`/admin/say/<id>`** plays the clip,
  shows his line, records it with one button (Space), and goes on to the next.
  - **Each line is a recording of its own**, sent up while he reads the next, so
    nothing is looked for in a long file and one line can be read again alone.
    The microphone is taken as it is: a browser's own cleaning pumps a good one.
  - **It is one film** (`laidSpoken`): the clips are short turns, and his lines are
    turns too (`Shot.mine`), over the speaker's picture going on without its sound,
    dimmed and nearly grey, with his words large on it; or over a chart or a
    document's words. Drawn by the montage's own `draw.py` and `sound.py`, music
    under all of it. The clips are drawn as soon as the script is (`getReady`, job
    `ready`), and are not drawn again after he reads.
  - **The sound is mixed first**, so he can listen while the pictures are drawn.
  - His captions are the script's own words where he read it near enough, so names
    are spelled right, and what was heard where he did not (`wordsShown`).
  - **The writer** (`SAY_HOW` in `clips/writer.ts`): the claims are picked out and
    looked up first (`CHECK_HOW`), then written: plain, skeptical, no opening and no
    wrap-up. A chart is kept only when its figures are in a source, a document's
    words only when they are in it (`shownBy`). About 45 cents, only on a button.
  - A video with a camera recording or a clip whose recording has gone is made the
    older way. `POST /v1/admin/videos/say` starts one from a script given to it.
- **Every voice is cut on its words, and a film's sound is made first**
  (2026-12-30, the author on the Stellantis film: "it chops off some of the dialogue
  … precision cuts at words and the ends of words … still needs to be perfected",
  "maybe even try the audio first rather than building the entire video, which takes
  so long"; `clips/word-cut.ts`, `place` in `clips/turn-ends.ts`, `soundFirst` and
  `soundFor` in `clips/montage-make.ts`; in the renderer `clip/heard.ts`,
  `montage/align.py`, `montage/sound.py`; `tests/word-cut.test.ts`). The times had
  come from a speech recogniser, which can be half a second out: five of that film's
  fifteen lines ended inside a word. Now the renderer is told the words and finds
  each one in the sound, to about a fiftieth of a second, on our own machine and for
  nothing. The method is Aldershot's (`container/align.py` there). The cut then goes
  where the voice has died away. Three things follow:
  - The voice is cut apart from its picture and runs a little past it at both ends,
    so it rings out under the next turn in place of stopping at the join.
  - Where somebody talks straight on there is no clean end. The cut goes between the
    two words, a little room is put after it, and the line under the film names the
    turn and how much later the next pause is.
  - A line whose words are not found is timed the old way and named as not checked.
  "Hear the sound" on a video of turns makes the whole soundtrack in a minute or two,
  with the same mix as the finished film (`POST /v1/admin/videos/sound?id=`).
  Tried on that film the same evening, which added: each way of saying a number is
  weighed ("three fifty", "three hundred and fifty"); a swallowed last word counts
  when the words round it are plain; a voice's tail stops at the next sound of any
  kind; a House that never goes quiet is not taken for the voice. All fifteen lines
  then ended on their last word, checked in the finished mix. One line said away from
  the microphone was placed by hand. To see where a line is and how it would be cut:
  `POST /v1/admin/clips/words?source=&from=&to=` with `{text}`.
- **Footage can say when it is from** (2026-12-30, the author, on covering voices
  with footage: "every picture has to earn its place. Actual plants and stuff";
  `tag` on a turn and on each picture over it, `clips/montage-make.ts`,
  `tests/dated-footage.test.ts`). It stands where the outlet's name does
  ("Stellantis, 2018"). Anything older than the story it is used in gets one. First
  used in the Stellantis film, which shows the Brampton line building cars in 2018.
- **Turns no longer lose their last word, and a stray half second of picture is
  covered** (2026-12-29, the author on the Cuba film: Denmark "cuts out before it
  says dangerous precedent (so it cuts off before she says the most important
  part)", Trump "cuts briefly to a news clip … it looks like a mistake", Waltz is
  "just making a face", "make sure you update the system so that it stops making
  these obvious errors in editing"; `clips/turn-ends.ts`, `/clip/montage/ends` in
  the renderer, `tests/turn-ends.test.ts`). The causes: a last word a machine
  spells differently was dropped and the turn ended at the word before; a turn with
  its times given by hand was never checked; and a change of camera within half a
  second of an end was ignored on purpose. Now every turn is measured before it is
  drawn. The last word is found by its place and the sound says when it is over.
  Where the recording changes camera after they finish, the turn ends there; before
  that, the picture next door covers it. Ends he moves by hand stay, out of the
  middle of a word. The finished film is then heard again, and the line under it
  says every turn ends on its last word, or which may not. New things to look at:
  whoever is talking is not in the picture, words not found in the sound, a
  question on a card.
  Added the same evening: a first or last word standing apart from the rest is
  somebody else's (Trump's "Well, we know" had matched the question's "Well, when
  did you"); captions are split into lines of a length, so none is left with a word
  or two; and lines he breaks himself stay broken there.
  Watching that film join by join found four more, fixed in turn: ffmpeg's scene
  score missed a change between two dark pictures and one mixed over two frames
  (the anchor was still on the end of Trump), so changes are now found by comparing
  every frame (`cutsIn`); footage over a voice could start or end on a scrap of
  another view (a third of a second of a drone; a street in Caracas), and now never
  shows less than a second of one (`whole_views` in `montage/draw.py`); a phrase
  begun twice ("a lot of, they had a lot of bite") is heard to its end; and the line
  under a finished film names the turns whose words were not all found rather than
  saying all is well. `POST /v1/admin/clips/listen?source=&from=&to=` gives the
  words, pauses and changes of camera in a stretch, and keeps nothing.
  And a last word said after a pause ("we may go all the way … strategically"),
  which the machine writes down before it, is waited for. A change to how turns are
  drawn has to raise `FILM_DRAWN` and its neighbours in `montage-make.ts`, or turns
  already drawn are kept as they were.
- **The dark music is lower, slower and never stops** (2026-12-29, the author: "more
  ambient, darker, lower it is too high of a register and is too pronounced", "the
  music cuts and i guess restarts"; `montage/sound.py`). Long low chords, air and a
  far-off thump; the tune, the clock and the brass are gone, and so is the second of
  silence before the peak. A line that stands alone (`alone`) now has it fall back
  by more than half. A film's card sits on the names' left edge, low in the frame.
- **A long line with no pause in it is broken up** (2026-12-29; `evenly` in
  `clips/montage-make.ts`). One of 28 words had stood on screen as a six-line block.
- **A turn that never comes back is drawn again** (2026-12-29; `soon` in
  `clips/montage-make.ts`). One had held a film at 51 of 58 for twenty minutes and
  then failed it. It is waited for three minutes, asked for once more, and named if
  it still does not come.
- **The Short version of a compilation** (2026-12-29, the author: "let's say you
  made a 4-minute 30 second compilation clip … let's make a 2-minute 30 second
  version … so we can put it on YouTube as a short as well as YouTube as a long
  form"; `clips/short-version.ts`, `tests/yt-plan.test.ts`). A video of its own
  in the editor (`short_of` in its plan), made of some of the longer one's turns:
  the opening, the turn it builds to, the end, then as many different people as
  fit in about 2:30 (`pickTurns`). Made by itself the first time a compilation
  over three minutes is made, or by the button beside its turns; Claude picks the
  turns with `make_short` at the editing desk. It has no page on the site, and
  goes to YouTube after the longer one, on the same channel.
- **Music can be heard on a phone** (2026-12-28, the author: "I can't really hear
  the music though"; renderer `src/montage/sound.py` (`heard`, `PHONE`, `swell`,
  `LINE`)). Measured the way a phone's speaker plays it, with nothing under
  350 Hz, the dark score was 24 to 41 dB below the voices and the other three
  about 23. Every kind is now set by that measure: 10 dB under somebody talking
  at its fullest for the dark one, 13 for steady and urgent, 15 for calm (first
  set 2 to 3 lower, and still timid). The
  dark one has a slow synthesiser line and its low figure doubled an octave up.
- **The film look's files are a fifth of the size, and its music sits further
  under the voices** (2026-12-28; renderer `draw.py`, `sound.py`). The first one,
  four minutes, came out at 350 MB because of the grain.
- **A picture shown over a voice that cannot be fetched no longer stops the
  video** (2026-12-28; renderer `clip/montage.ts` `drawShot`, `draw.py` `read`).
  The turn keeps its own picture there.
- **Footage filmed on an upright phone fills the frame in a turn** (2026-12-28;
  renderer `src/montage/draw.py` `read`). The strike on Havana was filmed that
  way; it had been read as a thin strip between two black sides.
- **A video of turns can be made like a film, and build to one moment**
  (2026-12-28, the author, on the Cuba video: "you could actually make it almost
  like from a movie … like a thriller or something that's like building up with
  energy and momentum. So I want more of this"; `clips/montage-make.ts`
  (`leadIn`, `countOf`, `paceOf`, `Over`), `clips/turns.ts`, renderer
  `src/montage/draw.py` (`filmed`, `film_words`) and `sound.py` (`dark`, `climb`,
  `boom`), `site/pages/video-turns.ts`, `clips/stack-mcp.ts`; tests "made like a
  film" in `tests/montage-make.test.ts`). From the editing research done for
  Aldershot: the next person is heard a third of a second before they are seen;
  a voice goes on over other pictures (`over`); turns differ in length and
  shorten toward the moment, and the checks say so when they do not; music that
  climbs from a clock and a drone, stops a second before the moment, and lands
  on it. The film look is wide bars, film colour and grain, a push that keeps
  moving, plain cuts with no flash, the name and source under the picture, and a
  count down to a day in the corner. All of it is off unless chosen, and a video
  made without it is drawn exactly as before.
- **A turn's captions no longer break inside "U.S."** (2026-12-28;
  `clips/montage-make.ts` (`NEW_SENTENCE`), `tests/montage-make.test.ts`). In the
  first Cuba film the screen read "a threat to U." and then "S. security". A
  full stop after an initial or a title, or inside a number, does not end a
  line.
- **The screens from before the one editor are gone** (2026-12-28, the author's
  "continue" to the offer to remove them; `clips/older.ts`, `clips/commentary.ts`,
  `site/routes.ts` (`nowAt`), `tests/one-editor.test.ts`). Taken out: the
  commentary, news package and shot-by-shot pages with their recorders
  (`site/pages/commentary.ts`, `package.ts`, `productions.ts`), their buttons, the
  notes and shot-plan prompts, and the two older ways of making a video, about
  3,700 lines with their tests and styles. The entries below that describe them
  are history.
  - **Nothing of his was removed.** The rows, recordings and pictures stay, an
    unfinished one opens in the editor from the Studio as before, and a finished
    one is its video. Deleting the copy opened from an older one brings the older
    one back to the list; "See it as it was" is gone with the screens it showed.
  - **Every old address still leads somewhere**: `/admin/clips/<clip>/record/<id>`,
    `/package/<id>`, `/admin/clips/essays/<id>` and `/admin/productions/<slug>` go to
    the finished video or the editor.
  - Kept, because the editor or Practice uses them: the upload addresses under
    `/op/admin/clips/commentary/<id>/`, hearing a recording, drawing a picture, a
    piece's top and chart, and Video ideas. An older recording that is asked to be
    made says to open it in the Studio.
  - Probes gone: `/v1/admin/clips/commentary/*`, `/clips/package*`, and everything
    under `/productions` but reading.
- **Short turns are parts of the one editor, and the Montage maker's page is
  gone** (2026-12-28, the author's "go ahead" to bringing in the last separate
  one; `clips/turns.ts`, `clips/montage-make.ts`, `clips/stack.ts` (`TurnPart`,
  `runsIn`), `site/pages/video-turns.ts`, `tests/montage-make.test.ts`). A video
  holds a third kind of part beside a clip and a line of his: a **turn**, a few
  seconds of somebody straight from a recording, or a date over footage
  (`{id, kind: "turn", shot}`). So he can talk between the voices, and put a run
  of other people's words into a commentary, an essay or an answer.
  - **How it is made** (`makeTurns`): turns next to each other are a run. Each is
    drawn to its own file as before and nothing is drawn twice; each run is joined
    with its music into a film, and the films go in among the clips and his lines
    like clips. Only the video's last picture is held, and only when it ends on a
    turn. A video that is only turns is that one join, kept as a montage as
    before. A video with turns is job `montage`, whichever parts it has, so it can
    take several runs and waits behind shorter work (`makeVideo`).
  - **His paused look works after a turn**: the run's last picture, from its tall
    film without the name line; beside him on the wide frame the middle of it,
    so it fills the space (`Crop.x`, `w`). On the record page the words just before his line
    are that turn's.
  - **Finding what to add is one search** at the foot of the editor: his clips and
    every recording heard, under two headings. "Many voices on one question" in the
    Studio starts an empty video with that search run. What runs through the turns
    (the question, the date line, the music) is `plan.mt`, a card that shows once
    there is a turn.
  - **A finished video with turns names every recording it draws on**, his clips'
    too, the way a montage does (`keepWithTurns`: source `montage:<id>`, kind
    `essay` when he or a clip is in it). Made again, a caption changed on its own
    page stays.
  - **Montages from before** are the same rows made into videos where they stand
    (`openMontage`): same id, drawn files and finished video; the plan as it was is
    kept at `montages/<id>/before.json`. `/admin/montages/<id>` leads to the editor.
  - **Claude's private address** finds words in any recording (`find_words`), and
    reads, adds and changes turns; the rules for cutting many voices are in its
    instructions. The writer keeps every turn unless he asks for a change.
  - "Try making it again" on a video that failed now goes to the video; it had
    pointed at the older commentary page.
  - Probes: `GET /v1/admin/videos/turns[?id=&shots=1]`, `POST /videos/turns?id=`
    (what runs through them), `?open=1` (the older montages), `POST
    /videos/make?id=`. These replace `/v1/admin/montages`.
- **One editor for every video he is in** (2026-12-27, the author: "shouldn't it
  all be in one like editor / studio kind of thing", then "go ahead" to moving the
  last of the older screens in; `clips/shows.ts`, `clips/older.ts`,
  `site/pages/video-show.ts`, `video-renderer/src/clip/commentary.ts`,
  `tests/one-editor.test.ts`). **A chart, words or a picture** is a fourth thing
  to see while he says a line (`look: "show"`, `YouPart.show`), beside the paused
  clip, his face and other footage. It is chosen on the line's own page: the charts
  of the pieces the video draws on (`plan.from`) and of its story's file, that
  file's statements word for word, a quotation the line rests on, or his own: a
  chart typed as "Alberta: $4.1 billion", words, a picture of his, or one drawn
  from a description (about 1.7 cents, a button). A picture's address is never
  taken from outside. The renderer holds a card or a picture through a pause cut
  out of his talking, and his voice alone needs no clip behind it any more.
  - **A video essay is that**: a piece's top as his lines (`linesOf`, 55 words at
    most, cut only between sentences), his face first and last, a chart by the line
    with most of its words and figures, a statement by a line that names who said
    it, footage under the rest (`layOutLines`). No Claude call. An idea writes its
    script as before and opens the same way. A script can be pasted into an empty
    video.
  - **What was begun before opens in the editor** (`openOlder`, at
    `/admin/studio/open/<id>` or `/open/production:<slug>`): a commentary as its
    clip cut at each pause, a package or an essay as lines, a video laid out shot by
    shot as lines with their pictures, each with what he had recorded. The new one
    says what it came from (`plan.of`), so it opens once. It reads the older
    recordings and pictures where they are (`Recording.shared`), so the older one is
    whole, comes back if the new one is deleted, and has its old page behind
    `?old=1`. Shot by shot is no longer a tab.
  - A video with no clip in it has a source of its own (`own:studio`) and takes its
    picture from itself. His own piece counts as a source for the figures in a line.
  - The Montage maker is still a page of its own. (Until 2026-12-28, above.)
- **His picture sits lower on the wide split** (2026-12-27; `clips/stack.ts`
  `UPRIGHT.wide`). In the first real answering video the other person's name line
  showed from behind the label. The wide crop now starts at 350, not 300.
- **One Studio, and answering somebody else's video in it** (2026-12-27, the
  author: "I don't want just like another area … shouldn't it all be in one like
  editor / studio kind of thing", and "everything creative … all can be done from
  the same place"; `site/pages/studio-home.ts`, `clips/answer.ts`,
  `site/pages/video-answer.ts`, `video-renderer/src/clip/fit.ts`,
  `tests/answer.test.ts`). **The Studio** (`/admin/studio`) is a place of its own
  in Admin's menu: the ways to begin, then everything begun and finished, of every
  kind. It took in Making and the front page of Make a video, whose addresses lead
  to it, and the list of montages. Video ideas, Shot by shot and Practice are its
  tabs. A clip's page has one way in, "Make a video with this clip", which opens
  the editor with the clip in it; commentary and news packages begun before still
  open on their own screens, and nothing was deleted. **Answering a video** is a
  way to begin in the same editor. He pastes a TikTok or YouTube link; his computer
  fetches it (`outside.ts`), it is written down, and the whole of it is fitted to
  both frames (`POST /clip/fit`) and kept as a clip row with status `whole`, which
  no list shows. The plan has `on` (which video, how far it has got, what plays)
  and each answer a `mark`: what is wrong, their words and where, and the strongest
  reply they could make. **What code holds**: an answer names lines by number, so
  the words and times are the transcript's and what plays is whole sentences; their
  line and his answer move and go together (`inStep`); "Play what I answer" and
  "Play all of it" are two orders of the same answers (`partsFor`); a recorded
  answer is never replaced. A line misheard is put right by pressing it ("Fix the
  words"); its times stay as heard. **What is wrong stands on the stopped picture while he
  talks** (`label`). **Checking it line by line** is a button (two Claude calls and
  up to six lookups, about 45 cents, never run by itself) or free in a chat through
  the private address (`answer_lines`, `start_video` with a link), where each
  quotation is looked for on its page. **His own lines are held to the same test**
  (`overreach`). Learnt from the first one, made by hand that day: a whale claim he
  remembered as hers turned out to be another person's words with something real
  behind them, so the rules say to check whose words they are and to answer the
  distance between "could" and "will". Probes: `POST /v1/admin/videos/answer`
  ({link}), `POST /videos/answers?id=` ({answers, close}), `GET /videos/answer?id=`.
  **Next**: the video essay's charts and cards, and the montage's shots, as parts
  in this editor, so that one screen makes every kind.
- **The Montage maker** (2026-12-27, the author, after the G20 and Stellantis
  montages were made for him in a session: "what have we learned from all this
  that could make editing better, and like, to put these features in canopticon
  so that canopticon can do these edits, like or if we connect with MCP"; shown
  the four steps, he said "go ahead" to this one; `src/clips/montage-make.ts`,
  `site/pages/montage-make.ts`, `operator/routes/montages.ts`,
  `video-renderer/src/clip/montage.ts` and `src/montage/*.py`,
  `tests/montage-make.test.ts`). **What it is**: short turns from many people on
  one question, back to back, cut straight from the recordings (no clip is made
  first), with the date line, a question and its answer in the corner, names,
  captions, date cards and music, vertical and horizontal. It starts from a
  question on Make a video; shots come from a search of the footage library.
  **How it is kept**: a `clip_commentaries` row of kind `montage`; `plan` is the
  whole edit. **How it is made** (job `montage`): each new shot is listened to,
  so its start, end and captions sit on the words (the library's times can be
  seconds out), and looked at, so the crop follows the speaker through each
  change of camera (Workers AI's person finder, as in `closeup.ts`); each shot is
  drawn to its own file in R2, named by a hash of what it holds, so a change
  draws that shot and nothing else; then the shots are joined with the voices at
  one level and the music under them. A long one runs over several job runs
  (`more`). No Claude call. **The drawing** is the code the Stellantis montage was
  made with, made general; the music is made note by note in `sound.py`, so there
  is nothing to license. Nothing is written above 280 pixels on a tall frame.
  **Checks** (`checksOn`): one person for over 10 seconds, the same person twice
  in a row, the same words twice, a jump of over nine months with no date card, a
  missing name. The result is a clip off the site, with no score, so nothing posts
  it. Probes: `POST /v1/admin/montages[?id=]`, `/montages/make?id=`,
  `GET /v1/admin/montages[?id=&shots=1]`. Next: search by question, and the same
  tools for Claude through the private address.
- **Make a video: Claude writes the whole script** (2026-12-26, the author: "it
  will actually make the entire script, so it will make a video that makes sense
  (transcribe the part of the clip to use, then write the script for me to
  narrate or commentate) ... like it is too manual right now needs to be a fully
  robust system"). Pick a story, or say what it is about, and `clips/writer.ts`
  reads up to 14 clips sentence by sentence, what has been looked up behind them
  and his own pieces on the subject, then gives back the point, which stretch of
  which clip plays, the order, and every line of his. It takes about two minutes
  as a job of kind `script` and costs about 25 cents (`claude-video-script` in
  clip_spend). The same writer changes the whole script when he says how, writes
  one line again (`writeLine`, waited for), and looks up what it said was missing
  and uses it (`lookUp`, through record.ts's own search and page reader).
  - Code, not the model, sets the times: a stretch is the numbers of its first
    and last sentence (`sentencesOf`, `stretchOf`), and a sentence ends only
    where a caption ends. What a line rests on is kept only when its words are in
    the source (`restsOf`). A figure nothing gives, and quoted words nobody said,
    are marked on the line (`checksOn`).
  - The first real script stopped a clip in the middle of a sentence, since a
    caption does not always end where a sentence does. Each clip is now listened
    to once before it is written from (`hearClips`, kept at `clips/heard/`), and
    a sentence starts and stops on its own words.
  - A line changed gets a new id, so what he recorded for the old words is not
    used for the new ones; Undo brings back the words and the recording.
  - The instructions name no kind of video. Aldershot found that a model told to
    write a "video essay" or a "reaction" puts on its voice (`src/register.ts`
    there).
  - The page (`site/pages/video-make.ts`) is the whole script: each clip's words
    beside its picture, his lines to type in where they stand, a player and
    what's left to do beside it. What plays of a clip is chosen by pressing its
    sentences. It replaces the list of parts with one open at a time.
  - `POST /v1/admin/videos/write` starts one, `/videos/line` a line; only a video
    started with `&trial=1` can be read back (`/videos/trial`), since a probe's
    answer is public. Tests: `tests/video-writer.test.ts`.

- **Make a video: clip, him, clip, him** (2026-12-26, the author: "it goes clip,
  then voiceover and or camera and speak", "the video is the product", "I want
  this to be like an AI editor", "vertical where I'm above and then it's below",
  and that he would read it "ish" to his Osmo Pocket 3 with his phone in his
  hand, all in one video, "and the system sort of edits it"; `src/clips/stack.ts`,
  `src/clips/lines.ts`, `src/site/pages/video-make.ts`,
  `src/operator/routes/videos.ts`; `tests/video-stack.test.ts`,
  `tests/video-lines.test.ts`). **Clips, Make a video** (`/admin/videos`): a video
  is a list of parts, each a stretch of a cut clip or a place where he talks,
  with what he says there and what is seen: the clip paused with him (the usual),
  him alone, or other footage of the story under his voice. It starts from a
  story's best clips with a place for him after each. **Recording**
  (`/admin/videos/<id>/record`) is the page he holds: every part in order, large,
  with the last words of the clip he is answering, and three ways to do it: any
  camera and one file, this phone, or voice only. One recording holds every part:
  it is cut into phrases at his pauses and the phrases are shared out among the
  parts in order by the words they have in common (`shareOut`), so he need not
  read word for word; a part said twice uses the last time, asides ("okay, next")
  are dropped, and silences over 1.3 seconds are cut out (`cutSpans`). A later
  file replaces only the parts it holds. **What is seen**: with only his voice,
  or when he picks it, clips of the same story that are not in the video run
  under him, so nothing still to come is given away (`poolFor`, `underShots`); if
  there are none, the stopped clip stays up. A recording taken down since (CPAC
  removes its own) is replaced by the picture out of our tall cut (`opens`,
  `tallMatches`), and the stopped clip comes from there too, with no words on it.
  A video can be deleted for good, with its recordings (`removeStack`); what was
  made from it goes too, unless it is on the site or has been sent out. A part with nothing recorded is left
  out, so it can be made at any point. **The tall frame** (renderer,
  `SPLIT_TALL`): he is above, the clip below; while it is stopped he has the
  larger part and a pause sign shows on the clip for a moment (`pauseMark`). This
  also turns the commentary's tall split the same way round (he had been under
  the clip). The renderer now takes 60 pieces and 20 minutes. A video is a
  `clip_commentaries` row of kind `stack`; what is made is a clip row of kind
  `essay`, off the site until he puts it on.
- **Make a video, second pass** (2026-12-26, the author, away from the computer:
  "keep building … any fine touches, anything you were gonna do next anyway";
  the same files, `src/site/pages/video-make-js.ts`; `tests/video-stack.test.ts`).
  **Watch and pause** (`/admin/videos/<id>/watch`): this phone films him while the
  clips play; he taps to stop one and talk, and taps to carry on; where a part is
  planned the clip stops by itself and shows his notes. The clip is cut where he
  stopped it (`fromWatching`) and his camera is kept beside what played (a clip
  part's `cam`), so he is above the clip the whole way through on the tall frame.
  **Watch it so far** plays the parts in order in the page before anything is
  made. **What you recorded** on a part shows what was heard and lets him move its
  start and stop (`setTake`; those are kept when parts are looked for again).
  **Undo** steps back through the last twelve changes to the order (`undoStack`),
  leaving what he has typed. Home lists a video of the last two weeks with parts
  still to record. **The pause** now moves: over a third of a second the clip's
  picture goes from where it was playing to its place and he comes in (`SLIDE_S`);
  on the wide frame the clip has 700 of 1280 and he has the rest. A phone's or
  camera's HDR recording is converted so it does not look washed out (`hdrOf`,
  `TO_SDR`: matched by eye and by number to an SDR original), and 4K HEVC and
  footage stored on its side were tried. The full-screen recorders, the
  commentary's too, sat under Admin's bottom menu on a phone, over their Finish
  button; they are above it now. While the video
  maker restarts, after an update say, a call waits for it, up to three minutes
  (`video` in `src/clips/watch.ts`).
- **Claude at the desk** (2026-12-26, the same ask: "we can connect via MCP or
  connect via here"; `src/clips/stack-mcp.ts`, `POST /mcp/desk/<token>`). A
  private address, made and turned off on Make a video and stored encrypted, that
  he adds to Claude as a custom connector: find clips, read one with its looked-up
  facts, put a video in order, write his lines, have it made. It has no tool that
  posts, publishes or deletes, and nothing else in Admin is reachable from it.
  Editing this way runs on his Claude plan, not the site's credits. Probes give
  numbers only: `GET /v1/admin/videos[?id=]`, `POST /v1/admin/videos`,
  `POST /v1/admin/videos/stand-in?id=&rec=<clip>`.
- **A recorded commentary's job makes its video again** (2026-12-25; `src/clips/jobs.ts` `runOne`; `tests/commentary-job.test.ts`). When Productions arrived on 21 December its case was put between "commentary" and the code that renders one, so every commentary, news package and video essay job ran the still-picture code and failed with "No such shot." A first recording was still made, late, by the half-hourly check (`renderWaiting`); "Make it again" in a new layout was not made at all. Found by walking Admin from a story to a finished commentary on the test copy.

## Entries moved from CLAUDE.md

- **Commentary** (2026-12-09, the author: a clip that pauses while he talks to camera, "commentating", with "what I should say" shown at each pause; no name tag yet; `clips/commentary.ts`, `site/pages/commentary.ts`, `video-renderer/src/clip/commentary.ts`, migration 0085 `clip_commentaries`, `tests/commentary.test.ts`). A clip's Admin page has **Record commentary**: one Claude call (`NOTES_SYSTEM`, `write_notes`, a few cents) reads the clip's numbered captions, who speaks, its background, the story file (figures, statements, dates, contradictions only once marked shown) and its related pieces, and writes two to four **beats** (where the clip pauses: before it, after a caption line, or after it ends; what he says, word for word, plain, from that material only, no opinions he has not stated); he edits them on **`/admin/clips/<clip>/record/<id>`**. The recorder (`RECORD_JS`, served at `/record.js`, no inline script) plays the clip muted, stops it at each beat with the words large at the top of the screen (near a phone's camera), lets him stop anywhere ("Talk freely", tap or space), records the camera for the whole session (never pausing the recorder: Safari's pause had bugs), notes each take's clip time and recording times, keeps the screen awake, and uploads in 5 MiB parts as it goes (R2 multipart: equal parts but the last; `beginUpload`, `putPart`, `finishUpload`). Finishing makes the video at once (`renderCommentary`; the half-hourly check makes any left behind, `renderWaiting`): each take's sound through Whisper into caption lines (`wordCues`), then the container's `/commentary` (via the video Worker's `/clip/commentary`) joins the clip's own wide and vertical cuts (captions, graphics and source line already burned in; read at unlisted addresses `/clips/rec/<token>/wide.mp4|tall.mp4`, the recording at `/clips/rec/<token>.mp4|webm`) with his takes cropped around the face to fill the frame, every piece at one loudness with short fades, his words in the clip's caption style (lower on his footage; above the platforms' buttons on the vertical), and the logo sign-off. The result is a clip row of kind `commentary`, headline "Commentary: …", today's date, **off the site until he presses Put it on the site** (shown at the top of its Admin page); then it goes out like any clip. Probe: `POST /v1/admin/clips/commentary/notes?id=<clip>`, and `POST /v1/admin/clips/commentary/stand-in?cid=&takes=[…]` (the clip's own video stands in for a camera recording, to test the whole path). **Layouts** (same day, the author: picture in picture and split screen; migration 0086 `plays`, `style`): the record page's **How it looks** has two choices, kept per commentary (`styleOf`): while the clip plays, the clip alone (default) or **you in a corner** (the camera recording runs the whole session, so the page notes each time the clip starts playing, `plays`, and `camAt` finds his face for any stretch: a rounded white-edged box top left on the wide frame, clear of the headline card's first 3.8 s; inside the video's top right on the vertical, clear of the graphs, `hide`); while he talks, **full screen** (default) or **split** (the clip frozen where he stopped it, fitted over a blurred copy, beside him: left and right on the wide frame with his captions on his half, `CapR`; top and bottom on the vertical). **Make it again this way** remakes the video from the same recording (`POST /op/admin/clips/commentary/style`, `again=1`). The container takes `cam`, `hide` and `still` per piece (`partVideo`, `commentaryInputs`, `PIP`, `SPLIT_W`). The stand-in probe takes `&plays=[…]&style={…}`.
- **Commentary recorded the easy way** (2026-12-13, the author: he would rather read every line to his DJI Pocket 3 from his phone in one go and upload the file than sit at the computer stepping through the clip, and for sound alone record short blurbs one by one; `tests/commentary.test.ts` "one recording read straight through", renderer `tests/clip.test.ts` "a take recorded as sound only"). The commentary page's Record step offers **three ways** (remembered per browser): **On your camera** (the default), **Voice only**, and **Here, with the clip** (the recorder as before). On your camera: **`/admin/clips/<clip>/record/<id>/read`** (`renderReadLines`) is the lines, large, in order, for the phone; he records them straight through (a breath between; a stumbled line started again uses its last start) and uploads the file (MP4 or MOV from the camera, or a voice memo; `recordingType`) from the page in 20 MiB parts (`FILE_PART_BYTES`, through `/begin` and `/part/<n>`, then `/op/admin/clips/commentary/<id>/uploaded`, `finishFile`, which stores `plan` `{source: "file", seconds}`). Making the video, `renderCommentary` hears the whole recording (`hearRecording`, Whisper in 170 s stretches, at most `FILE_MAX_S` 1,800 s) and finds each line (`placeBeats`: its first and last words, three of five in order, forgiving a word heard wrong; a line's last start before the next line's first; a take padded and kept clear of the next words), then cuts as before; lines not found are left out and named on the page ("1 of 2 lines found. Line 2 was not found…", `missingWords`), and **Find the lines again** (`/op/admin/clips/commentary/find-again`, `forgetTakes`) finds them afresh after the notes are changed. Voice only: the page records the microphone continuously and notes each line's take (Record line N, Done with this line, any line again by tapping it), uploaded like the camera recorder; a recording whose type is `audio/*` (`isVoiceOnly`) is cut with every take **over the clip frozen where it stopped**, full frame and dimmed, his words as captions (the renderer's `audio_only` take, which needs `still`; the vertical freezes the tall cut). The corner box needs the in-page recorder (it knows where the clip stood); split and full screen work with an upload.
- **Commentary that argues, in both shapes** (2026-12-13, the author: notes that only report "just read as meh", he needs "passion and argumentation", something of value, note or opposition; and he asked whether there is a vertical option with a vertical split; `tests/commentary.test.ts` "notes that argue"). `NOTES_SYSTEM` now asks for **an argument, not a report**: one point the commentary makes (returned as `point` in `write_notes` and shown in the flash line), every beat answering the speaker with the fact that shows what is wrong, left out or really meant, the stakes and who pays, the other side's strongest reply once and answered, and his verdict at the end; facts only from the material, his judgement said as his; his own essays' positions (`notesPrompt` now gives related pieces' tops, `topOf`, an essay marked as his position) are his; beats two to four sentences, 70 words. The notes form has **Your take** (`take`, optional; "Have Claude write them again" builds the argument on it, `HIS TAKE` at the top of the prompt). **Both shapes were already made** (the tall cut stacks the frozen clip above him for split): the How it looks choices now draw a wide and a tall sketch each and say so, The video shows the wide and tall results side by side (`studioResult`'s `tall`), and a clip with no tall cut gets one made first (`cutVertical` in `renderCommentary`).
- **The commentary voice, from research, with the web behind it** (2026-12-13, the author asked whether the notes' structure was research based, for his lens to come through, and whether a subject the site lacks gets searched; `docs/commentary-voice.md` is the research and what each finding changes, `tests/commentary.test.ts` "notes with the web behind them"). `NOTES_SYSTEM` now describes **who he is on camera** (independent, investigates, cards on the table, holds every side to the same test, a McLuhan media lens: how it was said and staged, who controls the frame, what the coverage leaves out; the nearest channel he named is Moose on the Loose, less sarcastic than Society Unveiled) and two angles: **the issue** (answer the speaker, the stakes) or **the coverage** (the anchor's question: preface, presupposition, the answer it leans toward; interruptions; whose case is paraphrased or dismissed; what is left out; a manipulation technique named and shown: Roozenbeek 2022's five plus straw man and changing the subject); its rules come from the research: the point stated outright (O'Keefe 1997), the other side's strongest reply given and answered (O'Keefe 1999), a correction in the Debunking Handbook's order with the claim said once, one strong counter-point and no repetition (Chong & Druckman 2007), conviction where the evidence is strong (Karmarkar & Tormala 2010), on-topic humour only (Walter 2018), no irony as the carrier of a point (LaMarre 2009), no incivility (Mutz & Reeves 2005). The notes form has **What to go after** (Decide for me, The issue, The coverage; `angle`, `angleWords`). **The writer may search the web** (`callClaude`'s `webSearch`, `web_search_20260318`, up to `NOTES_SEARCHES` 5, a cent each, a paused turn resumed; primary sources first) and returns `point`, `angle` and `sources`; a source is kept only when the search returned its page (`notesMetaOf`), stored with the point in `clip_commentaries.notes_meta` (migration 0107) and shown above the notes (The point, Looked up on the web).
- **More angles, a tone, and a research report on request** (2026-12-13, the author: sometimes the attack is "the dynamic or conversation itself", it needs an edge to stand out, comedy is fine in some contexts (he named Kino Casino's petty roasts of bad-faith streamers), and thin subjects could use a research report; `tests/commentary.test.ts` "angles, tone and a research report"). A third angle, **the conversation** (dodges, pivots, non-answers, talking over, self-contradiction, a slip-up that shows something), beside the issue and the coverage; after each draft the writer offers two or three **other ways in** (`other_angles`, each with **Write it this way**, `pick` on `/op/admin/clips/commentary/rewrite`); a **Tone** choice, straight, edge (default) or roast (`toneOf`, kept in `notes_meta.tone`), every tone aimed at what people said and did, never looks, identity, family or health, and no crime or motive the material does not show; and when the material is thin even with the web, a **research recommendation** (`research`: the one question and why) with **Start the research report** (`/op/admin/clips/commentary/research`: a research conversation in Writing seeded by `notesResearchBrief`, remembered as `notes_meta.research.draftId` by `attachResearch`, opened again if pressed again); writing the notes again reads the report (`researchReport`, `RESEARCH REPORT` in the prompt). The trade-offs with the research are in `docs/commentary-voice.md`.
- **The news package** (2026-12-09, the author, after a BBC short: voiceover over pictures, the reporter's face, footage back under the voice; `clips/package.ts`, `site/pages/package.ts`, migration 0091, `tests/package.test.ts`): a package is a `clip_commentaries` row of `kind = 'package'` around a clip (its `script`, its `plan`), using the commentary's upload, unlisted addresses and renderer. **Make a news package** on a clip's Admin page: one Claude call (`SCRIPT_SYSTEM`, `write_script`) writes 150 to 280 words from the clip, the top of the piece it bears on (`topOf`, used nearly word for word) and its story file; he edits it on **`/admin/clips/<clip>/package/<id>`** and records it in one go, the script shown a paragraph at a time (`PACKAGE_JS` at `/package.js`; tap or space for the next). Finishing (`finishPackage`) files the commentary job, which `renderCommentary` hands to `renderPackage`: his recording through Whisper into sentences (`transcribeWhole`, `sentencesOf`), one Claude call plans what is seen under each (`SHOTS_SYSTEM`, `plan_shots`, checked by `parseShots`: whole sentences in order, every one once, his face first and last; footage from the clip and up to five other cut clips of its story, a moment in the clip's own seconds; receipt cards from the story file's statements, word for word; one to three soundbites of 4 to 30 s after the sentence that sets them up), and `packageParts` cuts his voice halfway through the pauses (`bounds`). The renderer's commentary request takes two new things: a part of kind `over` (the picture from the clip's own recording, clean, under his `voice`; on the vertical across a blurred copy) and a `card` on a take (the wash and a receipt card over his recording). Soundbites come from the clips' own cuts at `/clips/rec/<token>/clip/<id>.mp4|-v.mp4` (a package's token only). The result is a clip row of kind `package`, off the site until he puts it on. **First run** (9 December, with a stand-in: the Joly $831 million clip's own video as the recording): script 4.5 cents, whole package 10.7 cents, about 90 seconds; the plan used his face, footage from three clips, two receipt cards and two soundbites, wide and vertical both made (output clip `e4d06cb025eb4b76`, off the site). A stand-in shows its own burned captions under the package's (and, blown up by the vertical's face crop, across it); a camera recording has none. Probes: `POST /v1/admin/clips/package/stand-in?id=<clip>[&rec=<clip>]` (writes the script, stands a clip's video in for the recording, files the job), `GET /v1/admin/clips/package?cid=` (status, script, plan), `GET /v1/admin/clips/frames?cid=&at=2,20[&v=1]` (stills of any made commentary or package as base64 JPEGs; keep to five or so a call, the probe's file must stay under 1 MB).
- **Video essays** (2026-12-10, the author: clips are "mainly clipping", the missing piece is "connective tissue", "video essays really is where it's at", with himself at the front; `clips/essay.ts`, `site/pages/clips-essays.ts`, `tests/video-essay.test.ts`): a video essay is the news package made from a published piece rather than a clip: a `clip_commentaries` row of `kind = 'essay'`, `clip_id` `piece:<slug>`, its script the piece's top (`topOf`), read aloud word for word. **`/admin/clips/essays`** (the tab Video essays) lists pieces newest first with how many cut clips bear on each and whether it has a chart; **Make a video essay** (`POST /op/admin/clips/essay/new`, `startEssay`) opens the package's studio page for it (`/admin/clips/essays/<cid>`: Script, Record, The video). `renderPackage` handles it: footage from up to six cut clips whose `related` names the piece or whose story is its story file's (`essayFootageIds`), receipt cards from that file, and **graphs**: the piece's own chart (`graphsOfPiece`, its bars as written, the largest lit, at most six) offered to the shot planner as "CHARTS FOR GRAPHS", each shown once, full frame on the wash over his footage while he speaks (`show: "graph"`; the renderer's commentary part takes `graph`, drawn by `overlayEvents` in `graphBox`, larger when there are fewer bars). The result is a clip row of kind `essay` ("Video essay"), related to the piece, off the site until he puts it on.
- **Video essay ideas** (2026-12-13, the author: the Video essays page, a list of pieces each read out as its top, was "too much like a direct essay -> video essay pipeline … i wanted more like totally new ideas for video essays, that could be based on research, essays, clips, or any idea that surfaces on the site … rather than just like a 1:1"; `clips/essay-ideas.ts`, migration 0106 `essay_ideas`, `tests/essay-ideas.test.ts`): **Ideas** lead `/admin/clips/essays` (`ideasSection` in `site/pages/clips-essays.ts`). **Find ideas** files an `ideas` job: `ideaMaterial` lists the site with references (T theories with their claims, P the 45 newest essays and briefs with their point, R the 30 newest research reports with their TL;DR, F story files with open questions and shown contradictions, S the stories the clips ran on in the last two weeks with counts, best score and headlines, Q open questions, and every idea proposed before so none repeats), and one Claude call (`IDEAS_SYSTEM`, `propose_ideas`, about a minute and a half) proposes six to eight video essays that join things, zoom out, run a theory on the news, follow one thing through time or answer a question no piece answers, never one piece retold: a plain title, the question, the point in full sentences, why someone would watch, a shape (`SHAPES`), minutes, the references it draws on and what is still to find; `parseIdeas` keeps an idea only when it draws on two or more different things. Each card shows them, its draws as links, and Make this one, Keep, Set aside (folded, Put it back). **Make this one** (`startIdeaEssay`) writes the script from everything the idea draws on (`ideaSourceText`: the pieces' tops and charts, the theories' claims, the reports, the story files' statements, figures, dates and open questions, the clips' words; `IDEA_SCRIPT_SYSTEM`, about 150 words a minute, the package script's plain rules) and opens the studio as a `clip_commentaries` row of kind `essay` with clip_id `idea:<id>`. The video draws its footage, charts and cards from all of it (`essaySources` in `clips/essay.ts`, used by `renderPackage`: the stories' best clips and the pieces' related clips, eight at most; the pieces' charts, three at most; every story file's statements). The old way in, one piece's top read out, is folded under "Or read one piece out". Probes: `POST /v1/admin/clips/essay-ideas` (a batch now), `GET /v1/admin/clips/essay-ideas`.
- **Productions, the Studio's first page** (2026-12-21, the author: he wants original videos good enough to upload, and to "build everything we need so that it makes the whole process easier … so that it doesn't take 50 iterations to land on an actually good video"; he records the voice himself; `src/productions/productions.ts`, `site/pages/productions.ts`, `operator/routes/productions.ts`, migrations 0119 and 0120 (`video_productions`: an old studio table is called `productions`), `tests/productions.test.ts`). **`/admin/productions`** (the Studio's first tab, and where Studio opens) lists the videos being made; `/admin/productions/<slug>` is one video: the **rough cut** (its pictures in order under his voice, else at reading pace, looping), **Your voice** (each line recorded on its own, in the browser, so a shot lasts exactly as long as he takes to say it), and **Shots** (line, what is on screen, how it is made: You film it, Rendered here or Generated; pictures to choose from, Two more pictures, Use my own, Change it in words, Edit). **Motion is not bought here yet**: `readyFor` says what a shot still needs (a kept picture, a recorded line, one motion and one camera move in 45 words or fewer, an end frame where liquid moves, ten seconds at most, no lettering, which is rendered), and `motionCents` what it would cost (Kling 4.0 at 1080p on Cloudflare's catalog, 23.5 cents a second, two takes). The rules rest on research done the same day: stills settled before motion, first and last frames, one move a shot, and physics benchmarks in which liquids and contact are where video models fail most. **Pictures** are FLUX.2 klein 9B on Workers AI (`PICTURE_MODEL`, 1088×1920, about 1.7 cents, multipart), Cloudflare's own hosting, so no AI Gateway credit is needed; video models are other companies' and need prepaid credit. Every picture prompt carries the video's `look`. A picture is changed from a copy under 512 px, shrunk by the page. **A video is laid out from a plan** in `docs/productions/<slug>.json` (its frames beside it, read from GitHub): `POST /v1/admin/productions` with the plan as the body; laying it out again keeps the pictures, the recordings and any recorded line. Probes: `GET /v1/admin/productions[?slug=]`, `POST /v1/admin/productions/pictures?slug=&n=1,2&count=2[&job=1]`, `GET /v1/admin/productions/picture?id=`, `POST /v1/admin/productions/keep?ids=`. The first two: *The MSG company and the AI chips* and *Whey protein in hot coffee*. **Written down for later** (the author, same day): the site's own Claude calls still run on Opus 5.5; Opus 5.6 is out, not switched yet.
- **The original videos' look: made of the full stop** (2026-12-22, the author: "a more canopticon kind of style and system of video … sleek and professional", after the one-scene Stellantis timeline "is not a complete video"; `docs/productions/dots/`, its README is the style guide; awaiting his verdict): every object is built from one glossy dot, the logo's full stop; a dot counts for something where it can (one a million dollars, one a degree, asserted in code); the sentence is on screen whole and ends in a cobalt stop that opens into the next shot on two or three cuts a video; no two shots in a row alike, one bright shot, no amber, loops. Drawn on the CPU by a small C renderer (`dots.c`) staged from Python (`kit.py`), no model called. **Second pass, the same day** (the author: "a good look", "I don't know if we want the balls for everything", works well for whey, Stellantis "needs to be more straightforward"; one more pass on whey only, on compute, generated imagery later): the thing you can hold is drawn smooth and real by `cup.c` (a sphere-traced porcelain cup, coffee that ripples and mirrors, steam, a dark table) and what it is made of stays dots, now pearl beads (softbox highlight, light through the bead, cobalt edge); the bright shot stands on a white table with soft shadows; the pour has motion blur and the heat shot wavers. Samples: `whey.py` (38 s) and `stell.py` (18 s), silent, waiting for his voice; a shot's seconds are set to his recorded line. **Third pass, the same day** (the author: the cuts "make it seem cheap … what is the cut even for", it "peters out and doesn't really … conclude", the logo in a corner and a more uniform frame, "can't be … a coffee cup the entire time", more cinematic camera work): `whey3.py` is one take with no cuts, 59 seconds, twelve sentences: a low side view of the cup, a crane up as collagen goes in, a push into a whey lump until the camera is among its proteins (fold, heat past 65 degrees, charge, the bright pH table arriving as a flash, the chains sticking, the curd as ricotta, collagen's short pieces, whey cut the same way with its bitter pieces in red), a pull back out to a second cup cooling from 80 to 60 degrees with whey stirred in smooth, and a crane down to the opening frame, so it loops. Its facts follow the published piece (unfolds above about 65 °C; cool to about 60 °C first). Every shot wears one frame: the mark and wordmark top left, a stop for each sentence top right, labels on the sentence's margin, nothing that matters in the bottom sixth or the right-hand strip. The README's rules 4, 8 and 10 say so. **Fourth pass, the same day** (the author: it "doesn't really explain things clearly", some dissolves "still kind of looks like a cheap kind of cut", and it ended on a tip to mix it cooler when "the whole point" is "when are they gonna make … a way that is dissolvable … dissolvable whey protein powder would be like a revolution"; he had said this before and it "keeps getting lost"): `whey4.py`, 84 seconds, seventeen sentences sent to him before building: collagen and whey in the cup; a lump cut open (wet skin, dry powder inside, which happens in cold water too) and instant whey's coating, which fixes only that; one protein folded, then undone above about 65 degrees; charge, with the acid scale under the chains and its marker sliding from water to black coffee; the chains sticking into a curd (ricotta); collagen's short pieces and whey cut the same way, bitter; whey cooked first into particles (thicker); sugar bonded to the chain; a buffer moving the marker from 5 to 6; then that these are tested in factory drinks, no powder has a published test in hot black coffee, no company has announced one, the research's rough guess is 2027 to 2029, and a whey that disappears into hot coffee does not exist yet. The molecules are one space the camera travels through (no dissolves, no white scene); the way in passes through the lump and the way out through the coffee. **A video's sentences are checked against what its piece is for before anything is drawn** (README rule 0). Not yet joined to `/admin/productions`. **A second say on the tax return** (the same day, the author's idea after a Windscribe launch video for a product that does not exist; `docs/productions/dots/share.py`, about two and a half minutes, awaiting his verdict): a video from the proposal *Choose where your tax goes*. He first asked for a tour of an invented service, found the first lines "too far in the jokey kind of way" and chose to play it straight, as a proposal that asks why there is no second say; then rejected a closing line ("for now, the say is one X": "this whole summarizing at the end thing … I don't like that"), the clipped one-fact lines ("weird social media speak … video script"), and "mark one X" (he had to decode it). So: **the text is whole spoken sentences as he would say them, with no closing line**, shown on screen in parts (README rules 8 and 11). The look adds a Desk shot: a ballot, a tax return and an invented page ("Your directed share", marked "A concept, not a government form"; never the Government of Canada's or the CRA's wordmark, flag or layout) lying on a dark table, the year's spending as 547 beads (one a billion dollars: 53 interest, 105 transfers, 134 benefits, 17 other, 238 departments), ten areas drawn equal with a floor at 80 percent and 48 cobalt beads above it, 87 beads on the page (one ten dollars), and cards for Italy (8 in 1,000), Japan (7 beads, a million people each) and the experiment (52 and 68 of 100). The example split on the page is made up, and the ten areas are drawn equal because the proposal gives no figure for each. The spoken text says "about 47.5 billion" (20% of $237.6 billion).
- **Practice** (2026-12-10, the author: public speaking "is the key", a slow trajectory toward speaking his mind on camera; `practice/feedback.ts`, `practice/practice.ts`, `site/pages/practice.ts`, `tests/practice.test.ts`): an Admin place, **`/admin/practice`**, a ladder of four steps on any published piece: (1) read its top word for word, (2) speak from the first sentence of each paragraph, (3) speak from its skeleton (`build` moves, a few words each, `shorten`), (4) talk about one of its clips with no notes (`essayFootageIds`). `/admin/practice/<slug>?step=N` shows what to say, a camera recorder (`/practice.js`, uploading through the commentary's addresses) and that step's takes. A take is a `clip_commentaries` row of kind `practice` (`clip_id` `practice:<slug>`, `plan` {piece, step, clip, feedback}); finishing files a `practice` job (`scoreTake`, also reached through `renderCommentary`): Whisper hears it (`transcribeWhole` on its unlisted recording) and code measures it, no model (`feedbackOf`): words a minute, pauses of 1.5 s or more, filler words by kind (`fillersIn`: "like" only after and/so/but/just/was/um; "kind of" and "sort of" not after a/the/this…), at step 1 the share of the text said in order with the runs left out and added (`alignWords`, a longest common subsequence), at steps 2 and 3 how much of each paragraph or step was covered (`pointsSaid`: a quarter of its carrying words, plurals folded, counts as reached; about 13% is the floor from shared words alone), and each take against the one before at that step (`compared`). Takes are kept; the index lists every take with its numbers.
- **The studio** (2026-12-09, the author: commentary "should actually be built like a SaaS system … user friendly and well designed like an app, not like a makeshift cobbled together sort of addon"; `site/pages/studio.ts`, `site/pages/studio-css.ts` in the stylesheet): the commentary and news package pages share one frame: where he is (Clips / the clip / Commentary), the title and its status with a dot, the next action as one button, the steps in order (`stepsOf`: done, now, to do; Commentary: What to say, How it looks, Record, The video; package: Script, Record, The package), each step its own numbered panel (`studioPanel`), and the made video played in place (`studioResult`, from the unlisted out.mp4). Commentary's notes are edited beside the clip: a player with a timeline of the pauses (click a mark to jump there, click the track to seek, a playhead), each pause a card with **Move here** (to the player's time), **Play** and **Remove**, and **Add a pause at the player's time**; without script the seconds fields still work. The layout choices are cards with small sketches of the frame. Fields are styled (`.st-input`, `.st-text`) and `:root` now says `color-scheme: light`, so a light page on a dark device no longer draws dark fields; `.st-panel [hidden]` hides buttons the `.btn` display had kept visible.
