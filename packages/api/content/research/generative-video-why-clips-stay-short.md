---
id: generative-video-why-clips-stay-short
title: "Generative Video, December 2026: Why Clips Stay Short, Where the Field Stands, and What Has to Change"
kind: "Research"
topic: "AI-directed development"
date: "2026-12-03"
shelf: ""
listed_in_library: true
source_file: "uploads/generative-video-why-clips-stay-short.md"
---

# Generative Video, December 2026: Why Clips Stay Short, Where the Field Stands, and What Has to Change

*Written with Claude's Research mode, 3 December 2026.*

The single-generation cap is set mainly by drift and memory: models are trained on clips of roughly 5 to 15 seconds and degrade when pushed past that horizon. The second factor is the quadratic cost of attention over video tokens. The third is a pricing decision that keeps a superlinear compute cost inside a linear per-second price. GPU and power scarcity is real at OpenAI, but it explains how many clips a lab can serve better than how long each clip can be. One more fact corrects a common impression: the cap did move. The longest single-pass commercial clips went from about 10 seconds in late 2025 to 30 seconds in the second half of 2026 (Kling 4.0, Seedance 2.5, Wan 3.0).\[1\]\[2\]\[3\]

## TL;DR

- **The cap moved, but slowly.** Kling went from 10 s (Dec 2025) to 15 s (Feb 2026) to 30 s (Oct 2026). Seedance went from 15 s to 30 s (July 2026), and Wan from 15 s to 30 s (Aug 2026). Google's Veo 3.1 stayed at 8 s per pass, and its extension chains reach about 148 s. OpenAI shut Sora down in 2026: the app closed April 26 and the API September 24.
- **Ranked causes.** (1) Error accumulation and short training horizons: confirmed by many papers. (2) Quadratic attention over tokens: confirmed mechanism, with worked numbers below. (3) Economics and pricing: confirmed by OpenAI statements and price sheets. (4) Quality bar and benchmarks: plausible. (5) Training data: plausible, thinly evidenced. (6) Audio: plausible, no published cost split. (7) GPU and power scarcity as the length limit: weak.
- **Trajectory.** Research systems already sustain one to four minutes: Self-Forcing++ reaches 4 min 15 s, Genie 3 holds "several minutes", and Mixture of Contexts handles minute-scale multi-shot scenes at about 180k tokens. Products sit at 30 s single-pass and 40 s to 148 s with extension, and Kling lists a 2-minute extension as "coming soon". My evidence-based range for a commercial 60-second single generation at 720p to 1080p is mid-2027 to mid-2028.

## Part 1. Why clip length is capped

### 1.1 The facts: maximum length by model, with dates

| Model | Date | Max single generation | With extension or storyboard |
|---|---|---|---|
| OpenAI Sora (1) | Dec 9, 2024 | 20 s at 1080p (Plus 10 s, Pro 20 s) | Remix, storyboard\[4\] |
| OpenAI Sora 2 | Sep 30, 2025 | about 10 s at launch | —\[5\] |
| Sora 2 update | Oct 16, 2025 | 15 s all users | 25 s Pro (web, Storyboard)\[5\]\[6\] |
| Sora API | Mar 12, 2026 | 20 s clips | —\[7\] |
| Sora shutdown | Mar 24, 2026 announced | App closed Apr 26; API closed Sep 24, 2026 | —\[8\]\[9\] |
| Google Veo 3.1 | Oct 15, 2025 | 4, 6 or 8 s, up to 4K | +7 s per step, 20 steps, about 148 s total at 720p\[10\]\[11\] |
| Gemini Omni 1.1 Flash | Aug 27, 2026 | 10 s | 40 s extension using 10 s of video context\[12\]\[13\] |
| Gemini Omni 1.2 Flash | Nov 5, 2026 | 15 s | Extension, interpolation\[14\]\[15\] |
| Kling 2.6 | Dec 3, 2025 | 10 s with native audio | —\[16\] |
| Kling 3.0 / 3.0 Omni | Feb 4, 2026 | 3–15 s, up to 6 shots per clip | —\[17\]\[18\] |
| Kling 4.0 Flash | Sep 28, 2026 | 3–20 s, 720p | —\[19\] |
| Kling 4.0 | Oct 15, 2026 | 3–30 s, up to 4K, 10 keyframes | 2-minute extension listed "coming soon"\[2\] |
| Seedance 1.0 → 1.5 → 2.0 | Jun 2025 → late 2025 → Feb 2026 | 5–10 s → 12 s → 4–15 s | Extension in 2.0\[20\]\[21\] |
| Seedance 2.5 | Jul 2026 | 4–30 s | —\[3\]\[22\] |
| Wan 2.1 (open) | Feb 2025 | about 5 s (81 frames at 16 fps) | —\[23\]\[24\] |
| Wan 2.7 | 2026 | 15 s | —\[25\] |
| Wan 3.0 (closed) | Beta Aug 6, GA Aug 24, 2026 | 2–30 s | Extension\[25\]\[26\] |
| Runway Gen-4.5 | Dec 1, 2025 | 2–10 s, 720p | Chaining\[27\]\[28\] |
| LTX-2 (open) | Weights Jan 2026 | up to 20 s, 4K, 50 fps (Fast mode) | —\[29\]\[30\] |
| MiniMax H3 (open) | Jul 2026 | 4–15 s | Extendable\[22\] |

The impression that the cap has not moved in a year holds for Google's per-pass length: Veo 3.1 has been 8 s since October 2025.\[11\] It does not hold for the Chinese labs. Kuaishou, ByteDance and Alibaba each doubled their cap during 2026, and each reached 30 s.

### 1.2 What "extend", "scene extension", "storyboard" and multi-shot actually do

- **Extension and continuation.** These condition a new generation on the last frames or seconds of the previous clip. Veo 3.1 adds 7 s per step up to 20 steps at 720p. Gemini Omni 1.1 Flash conditions on 10 s of prior video to make 40 s extensions.\[13\]\[31\] Each step is a separate generation that sees only a short window of the past.
- **Storyboard.** Sora 2's Storyboard let Pro users assign prompts to time segments of one 25 s generation. Kling 3.0 Omni's "AI Director" puts up to six shots, each with its own duration and framing, inside one 15 s clip.\[18\]\[32\] This is single-pass generation with internal cuts.
- **Keyframes and references.** Kling 4.0 accepts 10 keyframes and 15 references per clip.\[2\] Keyframes pin the model at fixed points, which turns part of long generation into interpolation.

