# What Canopticon is

**Work in progress. Nothing here is decided, and nothing is to be built from it until Chris says so.** It is written down so the question does not have to be started from nothing each time it comes back. Entries are dated; the later one wins.

## 25 December 2026

Asked who the one other person would be, Chris said it is "more like just, open for people to sign up and make their own account", as "a editor or publisher or just a member", and that "we're not there yet". Then, on the weekly email: "it's better for people to become members rather than just subscribe to some, weekly email, which I don't even think I want to do anymore because I can't really stand by yet the content". And on where it has to get to: "it kind of does need to be set up almost like a system that's automated, but with a high bar for quality."

**Suggested back to him, and not decided:** start with members, before writers and editors. A free account follows a name (a company, a politician, a town), keeps what it finds and makes a card; those exist in his own Admin already. Being told when a followed name gets money or comes up in the House takes the place of the weekly email, because it does not wait on anything being written. Payments, quotes and alerts can run by themselves since code can check them against the record; a piece that makes a point needs a person to approve it. One thing automated at a time.

**He said go ahead to the first step**, the payments search with no account, and it is live at `/paid`. "That's just one tool, right? So we could think of other tools that we could build into it … some searchable databases", and "stuff that nobody else is doing", by matching one with another.

## 24 December 2026

Chris said to start on this: "I guess start the platform idea. I'm a little hesitant, but we might as well go for it." **What is built so far** is the first version of the chat-based Admin, for him alone.

**His idea, in his words.** "Opening it up so people can create a user account, and for now, so they could actually like post on the site. So this will force us to make the admin panel better, really kind of work on the chatbot CMS idea, bring it BYOK" (each person brings their own AI key); "develop the research as a kind of product"; "open it up for maybe just donations, free accounts. Maybe there is a paid account, I don't know yet"; "it sort of could be like a Substack type platform too, or like a research and development platform." He thinks this may be what was missing: "that might be why I find there's something missing in bringing the whole thing together." And building for users "is going to change the direction of the design and development that we do", the clipper included.

**What was suggested back to him** (suggestions, not decisions): aim at checked research and publishing more than at Substack; each person publishes in a space of their own, not into his publication; own key by default, with the cheap parts free and donations; clips last, since cutting video is the costly part. In order: the chat-based Admin with his own key, used only by him; one invited writer; the research tools; free accounts; clips.

**What he settled on, later the same evening.** Separate spaces for each person was my suggestion, and he saw the problem with it: that is "more like Substack than what I was proposing, which is that they come on board Canopticon." Then: "I do like the idea of the system too, and they could launch their own thing. Maybe that's both. Maybe they could do either." So the plan is one set of tools with two places to publish:

1. **Write for Canopticon.** A piece goes in the shared Library under the writer's name, held to the same checks, and waits for his approval at first.
2. **Launch your own.** The same Admin, research tools and checks, with the person's own name, look and address. They run it and answer for it.

The first comes first: it needs accounts, bylines and an approval step, where the second needs separate sites, designs, addresses and rules for what people can put up. He said "Go ahead" to starting with the chat-based Admin, used only by him, with every new row belonging to a writer and a publication from the start. **Built that night:** `/admin/chat`, which changes what the site shows and writes a piece with him (`docs/areas/admin.md`). Not decided: when a trusted writer could publish without approval, what a paid account would offer, and what the thing is called.

**The mock.** Admin as one conversation. It opens on one box, "What do you want to do?", with what is waiting for him under it. He asks for a change in plain words; it answers with the old and new of each change and a picture of the page as it would look; nothing is live until he presses Publish. The cost of each request is shown, and runs on his own key. The present sections of Admin stay in the menu.

**Helping their own site, a third way in** (later that night, thinking aloud, nothing decided). Chris: "the main thing is actually not … trying to build our platform … That's, like, kind of like a byproduct." As a site owner, "it'd be really great if there was another site that could kind of complement mine", so Canopticon could "be that also for their stuff … they could run some content through Canopticon to help their Substack or their website", by linking, or with something automatic, since the posting to social accounts already exists. What the site already has for it: embeds of charts, tables and clips that carry a link; the claim check; clips and record cards; posting through Buffer. What it would need: reading a writer's own feed so their new posts are picked up without work, and links that send readers and search credit to their site.

## 23 December 2026

The question came up again while the Records desk was being built. Chris: "it doesn't have a clear purpose, or it's not even clear what it is. Like, I guess it's kind of a publication, but I don't really necessarily want it to be a publication"; "it has to have vision. Like it has to be something." And: "I can't quite rest at just having it as a content creation. Like at least it should be a content creation engine or something like that", "usable by other people too."

**The story.** The name comes from the panopticon: a prison where one hidden watcher sees every cell and no one in a cell can see the watcher. Canopticon is the view from the cell, looking back at the tower. The tower is anything that shapes people without being seen: where public money goes, how a story is framed, a habit of the brain, a claim nobody tested. Chris: "I do think that that's kind of like a good angle for it, which is more of like in the story and the conceptual angle too."

**What it could be as something other people use.** A place where anyone can look up what their government said and what it paid, and make something from it. Most of the machinery exists for Chris alone: the clipper finds the moment in the House, the Records desk finds the payment, the card and the clip turn either into something to post. Three sizes were put to him:

1. Search and share: anyone searches federal records and House video and makes a card or a clip. Free, with limits.
2. Watch: an account that follows a name, a company or a topic and says when it comes up in the House or gets money.
3. Open a file: one page that gathers everything on a story (timeline, records, clips, how it was covered).

His answer: "it's kind of there", "mark it as like, work in progress. I don't think we're going to get anywhere anytime soon."

**His first idea of it.** "When we first started building this … I was thinking it was a research and development platform, because like we could build an actual research kind of agent type thing. I still think that's a good idea. But it's obviously a little bit far out … that just seems like part of it."

**What he keeps coming back to.** The parts do not hold together: "it's all just fragmented and there's no coherence across"; in Admin "there's a lot of stuff going on. I feel like everything should just be kind of one thing." Video is where he thinks it comes together ("everything will be a video"; "the video to me is the most important, because it can get that attention"). The tax proposal with its demo is his example of the other thing it can do: research and ideas that build something, "an interesting thing that we could build a campaign around."

**Known limits on a public version.** Searching the records is cheap; cutting video is the costly part. Clips from the House and Senate can never be charged for (standing rule 10).

**Earlier words for it**, all his: "an extension of my attention"; a probe; "a banner or concept more than a person"; "the architecture of understanding"; an independent research publication (the public description now in use).