**What is lost when chaining.** The research literature names the failure modes consistently. The Mixture of Contexts paper (Cai et al., Stanford and ByteDance Seed, [arXiv 2508.21058](https://arxiv.org/abs/2508.21058), Aug 2025, rev. Dec 2025) states that autoregressive frameworks "often grapple with error accumulation". It also says methods that compress history into keyframes or fixed states "rely on lossy compression of the contexts", so "compressed summaries lose detail".\[33\] In practice this shows up as:
- identity drift (faces and costumes change);
- colour and exposure drift;
- motion discontinuity at seams;
- scene amnesia, where content that leaves the frame is gone when the camera returns.

Veo's extension window shows the structure plainly. Each 7 s step sees only the tail of the previous clip, so anything outside that tail must be re-inferred.

### 1.3 Explanation 1: attention cost over video tokens (confirmed mechanism)

**How tokens are made.** A video VAE compresses pixels in time and space, then the transformer groups latent cells into patches. Wan 2.1 (Alibaba, [arXiv 2503.20314](https://arxiv.org/abs/2503.20314)) compresses 4×8×8 (time × height × width) into 16 latent channels, then patchifies 1×2×2.\[34\]\[35\] Each token therefore covers 4 frames × 16 × 16 pixels.\[36\] The Wan report gives the training consequence directly: "Extended sequence lengths (typically 81 frames for 1280×720 video) substantially reduce training throughput."\[34\]

**Worked numbers, Wan 2.1 style (4×8×8 VAE, 2×2 patch):**

- Latent frames = 1 + (frames − 1)/4. For 81 frames: 1 + 80/4 = 21.\[37\]
- 480p (832×480), 5 s at 16 fps: 21 × (480/16) × (832/16) = 21 × 30 × 52 = **32,760 tokens**, about 6,550 tokens per second.\[38\]
- 720p (1280×720), 5 s at 16 fps: 21 × 45 × 80 = **75,600 tokens**, about 15,100 tokens per second.
- 720p, 60 s at 16 fps: frames = 961, latent frames = 241, tokens = 241 × 3,600 = **867,600 tokens**.
- Attention token pairs scale with the square. Going from 5 s to 60 s multiplies tokens by 867,600 / 75,600 ≈ 11.5 and attention pairs by 11.5² ≈ **132**.
- At 24 fps instead of 16 fps, tokens per second rise by 1.5× and attention cost by 2.25×.

**What better VAEs change.** Wan 2.2's TI2V-5B VAE compresses 4×16×16, so with 2×2 patchify each token covers 4×32×32 pixels.\[39\] A 5 s, 121-frame 720p clip (1280×704) becomes 31 × 22 × 40 = **27,280 tokens**, which is 4× fewer than the older VAE would produce for the same clip.\[36\]\[40\] Since attention cost scales with the square, that is 16× less attention compute. Tokenizer compression is the largest single lever on length.

**A commercial token rate.** Google's documentation says Gemini Omni Flash produces 720p video at **5,792 output tokens per second**.\[41\] Launch coverage lists Omni 1.2 video output at **$12.00 per million tokens**.\[42\] Check: 5,792 × $12 / 1,000,000 = **$0.0695 per second**, which matches Google's published $0.07 per second for 720p.\[14\] Google prices video by token, as LLMs are priced, and the token rate per second is fixed.

**What sparse attention buys.** Mixture of Contexts reports that a 480p, 1-minute video reaches "nearly 200k" tokens in a video DiT. Its learned sparse routing "prunes over 85% of token pairs and reduces the attention FLOPs budget by up to 7×, yielding a measured 2.2× end-to-end generation speedup on minute-scale scenes (≈180k tokens)". The baseline it builds on, Long-Context Tuning, uses scenes of "up to eight shots (≈8s, ∼2.3×10⁴ tokens each)" with dense attention, so its cost scales with (8 × shot length)².\[33\]

**Verdict:** confirmed as a mechanism. Doubling duration more than doubles compute. Sparse and windowed attention, plus higher-compression VAEs, already cut the penalty by roughly an order of magnitude. That is why compute alone does not explain a 10 s cap, though it does explain why each doubling is costly.

### 1.4 Explanation 2: inference cost and economics (confirmed, partly a pricing choice)

**Measured GPU time per generated second (open models, published figures):**

| Model | Hardware | Setting | Published time | GPU-seconds per video second |
|---|---|---|---|---|
| Wan 2.1 T2V-1.3B | 1× RTX 4090 | 480p, 5 s | "about 4 minutes" | 240 / 5 = **48**\[24\] |
| Wan 2.2 TI2V-5B | 1× RTX 4090 | 720p, 24 fps, 5 s | "under 9 minutes" | ≤ 540 / 5 = **≤108**\[36\]\[43\] |
| MAGI-1 24B | 24× H100 | real-time streaming | output keeps pace with playback | 24 × 1 = **about 24 H100-s**\[44\] |
| Self-Forcing | 1× H100 | 17 FPS, sub-second latency | real time | about **0.94** at 16 fps playback\[45\] |
| LTX-Video | 1× H100 | 768×512, 24 fps, 5 s | "in just 2 seconds" | 2 / 5 = **0.4**\[46\] |
| HunyuanVideo | H800/H20 | 720p, 129 frames | 60 GB peak memory; no time published | —\[47\] |

These figures span more than two orders of magnitude. Distilled, few-step and causal models (Self-Forcing, LTX-Video) run at or faster than playback. Large bidirectional models take minutes per clip.

**Prices per generated second (December 2026):**

| Model | Price | Notes |
|---|---|---|
| Veo 3.1 Standard | $0.40/s (720p/1080p), $0.60/s (4K); silent $0.20/s | Gemini API\[11\]\[31\] |
| Veo 3.1 Fast | $0.10 / $0.12 / $0.30 per s | —\[48\] |
| Veo 3.1 Lite | $0.05 / $0.08 per s | —\[48\] |
| Gemini Omni 1.2 Flash | $0.07/s at 720p, 30% below Omni 1.1 | GA Nov 5, 2026\[49\] |
| Wan 3.0 | $0.05/s (480p), $0.10/s (720p) list | Alibaba\[22\] |
| Runway Gen-4.5 | 12 credits per second | about 52 s of video on the $15 Standard plan\[50\]\[51\] |
| Kling 4.0 | $12.60/min = $0.21/s | Artificial Analysis listing\[52\] |
| Seedance 2.5 | $34.12/min = $0.57/s | Artificial Analysis listing\[52\]\[53\] |
| MAGI-2 | $4.80/min = $0.08/s | Artificial Analysis listing\[52\]\[53\] |

**Worked cost of one minute today.** At these list prices, one minute costs:
- Omni 1.2: 60 × $0.07 = $4.20.
- MAGI-2: $4.80.\[52\]
- Kling 4.0: $12.60.\[52\]
- Seedance 2.5: $34.12.\[52\]

A full 148 s Veo 3.1 extension chain costs 148 × $0.40 = $59.20 at Standard, or 148 × $0.10 = $14.80 at Fast 720p. Google does not state how extension seconds are billed, so these assume the base rate.\[41\] A minute of video is affordable at list price. The price is linear in seconds, but the attention compute behind a single pass is superlinear.

**Sora's economics, primary statements.** On Oct 30, 2025, Bill Peebles, head of Sora, wrote: "the economics are currently completely unsustainable. we thought 30 free gens/day would be more than enough, but clearly we were wrong!" The next day he added: "video models really are expensive!"\[54\] He also wrote, "Eventually we will need to bring the free gens down to accommodate growth (we won't have enough [GPUs] to do it otherwise!)".\[55\] The March 24, 2026 shutdown notice gave no reason, as TechCrunch and Variety both observed.\[9\]\[56\]\[57\] An OpenAI spokesperson said: "As we focus and compute demand grows, the Sora research team continues to focus on world simulation research to advance robotics."\[58\]

**Third-party cost estimates (secondary, flag accordingly):**
- Forbes (Nov 10, 2025) reported that a 10-second Sora video "costs OpenAI approximately $1.3, according to analyst Deepak Mathivanan of Cantor Fitzgerald", or $0.13 per second. SemiAnalysis analyst AJ Kourabi said the figure "seems reasonable".
- Daily burn estimates range from about $1 million to about $15 million. The low end is Wall Street Journal reporting (March 2026) that "Sora was losing roughly a million dollars a day, according to a person familiar with the matter". The high end is a Forbes estimate (Nov 10, 2025) of "around $15 million per day", modelled on 11.3 million videos a day; OpenAI declined to comment. The wide spread shows that nobody outside OpenAI knows the real figure.
- TechCrunch (Mar 24, 2026), citing Appfigures, put lifetime in-app revenue at "about $2.1 million". Downloads fell from 3,332,200 in November 2025 to 1,128,700 in February 2026.

Compare that $0.13 per second estimate with Sora 2's $0.10 per second API price: if the estimate is right, the product sold below its marginal cost.\[59\]

**Kling shows the other side.** Kuaishou reported Kling AI revenue of over RMB 650 million in Q1 2026 (up more than 300% year over year) and an ARR of about $500 million in March 2026. Its Aug 19, 2026 results release reported over RMB 850 million in Q2 2026 (up more than 200%). The same release shows Kuaishou's group gross margin falling from 55.7% to 51.6% year over year in Q2 2026. Q1 commentary attributed the decline partly to bandwidth and server costs.\[60\] The company does not break out Kling's own margin. Kling is the only scaled video generator with disclosed revenue, and it is the one that doubled its cap twice in 2026.

**Is the cap a price point?** The evidence says partly yes:
- Sora tied length to subscription tier: 15 s for everyone, 25 s for $200-per-month Pro.\[5\]
- Google sells Veo in three quality tiers at an 8× price spread for the same 8 s.\[61\]
- Google Cloud described the jump from 10 s to 15 s in Omni 1.2 as answering "a top user request", while cutting price 30%.\[62\]

**Verdict:** confirmed that cost shapes caps. It is plausible but unproven that providers set caps to keep per-clip compute bounded inside linear per-second prices. No provider has published its gross margin on video.

### 1.5 Explanation 3: training data and training length (plausible, thin direct evidence)

- The Wan report says long sequences "substantially reduce training throughput" and describes staged training: low resolution and short clips first, then longer and higher resolution.\[34\] The open Wan 2.1 release trains and generates at 81 frames.\[63\]
- Self-Forcing++ (Cui et al., UCLA and ByteDance, [arXiv 2510.02283](https://arxiv.org/abs/2510.02283), Oct 2025) states that the baseline Self-Forcing "restricts the training duration to the first T frames (typically ∼5 seconds)". It also says autoregressive models are "typically by distilling from short-horizon bidirectional teachers".\[64\]\[65\]
- The 2026 literature keeps returning to "train short, test long". Titles include "Train short, inference long" ([arXiv 2602.14027](https://arxiv.org/abs/2602.14027)) and "Rolling sink: Bridging limited-horizon training and open-ended testing" ([arXiv 2602.07775](https://arxiv.org/abs/2602.07775)). A dataset paper, "MEV: A Multi-Event Video Dataset for Long-Take Generation" ([arXiv 2610.38241](https://arxiv.org/abs/2610.38241)), exists because long single-take training data is scarce.\[66\]\[67\]\[68\]

I found no public length histogram for a frontier lab's training set, and no primary study of long-video caption quality. Film and online video are built from shots that average about 4 s (see 1.9), so long continuous takes are a small share of available footage. That inference is plausible but has not been measured for training sets.

**Verdict:** plausible and consistent with the papers. Direct measurements of training-length distributions are not public.

### 1.6 Explanation 4: error accumulation and drift (strongest evidence)

**Mechanism.** Autoregressive or chained generation conditions on its own outputs. At training time the model saw clean ground-truth context, so small errors at inference push it into states it never learned to correct. This is exposure bias.\[45\] Self-Forcing++ says quality "rapidly deteriorates" beyond the training horizon. Its fix trains the student on its own long rollouts so it learns "to recover from degraded states".\[64\]\[69\]

**Methods and demonstrated lengths:**

| Approach | Source | Demonstrated length |
|---|---|---|
| Diffusion Forcing, Rolling Diffusion | NeurIPS 2024 and others | Noise-injected history makes models robust to compounding error\[33\] |
| CausVid, Self-Forcing | 2024–2025 | Real time, 17 FPS on one H100; trained on about 5 s\[45\] |
| Self-Forcing++ | [arXiv 2510.02283](https://arxiv.org/abs/2510.02283), Oct 2025 | High quality to 100 s; rollouts up to 4 min 15 s, "99.9% of the maximum span supported by our base model's position embedding"\[64\]\[70\] |
| FramePack, history guidance | 2025 | Compress past frames into fixed context; lossy\[33\] |
| Test-time training (TTT) | 2025, "One-minute video generation with test-time training" | 1 minute\[71\] |
| Mixture of Contexts | [arXiv 2508.21058](https://arxiv.org/abs/2508.21058) | Minute-scale multi-shot scenes, about 180k tokens\[33\] |
| MAGI-1 | [arXiv 2505.13211](https://arxiv.org/abs/2505.13211), Sand.ai | Chunk-wise autoregressive, streaming\[44\]\[67\] |
| LoL | [arXiv 2601.16914](https://arxiv.org/abs/2601.16914), Jan 2026 | Titled "scaling video generation to hour"\[72\] |
| Genie 3 | Google DeepMind, Aug 5, 2025 | Interactive 720p at 24 fps, "consistent for several minutes, with visual memory extending as far back as one minute ago"\[73\]\[74\] |
| SANA-WM (NVIDIA) | May 2026, cited secondarily | 2.6B open world model "natively trained for 60-second video generation"\[75\] |
| Matrix-Game 3.0 (Skywork) | [arXiv 2604.08995](https://arxiv.org/abs/2604.08995), Apr 2026 | Real-time streaming world model with long-horizon memory\[76\] |

The Self-Forcing++ result locates the wall precisely. The rollout stopped at the base model's positional-embedding span, which is an architectural limit, while compute was still available.\[70\] Genie 3's figure locates the memory limit: minutes of play, one minute of recall.\[73\]

**Verdict:** confirmed. This is the main reason a lab cannot just raise the cap. A 60 s output that drifts in identity or forgets the room is worse than four clean 15 s shots.

### 1.7 Explanation 5: the quality bar and evaluation (plausible)

- Leaderboards rate short clips. Artificial Analysis's AA-Video-T2V v2.1 ranks models by blind pairwise preference and does not score duration.\[52\] MAGI-2 ranks #2 in Physics there but #7 overall because "audio and dialogue hold it to #7".\[53\] The current gate is audio, physics and anatomy.
- VBench and VBench++ are the standard short-clip suites, and long-video papers still evaluate on them. Wan 2.1 scored 86.22% on VBench at release.\[77\]
- One secondary review of Kling 2.6 reported good temporal consistency "for clips under seven seconds".\[78\] That is a single hands-on test, so treat it as anecdote.

**Verdict:** plausible. Labs compete on rankings that reward short-clip quality, so length gets fewer resources than fidelity. I found no paper that quantifies quality against duration across commercial models.

### 1.8 Explanation 6: compute, data centres, power and GPU supply (weak as the length limit)

**Evidence for:**
- Peebles' "we won't have enough [GPUs]" (Oct 2025).\[55\]\[59\]
- OpenAI's "compute demand grows" statement at shutdown (Mar 2026).\[58\]
- Reporting that freed compute went to coding and enterprise products (Engadget, The Decoder; secondary).\[8\]
- A secondary report that OpenAI's DevDay 2026 panel cited "extreme resource demands" (unverified secondary blog).\[79\]
- Sora's rate limits: 30 free generations a day and 100 for Pro (Oct 2025).\[54\]\[80\]

**Evidence against:**
- The three labs that reached 30 s single-pass first are Kuaishou, ByteDance and Alibaba. All three operate under US export controls on top-end GPUs. If GPU supply set the length cap, they should have been last.
- Google sells Veo extension chains up to 148 s and published per-second pricing with no free API tier. Throttling shows up in daily quotas and in which tiers get access. Clip length is not where it appears.
- MAGI-1 streams in real time on 24 H100s, and LTX-Video runs faster than real time on one H100.\[44\]\[46\] Hardware is enough to produce long outputs.

**Verdict:** GPU scarcity limits volume. OpenAI's case shows it can kill a product. It does not explain why a single clip stops at 10, 15 or 30 s. I found no executive statement from Google, Kuaishou, ByteDance, Alibaba, Runway, MiniMax, Luma, Pika, Lightricks or Black Forest Labs tying clip length to GPU supply. Statements linking power or data-centre capacity to video length specifically: none found.

### 1.9 Explanation 7: product and market fit (supported)

- **Shot length.** The Cornell Chronicle (Mar 9, 2010), reporting James Cutting's study in Psychological Science, said shots ran "about five seconds long" in silent films, rose "up to 10 seconds in the early sound era", and "now average about four seconds". Cutting's 2016 study of 210 films, as summarised by Stephen Follows, puts it at 10.5 s for 1930–1955 and 4.3 s for 1990–2015. Follows' own larger dataset gives 10.3 s in the 1950s and 4.1 s in the 2020s. Action films average 3.5 s, and dramas about 5 s.
- **What this means.** A 15 s single generation already holds three to four average modern shots. Kling 3.0's six-shots-in-15-seconds feature is this logic in product form.
- **Workflow.** Runway, Google Flow, Kling's AI Director and LTX Desktop are all editors or storyboard tools.\[81\] Generate shots, then cut them together: that is the intended workflow.
- **Usage data.** No provider has published the distribution of requested clip lengths. Runway's guidance that longer durations help with "multiple sequential actions" implies users default shorter.\[50\]

**Verdict:** supported. The market for a single continuous minute is smaller than the market for good 4 s to 15 s shots.

### 1.10 Explanation 8: native audio (plausible, cost split unpublished)

- Veo 3.1 Standard costs $0.40 per second with audio and $0.20 silent.\[11\] Google charges a 2× premium for joint audio. That is a price, and it does not reveal cost.
- LTX-2 splits its 19B parameters into 14B video and 5B audio, so audio is about 26% of parameters.\[82\]
- Audio adds a second token stream that must stay in sync. Lip-sync errors are glaring, which raises the quality bar per second. MAGI-2's ranking shows audio is now a separate axis of competition.

**Verdict:** plausible that audio raised per-second cost and slowed length growth in 2025–2026. No lab has published the cost split.

### 1.11 Ranking

| Rank | Explanation | Status | Key evidence |
|---|---|---|---|
| 1 | Error accumulation, short training horizon, memory | Confirmed | Self-Forcing++, MoC, Genie 3 one-minute memory |
| 2 | Quadratic attention over tokens | Confirmed mechanism | Worked token math; MoC 7× FLOPs cut; VAE 4× token cut |
| 3 | Economics and pricing | Confirmed (cost); plausible (cap as price point) | Peebles quotes; per-second prices; Kling revenue |
| 4 | Quality bar and benchmarks | Plausible | AA rankings on short clips; audio gating |
| 5 | Product and market fit | Supported | Shot-length data; storyboard workflows |
| 6 | Training data length and captions | Plausible, thin | Wan throughput note; dataset papers |
| 7 | Native audio | Plausible, thin | 2× audio price premium; parameter split |
| 8 | GPU, power, data-centre scarcity as the length cap | Weak | Chinese labs lead length under export controls |

## Part 2. Where everything is now (December 1, 2026)

### 2.1 Comparison table

| Player | Latest model (date) | Max res | Max single clip | Audio | Open weights | Price/s (list) |
|---|---|---|---|---|---|---|
| OpenAI | Sora 2 discontinued (app Apr 26; API Sep 24, 2026) | 1080p | 25 s (Pro, at end) | Yes | No | Was $0.10 (Sora 2)\[7\]\[9\] |
| Google | Gemini Omni 1.2 Flash (Nov 5, 2026); Veo 3.1 (Oct 15, 2025) | 4K (Veo; Omni via upscale) | 15 s (Omni); 8 s (Veo) | Yes | No | $0.07 (Omni 720p); $0.05–0.60 (Veo)\[10\]\[49\] |
| Kuaishou | Kling 4.0 (Oct 15, 2026) | 4K | 30 s | Stereo | No | about $0.21\[2\]\[52\] |
| ByteDance | Seedance 2.5 (Jul 2026); 2.5 Flash (Nov 2026) | 1080p (2.5); 4K (2.0) | 30 s | Yes | No | about $0.57 (2.5); $0.15 (Flash)\[22\]\[52\] |
| Alibaba | Wan 3.0 (Aug 24, 2026) | 1080p | 30 s | Yes | No (last open: Wan 2.2, Apache 2.0) | $0.05–0.20\[26\]\[83\] |
| Runway | Gen-4.5 (Dec 1, 2025) | 720p (4K upscale) | 10 s | Reported | No | 12 credits\[84\] |
| MiniMax | H3 (Jul 2026), H3 Max (Aug 2026) | 768p (open) | 15 s, extendable | Yes | Yes, with carve-outs | $0.08 (H3)\[22\]\[52\]\[83\] |
| Sand.ai | MAGI-2 (Nov 2026), 480B params | — | — | Yes | Not stated | $0.08\[52\]\[53\] |
| Lightricks | LTX-2 (Jan 2026), 2.3 (Mar 2026), 2.5 (Aug 2026) | 4K, 50 fps | 20 s | Yes | Yes | $0.13 (2.5 Fast API)\[30\]\[52\] |
| Black Forest Labs | FLUX 3 (Jul 2026), FLUX 3 Max (Oct 2026) | — | — | Yes | No | $0.24 / $0.145\[52\] |
| xAI (listed as SpaceXAI) | Grok Imagine Video 1.5 (May 2026) | — | — | Yes | No | $0.25\[52\] |
| HeyGen | Video 1 (Oct 2026) | — | — | Yes | No | $0.04\[52\] |
| Pika | Pika H3 Flex (Oct 2026) | — | — | Yes | Yes (Hugging Face) | $0.035\[52\] |
| Video Rebirth | Hyperflow H3 (Sep 2026) | — | — | Yes | Yes | Coming soon\[52\] |
| Utopai Studios | Utopai X (Sep 2026) | — | — | Yes | No | No API\[52\] |
| Skywork | SkyReels V4 (Mar 2026) | — | — | Yes | — | $0.35\[52\] |
| PixVerse | V6 (Mar 2026), V6 Max (Oct 2026) | — | 15 s | Yes | No | about $0.10–0.12\[52\] |
| Vidu | Q3 Pro (Jan 2026) | — | — | Yes | No | $0.12\[52\] |

Prices per second for BFL, xAI, HeyGen, Pika, Skywork, PixVerse and Vidu are converted from Artificial Analysis per-minute listings (price per minute ÷ 60). Dashes mean the figure was not verified in this research pass.

### 2.2 Notes on the major players

- **OpenAI.** Sora 2 launched Sep 30, 2025 as a social app with synced audio.\[9\] Disney announced a $1 billion investment and a licence for 200+ characters on Dec 11, 2025.\[85\] OpenAI announced the shutdown on Mar 24, 2026, and Disney said it respected "OpenAI's decision to exit the video generation business".\[57\]\[58\] A Wikipedia line claiming a "Sora 3" relaunch on December 1, 2026 is unsourced.\[9\] An iMini check on Nov 27, 2026 found no official Sora 3 page.\[9\]\[86\] Treat it as unverified.
- **Google.** Video moved from the Veo brand into the Gemini Omni "any-to-any" family. Omni Flash was shown at I/O on May 19, 2026, reached the API on Jun 30, went GA as 1.1 on Aug 27, and released 1.2 on Nov 5.\[15\]\[87\] Google's docs now steer developers to Omni by default and keep Veo 3.1 for 4K, scene extension and first/last-frame control.\[10\]\[41\] Flow is the creative front end, and Genie 3 is the world-model line: Project Genie opened to US AI Ultra subscribers in January 2026.\[75\]
- **Kuaishou Kling.** Kling is the commercial leader by disclosed revenue: about $500 million ARR in March 2026.\[88\] Kling 4.0 added 10 keyframes, 15 references, 4K and stereo audio, with 10-bit HDR and the 2-minute extension announced but not yet shipped at launch.\[89\]
- **ByteDance Seedance.** Seedance 2.0 (Feb 2026) drew cease-and-desist letters from Disney and Paramount and a public condemnation from the MPA. Seedance 2.5 doubled length to 30 s.\[3\]\[22\]\[90\]
- **Alibaba Wan.** The open line stops at Wan 2.2 (Apache 2.0, July 2025). Wan 2.5 through 3.0 are hosted only.\[91\] Alibaba's own caveat on Wan 3.0: "audio texture and on-screen text rendering accuracy are improving but not yet where we want them."\[26\]
- **Runway.** Gen-4.5 led the Artificial Analysis text-to-video board at release (1,247 Elo, Nov 30, 2025)\[28\] and has not been replaced by a numbered successor in the sources I checked. One review site claimed Gen-4.5 makes 40 s clips; Runway's own specs and API say 2–10 s, so treat the 40 s claim as wrong.\[50\]\[92\] Aleph (video editing), Act-Two (performance capture) and Runway's world-model work were not re-verified for this report.
- **Lightricks LTX.** This is the main open line for local use. LTX-2 runs on a 24 GB RTX 4090, and LTX Desktop (Mar 2026) is a free local non-linear editor.\[30\]\[93\]

**Players not re-verified in this pass.** These are listed with their last confirmed state as of late 2025, and should be checked before citing:
- Luma (Ray3, Sep 2025);
- Midjourney (V1 video, Jun 2025, 5 s clips extendable to about 21 s);
- Adobe Firefly Video;
- Moonvalley Marey (licensed-data model, 2025);
- Meta (Movie Gen research, Oct 2024: 16 s at 16 fps; Vibes feed, Sep 2025);
- Tencent HunyuanVideo (open; 60 GB peak for 720p, 129 frames);\[94\]
- Genmo Mochi 1 (open, Oct 2024);
- Stability, Higgsfield, Hedra, Synthesia, Decart, Odyssey (Starchild-1, described by Odyssey as "the first ever real-time multimodal world model") and Dynamics Lab.\[75\]

Krea now hosts third-party models (Runway Gen-4.5, Gemini Omni Flash) rather than leading with its own.

### 2.3 Newcomers and new approaches (last 6–12 months)

- **Open weights near the top of the board.** On the Artificial Analysis text-to-video board, MiniMax H3 (768p) ranks #3 and Hyperflow H3 (Video Rebirth) #4. Pika's H3 Flex is open as well.\[52\] In mid-2025 the open models trailed the closed ones by a wide margin.
- **Very large models.** Sand.ai's MAGI-2 has 480B parameters and debuted #1 in image-to-video on Nov 25–26, 2026, statistically tied with Seedance 2.5 at one-seventh the price.\[53\]\[95\]
- **Avatar companies building general models.** HeyGen Video 1 (Oct 2026) ranks #9 on text-to-video\[52\] and leads the silent text-to-video board.\[52\]
- **Real-time and interactive models.**
  - Self-Forcing: 17 FPS on one H100.\[45\]
  - MAGI-1 streaming.\[44\]
  - Genie 3: 720p at 24 fps.\[73\]
  - Matrix-Game 3.0 (Skywork).\[76\]
  - NVIDIA SANA-WM (60 s).\[75\]
  - Odyssey Starchild-1.\[75\]

### 2.4 Running locally on a 24 GB card

| Model | Fits 24 GB? | Clip length | Published speed |
|---|---|---|---|
| LTX-2 / 2.3 | Yes; fp8 variant about 20 GB of weights | up to 20 s (Fast mode); 4K at 50 fps | 4K 10 s in about 5 min on RTX 4090 (secondary)\[29\]\[96\] |
| Wan 2.2 TI2V-5B | Yes, with offload | 5 s, 720p, 24 fps | under 9 min\[36\]\[40\] |
| Wan 2.1 T2V-1.3B | Yes (8.19 GB) | 5 s, 480p | about 4 min\[24\] |
| MAGI-1 4.5B | Yes ("at least 24GB") | chunked streaming | —\[97\] |
| Wan 2.2 A14B | No (80 GB on one GPU) | 5 s, 720p | —\[36\]\[98\] |
| HunyuanVideo | No at 720p (60 GB peak) | 129 frames | —\[94\] |

ComfyUI is the standard workflow tool, with LTX and Wan custom nodes. Wan 3.0 is reachable there only through paid Partner Nodes.\[83\] LTX Desktop is the turnkey option. Community quantizations such as WanGP run Wan on 6 GB and up, at some cost to quality.\[36\]

### 2.5 Independent rankings

**Artificial Analysis, AA-Video-T2V v2.1 (with audio), fetched Dec 1, 2026.** The Elo scale is anchored at Kling 3.0 1080p Pro = 1000.\[52\]

| Rank | Model | Elo | Released | Price/min |
|---|---|---|---|---|
| 1 | Wan 3.0 | 1175 | Aug 2026 | $12.00\[52\]\[99\] |
| 2 | Utopai X | 1174 | Sep 2026 | No API\[52\] |
| 3 | MiniMax H3 (768p), open | 1165 | Jul 2026 | $4.80\[52\] |
| 4 | Hyperflow H3, open | 1158 | Sep 2026 | —\[52\] |
| 5 | Seedance 2.5 | 1155 | Jul 2026 | $34.12\[52\] |
| 6 | Gemini Omni Flash 1.2 | 1152 | Nov 2026 | $6.26\[52\] |
| 8 | MAGI-2 | 1151 | Nov 2026 | $4.80\[52\] |
| 11 | Kling 4.0 | 1145 | Oct 2026 | $12.60\[52\] |
| 30 | Veo 3.1 | 965 | Jan 2026 | $24.00\[52\] |

**What the rankings show:**
- The top 10 sit within about 25 Elo of each other, with overlapping confidence intervals.\[52\] In practice they are tied.
- Price does not track quality. Veo 3.1 is among the most expensive at $24 per minute and ranks 30th. MiniMax H3 is open and costs $4.80 per minute, and it ranks 3rd.\[52\]
- Chinese labs hold most of the top ten.
- LMArena's video board was not re-verified here. An aggregator (llm-stats, Nov 2026) shows Kling v3 leading its own arena, which illustrates that different arenas disagree.\[100\]

## Part 3. Trajectory

### 3.1 Strongest long-form examples that exist

| System | Type | Length | Cost / coherence |
|---|---|---|---|
| Self-Forcing++ | Research, autoregressive | High quality to 100 s; up to 4 min 15 s | Stops at the positional-embedding limit\[64\]\[70\] |
| Mixture of Contexts | Research, multi-shot | Minute-scale, about 180k tokens | 7× fewer attention FLOPs; 2.2× faster than dense\[33\] |
| TTT one-minute | Research | 60 s | —\[71\] |
| Genie 3 | Interactive world model | Several minutes, real time | 1-minute visual memory; limited preview\[73\]\[74\] |
| SANA-WM (NVIDIA) | Open world model | 60 s native training | Secondary citation\[75\] |
| Veo 3.1 extension | Product | about 148 s at 720p | $14.80–$59.20; seams at 7 s steps\[31\] |
| Kling 4.0 | Product | 30 s single pass; 2 min extension announced | about $6.30 per 30 s\[2\] |

### 3.2 What has to change

1. **Memory over minutes.** Learned retrieval (MoC), state or memory tokens (VideoSSM, MemFlow, Memory Forcing) and world-model memory (Genie 3) need to move from 1 minute of recall to the full clip.\[72\]\[101\]
2. **Positional encoding.** Self-Forcing++ hit 99.9% of its position-embedding span.\[70\] Longer native spans are a design change and can be made without new hardware.
3. **Tokenization.** Each 2× gain in spatiotemporal compression cuts dense attention cost 4×. Wan 2.2 already moved from 4×8×8 to 4×16×16.\[36\]
4. **Train on long rollouts.** Self-Forcing++ shows that training a model on its own long outputs fixes drift without needing long real videos.\[69\]
5. **Price structure.** Per-token pricing (Omni) makes long clips billable at a predictable rate. Whether that holds once attention cost grows superlinearly depends on sparse attention being in production.

### 3.3 Estimate range

The demonstrated numbers are 30 s single-pass in products (Oct 2026), 40 s to 148 s with extension, 60 s or more in research, and a vendor-announced 2-minute extension. The single-pass cap has doubled roughly every 8 months at Kling: 10 s in Dec 2025, 15 s in Feb 2026, 30 s in Oct 2026.\[2\]\[16\]\[102\] From that I estimate a commercial 60-second single generation at 720p–1080p with audio between mid-2027 and mid-2028.

What would move it earlier:
- sparse or retrieval attention in a production model;
- a 2× better video tokenizer;
- Kling shipping its 2-minute extension with stable identity.

What would move it later:
- audio and lip-sync quality remaining the main competitive axis;
- providers continuing to price per second while compute grows superlinearly;
- benchmarks that continue to score only short clips.

## Part 4. Threads to pull for CANOPTICON

1. **The token-length cost law.** Tokens per second are fixed by the tokenizer: about 15,100 per second for Wan 2.1 at 720p and 16 fps, and 5,792 per second for Gemini Omni Flash. Dense attention cost then rises with the square of duration: 12× the length is about 132× the attention compute. Prices rise linearly; Omni charges $12 per million tokens, or $0.07 per second. The gap between a quadratic cost and a linear price is a citable, checkable claim.
2. **The cap behaves like a price tier.** Sora gave 15 s to everyone and 25 s to Pro.\[5\] Veo sells the same 8 s at an 8× price spread. Omni 1.2 bought 15 s with a 30% price cut. Length is sold as a feature tier.
3. **One-reel parallel.** Early film was bounded by the reel: about 1,000 feet, roughly 10–15 minutes of film. Editing (continuity cutting) is what made longer narrative possible. Today's 15 s to 30 s clip is a "reel" whose limit is memory. The Kling AI Director and Sora Storyboard are generative continuity editing.
4. **McLuhan framing.** The generated shot is the unit of the medium, and modern editing has already shrunk that unit to about 4 s. A tetrad for the generated clip:
   - It enhances visualisation of any described image.
   - It obsolesces stock footage and the location shoot.
   - It retrieves the silent-era single-take "actuality".
   - It reverses into an editing problem once clips are cheap.
   
   The short clip is a "hot" medium: high definition, low viewer participation. The edit supplies the participation, which makes the editor's role the figure and the model the ground.
5. **Information-level view.** Rich prompts with references, keyframes and storyboards instruct the model. Thin prompts leave it to discover. Kling 4.0's 10 keyframes and 15 references turn long generation into constrained interpolation, so length grows with the amount of instruction supplied.
6. **Export controls and length.** The three labs that reached 30 s first (Kuaishou, ByteDance, Alibaba) operate under US GPU export restrictions. OpenAI, with the largest compute commitments, exited. This is evidence that video length is bounded by algorithms and business model more than by chip supply.
7. **The supply chain angle.** Volume of generation, rather than length, is what is bounded by HBM memory capacity, advanced packaging and data-centre power. Peebles' "we won't have enough [GPUs]" was about free daily generations. A story on video's share of inference capacity, as OpenAI redirected Sora compute to coding, is well grounded. A story claiming chips cap clip length is not.

## Caveats

- Several 2026 specs come from third-party API hosts and review sites that relay vendor release notes. Primary vendor pages were not fetched for every model.
- Sora cost figures are analyst estimates. OpenAI never disclosed them.
- Artificial Analysis rankings change weekly. The table reflects the page as fetched on Dec 1, 2026.
- GPU-time figures are from open models. Closed-model compute per second is unpublished.

## Breakdown

**Core idea:** Memory.

**Formula:** Attention cost ∝ (seconds × tokens per second)², while price ∝ seconds. Tokens per second = (fps / temporal compression) × (height × width) / (spatial compression × patch)².

**One-minute spoken version:**

Generated video clips are short because the models forget. They are trained on clips of about five to fifteen seconds. When they run longer, small errors feed back into the next frames, and faces, colours and rooms drift. The second cost is arithmetic. A model turns each second of video into thousands of tokens, about fifteen thousand per second at 720p for a standard open model, and the attention step compares every token with every other one. Twelve times the length means about a hundred and thirty times the attention work. Companies sell video by the second, so long clips cost them more than they earn. GPU shortage is real at OpenAI, which closed Sora in 2026, but the labs that reached thirty seconds first were Chinese labs working under chip export limits. The ceiling did move: ten seconds a year ago, thirty seconds now at Kling, ByteDance and Alibaba. Research models already hold one to four minutes. A commercial one-minute single generation is likely between mid-2027 and mid-2028, once memory and sparse attention reach production.

## Sources

1. [What Is the Kling 3.0 API? Features, Pricing & How to Use It](https://aijourn.com/what-is-the-kling-3-0-api-features-pricing-how-to-use-it/)
2. [Kling 4.0 Is Out: 30-Second Video, 15 References](https://cellcog.ai/blog/kling-4-0/)
3. [Seedance 2.0 Review: Features, Limits & Status](https://magichour.ai/blog/seedance-20-review)
4. [OpenAI releases Sora](https://techcrunch.com/?p=2927823)
5. [OpenAI just gave Sora 2 two big upgrades – including longer videos for free users](https://techradar.com/ai-platforms-assistants/openai/openai-just-gave-sora-2-two-big-upgrades-including-longer-videos-for-free-users)
6. [OpenAI Sora: Storyboards & Video Guide](https://sales-mind.ai/en/blog/post/openai-sora-video-platform-storyboard-functionality)
7. [Sora Pricing 2026: Shut Down, Final Costs and Alternatives](https://aibusinessweekly.net/p/sora-pricing)
8. [Why Did Sora Shut Down? The Full Timeline (2026)](https://kenerateai.com/blogs/why-did-sora-shut-down)
9. [Sora (text-to-video model)](https://en.wikipedia.org/wiki/Sora_%28text-to-video_model%29)
10. [Google Veo 3.1: API Pricing & Specs](https://vidirect.org/models/veo-3-1)
11. [Veo 3.1: Pricing, Free Access and Real Clips (2026) · Voyager](https://voyager.so/resources/models/veo-3-1)
12. [Gemini Omni 1.1 Flash: what's new in Google's GA video model](https://apidog.com/blog/gemini-omni-1-1-flash/)
13. [Gemini Omni Flash: Google's AI Video Generation Model (2026)](https://explainx.ai/blog/gemini-omni-flash-video-generation-google-2026)
14. [Google Cloud Launches Gemini Omni 1.2 Flash For Business Video - Dataconomy](https://dataconomy.com/2026/11/19/google-cloud-launches-gemini-omni-12-flash-for-business/)
15. [Gemini Omni: What It Is, Pricing, and How to Get Access (2026)](https://geotoolbox.ai/blog/gemini-omni)
16. [Kling 2.6: Features, Pricing & Kling 3.0 Upgrade](https://www.therundown.ai/tools/kling-2-6)
17. [Kling 3.0 Guide: Prompting Tips and Use Cases](https://morphic.com/resources/how-to/kling-3.0-guide)
18. [Kling 3.0 Review: Features, Quality and How to Use It](https://overchat.ai/ai-hub/kling-3-0)
19. [Kling 4.0 vs Flash: Every Official Spec Before October](https://www.atlascloud.ai/blog/tips/kling-4-flash-vs-full)
20. [Seedance 2.0 Review: Features, Prompts, and Alternatives in 2026](https://pixverse.ai/en/blog/seedance-2-0-review-prompts-and-use-cases)
21. [What is Seedance 2.0? ByteDance's AI Video Model Explained](https://getimg.ai/blog/what-is-seedance-2-bytedance-ai-video-model)
22. [Wan 3.0 Review: Specs, Pricing, Access & Reality Check](https://kingy.ai/blog/wan-3-0-analysis/)
23. [Wan 2.1](https://aiwiki.ai/wiki/wan_2_1)
24. [GitHub - Wan-Video/Wan2.1: Wan: Open and Advanced Large-Scale Video Generative Models](https://github.com/Wan-Video/Wan2.1)
25. [Wan 3.0 API Is Live on VideoGenAPI: 30-Second Video With Audio](https://videogenapi.com/blog/wan-3-api-launch)
26. [Wan 3.0 Explained: Features, Specs, Open Weights and Price](https://www.cinemadrop.com/blog/wan-3-0)
27. [Runway Gen-4.5 Explained (2026) - Beginners in AI](https://beginnersinai.org/runway-gen-4-5-explained/)
28. [Runway Gen-4.5 Review (2026): Top AI Video & New Features](https://www.toolworthy.ai/tool/runway-gen-4-5)
29. [LTX on X: "How to Generate 20-Second AI Videos Locally"](https://x.com/ltx_model/status/2048760678677131666)
30. [LTX (text-to-video model)](https://en.wikipedia.org/wiki/LTX_%28text-to-video_model%29)
31. [Google Veo 3 Pricing 2026: Is It Free? Plans and API Cost](https://framesurfer.com/blogs/veo-3-pricing)
32. [Sora 2 Pro Storyboard: Complete Guide to Scene-by-Scene Video Planning](https://www.cliprise.app/learn/guides/model-guides/sora-2-pro-storyboard-complete-guide)
33. https://arxiv.org/pdf/2508.21058
34. [Wan: Open and Advanced Large-Scale Video Generative Models](https://arxiv.org/html/2503.20314v2)
35. [Wan: Open and Advanced Large-Scale Video Generative Models](https://arxiv.org/pdf/2503.20314)
36. [Wan 3.0 VRAM Requirements: Why 80GB Isn't Enough (2026)](https://www.atlascloud.ai/blog/tips/wan-3.0-vram-requirements)
37. [Which Pretraining Paradigm Better Serves Spatial Intelligence? An Empirical Comparison of Vision-Language and Video Generation Models](https://arxiv.org/pdf/2605.28132)
38. [How AI Generates Video: Inside Sora and Wan2.1 on a Real GPU](https://pub.towardsai.net/how-ai-generates-video-inside-sora-and-wan2-1-on-a-real-gpu-1377cce7d39c?gi=5eeb83bdd08c)
39. [Free Wan 2.2 AI Video Generator Online 2026](https://wan2-2.app/)
40. [Wan2.2 TI2V 5B: Open AI Video Generator, Run It Free](https://cnaps.ai/blog/wan2-2-ti2v-5b)
41. [Google Veo 3 Pricing: Cost Per Second and Per 8-Second Clip](https://www.layer3labs.io/guides/veo-3-pricing)
42. [What Is Gemini Omni 1.2 Flash? Specs, Pricing & Video Guide](https://kie.ai/blog/what-is-gemini-omni-1-2-flash)
43. [Wan 2.2 TI2V-5B on RTX 4090: 720p Text/Image-to-Video in ComfyUI](https://smeltcore.com/recipes/wan-2-2-ti2v-5b-on-rtx-4090-720p-text-image-to-video-in-comfyui/)
44. [Magi-1: Autoregressive Video Generation at Scale](https://arxiv.org/html/2505.13211v1)
45. https://arxiv.org/pdf/2506.08009
46. [LTX-Video: Realtime Video Latent Diffusion](https://arxiv.org/abs/2501.00103)
47. [HunyuanVideo README, Hugging Face](https://huggingface.co/api/resolve-cache/models/tencent/HunyuanVideo/b9ab2f4e7b8d0891f45c962e7798c2c7fd4fa065/README.md?download=true&etag=%226b22744f5db6f66db566e2fb1a00dbee3213fb6c%22)
48. [Veo 3.1 API Pricing: Cost per Second for Standard, Fast and Lite](https://benchlm.ai/media-pricing/veo)
49. [Gemini Omni 1.2 Flash: Overview and Guide to Google’s Updated Video Model - INCRYPTED](https://incrypted.com/en/gemini-omni-1-2-flash-overview-and-guide/)
50. [Runway Gen-4.5 Review 2026: A Mature AI Video Platform for Creative Production](https://www.aitrainingjobs.it/runway-gen-4-5-review-2026-a-mature-ai-video-platform-for-creative-production/)
51. [Runway pricing in 2026: plans, credits and seconds of video per plan](https://camclo3d.com/blog/runway-pricing)
52. [AA-Video-T2V v2.1 Leaderboard - Top AI Video Models | Artificial Analysis](https://artificialanalysis.ai/video/leaderboard/text-to-video)
53. [Artificial Analysis on X: "In Text to Video, MAGI-2 brings strong physics and visual craft, but audio and dialogue hold it to #7 From a text prompt alone on AA-Video-T2V v2.1, MAGI-2 climbs 14 places over MAGI-2 Preview and ranks #2 in Physics, #3 in Human Anatomy and Complex Composition, and #4 i…](https://x.com/ArtificialAnlys/status/2125759753066627446)
54. [Bill Peebles on X: "we are launching the ability to buy extra gens in sora today. we are doing this for two main reasons: first, we have been quite amazed by how much our power users want to use sora, and the economics are currently completely unsustainable. we thought 30 free gens/day would be mo…](https://x.com/billpeeb/status/1984011952155455596?amp=)
55. [OpenAI Is Reportedly Burning a Ludicrous Amount of Cash on Sora](https://futurism.com/artificial-intelligence/openai-burning-cash-ai-video-slop-sora)
56. [OpenAI’s Sora was the creepiest app on your phone -- now it's shutting down](https://techcrunch.com/2026/03/24/openais-sora-was-the-creepiest-app-on-your-phone-now-its-shutting-down/)
57. [OpenAI Will Shut Down Sora Video App; Disney Drops Plans for $1 Billion Investment](https://variety.com/2026/digital/news/openai-shutting-down-sora-video-disney-1236698277/)
58. [OpenAI is shutting down its Sora video app just months after launch](https://www.cnn.com/2026/03/24/tech/openai-sora-video-app-shutting-down)
59. [OpenAI Sora 2 Update: Users to Pay for Extra Video Generation](https://editorialge.com/openai-sora-2-video-generation-pricing-update/)
60. [Kuaishou (Trans): Bullish on Kling outlook; shareholder yield lifted to 4% this year](https://longbridge.com/en/dolphin/post/41169667)
61. [Veo 3.1 pricing (2026): API rates, Flow credits & cost](https://magichour.ai/blog/veo-3-pricing)
62. [Google Cloud launches Gemini Omni 1.2 Flash for video](https://itbrief.asia/story/google-cloud-launches-gemini-omni-1-2-flash-for-video)
63. [README.md · Wan-AI/Wan2.1-T2V-1.3B at a0ef82e07dc9e9782af857cf3073f3966ca6d2bb](https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B/blob/a0ef82e07dc9e9782af857cf3073f3966ca6d2bb/README.md)
64. [Self-Forcing++: Towards Minute-Scale High-Quality Video Generation](https://arxiv.org/pdf/2510.02283)
65. [Self-Forcing++: Towards Minute-Scale High-Quality Video Generation](https://www.semanticscholar.org/paper/Self-Forcing++:-Towards-Minute-Scale-High-Quality-Cui-Wu/792ff877a38a72a6b647639c85dd4a30e7ffe795)
66. [MEV: A Multi-Event Video Dataset for Long-Take Generation](https://arxiv.org/pdf/2610.38241)
67. [Echo-Forcing: A Scene Memory Framework for Interactive Long Video Generation](https://arxiv.org/pdf/2605.16003)
68. [FreqForcing: Autoregressive Long Video Generation via Spectral Self-Anchoring](https://arxiv.org/pdf/2607.27110)
69. [(PDF) Self-Forcing++: Towards Minute-Scale High-Quality Video Generation](https://www.researchgate.net/publication/396142576_Self-Forcing_Towards_Minute-Scale_High-Quality_Video_Generation)
70. [GitHub - justincui03/Self-Forcing-Plus-Plus: Official Repo for Self-Forcing++ High Quality Long Video Generation · GitHub](https://github.com/justincui03/Self-Forcing-Plus-Plus)
71. [LongVie 2: Multimodal Controllable Ultra-Long Video World Model](https://arxiv.org/pdf/2512.13604)
72. [RAVEN: Real-time Autoregressive Video Extrapolation with Consistency-model GRPO](https://arxiv.org/pdf/2605.15190)
73. [Genie 3: A new frontier for world models — Google DeepMind](https://deepmind.google/blog/genie-3-a-new-frontier-for-world-models/)
74. [Genie 3 - A New Frontier for World Models (Overview) · Instavar](https://instavar.com/research/ai-video/genie-3-a-new-frontier-for-world-models)
75. [Dream machine -- the next creative economy](https://arxiv.org/pdf/2606.26114)
76. [Matrix-Game 3.0: Real-Time and Streaming Interactive World Model with Long-Horizon Memory](https://arxiv.org/pdf/2604.08995)
77. [Wan2.1 Review — Alibaba's Apache 2.0 Open-Source Video Model That Beat Sora on VBench — ChatForest](https://chatforest.com/reviews/wan-2-1-alibaba-open-source-ai-video-generation/)
78. [Kling 3.0 vs Kling 2.6: What Changed and When to Upgrade](https://www.cliprise.app/learn/comparisons/models/kling-3-0-vs-kling-2-6-upgrade-comparison)
79. [Open AI News](https://blog.mean.ceo/open-ai-news-december-2026/)
80. [OpenAI to bill users for extra Sora AI videos - Connected to India News I Singapore l UAE l UK l USA l NRI](https://www.connectedtoindia.com/openai-to-bill-users-for-extra-sora-ai-videos/)
81. [LTX-2.3: Open AI Video Generator with Synced Audio & 4K Output](https://www.scriptbyai.com/video-generation-model-ltx/)
82. [What Is LTX-2 19b? Lightricks' Fast AI Video Generation Model](https://www.mindstudio.ai/blog/what-is-ltx-2-19b-lightricks-video)
83. [Wan 3.0: Release Date, Open Weights, Free Access, vs H3](https://iimagined.ai/blog/wan-3-0-release-open-weights)
84. [Runway Gen-4.5 Video AI — Specs & Private Access](https://venice.ai/models/runway-gen4-5)
85. [What Happened to Sora? OpenAI Shuts Down Its AI Video App (2026)](https://pasqualepillitteri.it/en/news/4453/what-happened-to-sora-openai-shutdown)
86. [Sora 3 Guide: Current Status, Alternatives, and AI Video ...](https://imini.com/blogs/sora3-guide)
87. [Gemini Omni Flash Review: Google's AI Video Model Tested (2026)](https://www.buildfastwithai.com/blogs/gemini-omni-flash-review-google-ai-video-model-2026)
88. [Kuaishou Technology (HKG:1024) Q1 2026 Earnings Call Transcript & Audio](https://stockanalysis.com/quote/hkg/1024/transcripts/616926-q1-2026/)
89. [Kling 4.0: 30s AI Video, 4K HDR & 10 Keyframes (2026)](https://aiera.blog/kling-4-0-new-features-creators-guide/)
90. [Seedance 2.0](https://en.wikipedia.org/wiki/Seedance_2.0)
91. [Is Wan 3.0 Open Source? Weights Checked (Nov 2026)](https://kenerateai.com/blogs/is-wan-3-0-open-source)
92. [Runway Gen-4.5 Review: The Creative Professional's Choice - Review](https://findaivideo.com/reviews/runway-gen-4-creative-professional-review-2026)
93. [LTX-2: The Open Source 4K AI Video Model That Changes Eve...](https://studio.aifilms.ai/blog/ltx-2-open-source-ai-video-model)
94. [GitHub - Tencent-Hunyuan/HunyuanVideo: HunyuanVideo: A Systematic Framework For Large Video Generation Model · GitHub](https://github.com/Tencent-Hunyuan/HunyuanVideo)
95. [Sand.ai’s MAGI-2 Tops Video AI Rankings At One-seventh The Cost - Dataconomy](https://dataconomy.com/2026/11/26/sandais-magi-2-tops-video-ai-rankings-at-one-seventh-the/)
96. [LTX-2.3: The Free Open-Source AI Video Model That Runs on Your Own GPU](https://www.stevenvideo.com/blog/ltx-2-open-source-ai-video-guide)
97. [GitHub - SandAI-org/MAGI-1: MAGI-1: Autoregressive Video Generation at Scale · GitHub](https://github.com/SandAI-org/MAGI-1)
98. [Alibaba launches Wan2.2, its improved open-source video generation model](https://the-decoder.com/alibaba-launches-wan2-2-its-improved-open-source-video-generation-model/)
99. [AA-Video-T2V v2.1 Leaderboard](https://artificialanalysis.ai/embed/text-to-video-leaderboard/leaderboard/text-to-video)
100. [Best AI for Video Creation in 2026 — Ranked by Blind Human Votes](https://llm-stats.com/leaderboards/best-ai-for-video-creation)
101. [History Forcing: Distilling History-Dependent Continuations for Long-Horizon Video World Models](https://arxiv.org/pdf/2611.02782)
102. [Kling 3.0 Release: Full Feature Guide & What's New](https://gaga.art/blog/kling-3-0/)
