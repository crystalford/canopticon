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

*Written with Claude's Research mode, 3 December 2026. Sources are named in the text. This copy came without its list of links; the arXiv papers are linked, each checked against arXiv's record.*

The single-generation cap is set mainly by drift and memory: models are trained on clips of roughly 5 to 15 seconds and degrade when pushed past that horizon. The second factor is the quadratic cost of attention over video tokens. The third is a pricing decision that keeps a superlinear compute cost inside a linear per-second price. GPU and power scarcity is real at OpenAI, but it explains how many clips a lab can serve better than how long each clip can be. One more fact corrects a common impression: the cap did move. The longest single-pass commercial clips went from about 10 seconds in late 2025 to 30 seconds in the second half of 2026 (Kling 4.0, Seedance 2.5, Wan 3.0).

## TL;DR

- **The cap moved, but slowly.** Kling went from 10 s (Dec 2025) to 15 s (Feb 2026) to 30 s (Oct 2026). Seedance went from 15 s to 30 s (July 2026), and Wan from 15 s to 30 s (Aug 2026). Google's Veo 3.1 stayed at 8 s per pass, and its extension chains reach about 148 s. OpenAI shut Sora down in 2026: the app closed April 26 and the API September 24.
- **Ranked causes.** (1) Error accumulation and short training horizons: confirmed by many papers. (2) Quadratic attention over tokens: confirmed mechanism, with worked numbers below. (3) Economics and pricing: confirmed by OpenAI statements and price sheets. (4) Quality bar and benchmarks: plausible. (5) Training data: plausible, thinly evidenced. (6) Audio: plausible, no published cost split. (7) GPU and power scarcity as the length limit: weak.
- **Trajectory.** Research systems already sustain one to four minutes: Self-Forcing++ reaches 4 min 15 s, Genie 3 holds "several minutes", and Mixture of Contexts handles minute-scale multi-shot scenes at about 180k tokens. Products sit at 30 s single-pass and 40 s to 148 s with extension, and Kling lists a 2-minute extension as "coming soon". My evidence-based range for a commercial 60-second single generation at 720p to 1080p is mid-2027 to mid-2028.

## Part 1. Why clip length is capped

### 1.1 The facts: maximum length by model, with dates

| Model | Date | Max single generation | With extension or storyboard |
|---|---|---|---|
| OpenAI Sora (1) | Dec 9, 2024 | 20 s at 1080p (Plus 10 s, Pro 20 s) | Remix, storyboard |
| OpenAI Sora 2 | Sep 30, 2025 | about 10 s at launch | — |
| Sora 2 update | Oct 16, 2025 | 15 s all users | 25 s Pro (web, Storyboard) |
| Sora API | Mar 12, 2026 | 20 s clips | — |
| Sora shutdown | Mar 24, 2026 announced | App closed Apr 26; API closed Sep 24, 2026 | — |
| Google Veo 3.1 | Oct 15, 2025 | 4, 6 or 8 s, up to 4K | +7 s per step, 20 steps, about 148 s total at 720p |
| Gemini Omni 1.1 Flash | Aug 27, 2026 | 10 s | 40 s extension using 10 s of video context |
| Gemini Omni 1.2 Flash | Nov 5, 2026 | 15 s | Extension, interpolation |
| Kling 2.6 | Dec 3, 2025 | 10 s with native audio | — |
| Kling 3.0 / 3.0 Omni | Feb 4, 2026 | 3–15 s, up to 6 shots per clip | — |
| Kling 4.0 Flash | Sep 28, 2026 | 3–20 s, 720p | — |
| Kling 4.0 | Oct 15, 2026 | 3–30 s, up to 4K, 10 keyframes | 2-minute extension listed "coming soon" |
| Seedance 1.0 → 1.5 → 2.0 | Jun 2025 → late 2025 → Feb 2026 | 5–10 s → 12 s → 4–15 s | Extension in 2.0 |
| Seedance 2.5 | Jul 2026 | 4–30 s | — |
| Wan 2.1 (open) | Feb 2025 | about 5 s (81 frames at 16 fps) | — |
| Wan 2.7 | 2026 | 15 s | — |
| Wan 3.0 (closed) | Beta Aug 6, GA Aug 24, 2026 | 2–30 s | Extension |
| Runway Gen-4.5 | Dec 1, 2025 | 2–10 s, 720p | Chaining |
| LTX-2 (open) | Weights Jan 2026 | up to 20 s, 4K, 50 fps (Fast mode) | — |
| MiniMax H3 (open) | Jul 2026 | 4–15 s | Extendable |

The impression that the cap has not moved in a year holds for Google's per-pass length: Veo 3.1 has been 8 s since October 2025. It does not hold for the Chinese labs. Kuaishou, ByteDance and Alibaba each doubled their cap during 2026, and each reached 30 s.

### 1.2 What "extend", "scene extension", "storyboard" and multi-shot actually do

- **Extension and continuation.** These condition a new generation on the last frames or seconds of the previous clip. Veo 3.1 adds 7 s per step up to 20 steps at 720p. Gemini Omni 1.1 Flash conditions on 10 s of prior video to make 40 s extensions. Each step is a separate generation that sees only a short window of the past.
- **Storyboard.** Sora 2's Storyboard let Pro users assign prompts to time segments of one 25 s generation. Kling 3.0 Omni's "AI Director" puts up to six shots, each with its own duration and framing, inside one 15 s clip. This is single-pass generation with internal cuts.
- **Keyframes and references.** Kling 4.0 accepts 10 keyframes and 15 references per clip. Keyframes pin the model at fixed points, which turns part of long generation into interpolation.

**What is lost when chaining.** The research literature names the failure modes consistently. The Mixture of Contexts paper (Cai et al., Stanford and ByteDance Seed, [arXiv 2508.21058](https://arxiv.org/abs/2508.21058), Aug 2025, rev. Dec 2025) states that autoregressive frameworks "often grapple with error accumulation". It also says methods that compress history into keyframes or fixed states "rely on lossy compression of the contexts", so "compressed summaries lose detail". In practice this shows up as:
- identity drift (faces and costumes change);
- colour and exposure drift;
- motion discontinuity at seams;
- scene amnesia, where content that leaves the frame is gone when the camera returns.

Veo's extension window shows the structure plainly. Each 7 s step sees only the tail of the previous clip, so anything outside that tail must be re-inferred.

### 1.3 Explanation 1: attention cost over video tokens (confirmed mechanism)

**How tokens are made.** A video VAE compresses pixels in time and space, then the transformer groups latent cells into patches. Wan 2.1 (Alibaba, [arXiv 2503.20314](https://arxiv.org/abs/2503.20314)) compresses 4×8×8 (time × height × width) into 16 latent channels, then patchifies 1×2×2. Each token therefore covers 4 frames × 16 × 16 pixels. The Wan report gives the training consequence directly: "Extended sequence lengths (typically 81 frames for 1280×720 video) substantially reduce training throughput."

**Worked numbers, Wan 2.1 style (4×8×8 VAE, 2×2 patch):**

- Latent frames = 1 + (frames − 1)/4. For 81 frames: 1 + 80/4 = 21.
- 480p (832×480), 5 s at 16 fps: 21 × (480/16) × (832/16) = 21 × 30 × 52 = **32,760 tokens**, about 6,550 tokens per second.
- 720p (1280×720), 5 s at 16 fps: 21 × 45 × 80 = **75,600 tokens**, about 15,100 tokens per second.
- 720p, 60 s at 16 fps: frames = 961, latent frames = 241, tokens = 241 × 3,600 = **867,600 tokens**.
- Attention token pairs scale with the square. Going from 5 s to 60 s multiplies tokens by 867,600 / 75,600 ≈ 11.5 and attention pairs by 11.5² ≈ **132**.
- At 24 fps instead of 16 fps, tokens per second rise by 1.5× and attention cost by 2.25×.

**What better VAEs change.** Wan 2.2's TI2V-5B VAE compresses 4×16×16, so with 2×2 patchify each token covers 4×32×32 pixels. A 5 s, 121-frame 720p clip (1280×704) becomes 31 × 22 × 40 = **27,280 tokens**, which is 4× fewer than the older VAE would produce for the same clip. Since attention cost scales with the square, that is 16× less attention compute. Tokenizer compression is the largest single lever on length.

**A commercial token rate.** Google's documentation says Gemini Omni Flash produces 720p video at **5,792 output tokens per second**. Launch coverage lists Omni 1.2 video output at **$12.00 per million tokens**. Check: 5,792 × $12 / 1,000,000 = **$0.0695 per second**, which matches Google's published $0.07 per second for 720p. Google prices video by token, as LLMs are priced, and the token rate per second is fixed.

**What sparse attention buys.** Mixture of Contexts reports that a 480p, 1-minute video reaches "nearly 200k" tokens in a video DiT. Its learned sparse routing "prunes over 85% of token pairs and reduces the attention FLOPs budget by up to 7×, yielding a measured 2.2× end-to-end generation speedup on minute-scale scenes (≈180k tokens)". The baseline it builds on, Long-Context Tuning, uses scenes of "up to eight shots (≈8s, ∼2.3×10⁴ tokens each)" with dense attention, so its cost scales with (8 × shot length)².

**Verdict:** confirmed as a mechanism. Doubling duration more than doubles compute. Sparse and windowed attention, plus higher-compression VAEs, already cut the penalty by roughly an order of magnitude. That is why compute alone does not explain a 10 s cap, though it does explain why each doubling is costly.

### 1.4 Explanation 2: inference cost and economics (confirmed, partly a pricing choice)

**Measured GPU time per generated second (open models, published figures):**

| Model | Hardware | Setting | Published time | GPU-seconds per video second |
|---|---|---|---|---|
| Wan 2.1 T2V-1.3B | 1× RTX 4090 | 480p, 5 s | "about 4 minutes" | 240 / 5 = **48** |
| Wan 2.2 TI2V-5B | 1× RTX 4090 | 720p, 24 fps, 5 s | "under 9 minutes" | ≤ 540 / 5 = **≤108** |
| MAGI-1 24B | 24× H100 | real-time streaming | output keeps pace with playback | 24 × 1 = **about 24 H100-s** |
| Self-Forcing | 1× H100 | 17 FPS, sub-second latency | real time | about **0.94** at 16 fps playback |
| LTX-Video | 1× H100 | 768×512, 24 fps, 5 s | "in just 2 seconds" | 2 / 5 = **0.4** |
| HunyuanVideo | H800/H20 | 720p, 129 frames | 60 GB peak memory; no time published | — |

These figures span more than two orders of magnitude. Distilled, few-step and causal models (Self-Forcing, LTX-Video) run at or faster than playback. Large bidirectional models take minutes per clip.

**Prices per generated second (December 2026):**

| Model | Price | Notes |
|---|---|---|
| Veo 3.1 Standard | $0.40/s (720p/1080p), $0.60/s (4K); silent $0.20/s | Gemini API |
| Veo 3.1 Fast | $0.10 / $0.12 / $0.30 per s | — |
| Veo 3.1 Lite | $0.05 / $0.08 per s | — |
| Gemini Omni 1.2 Flash | $0.07/s at 720p, 30% below Omni 1.1 | GA Nov 5, 2026 |
| Wan 3.0 | $0.05/s (480p), $0.10/s (720p) list | Alibaba |
| Runway Gen-4.5 | 12 credits per second | about 52 s of video on the $15 Standard plan |
| Kling 4.0 | $12.60/min = $0.21/s | Artificial Analysis listing |
| Seedance 2.5 | $34.12/min = $0.57/s | Artificial Analysis listing |
| MAGI-2 | $4.80/min = $0.08/s | Artificial Analysis listing |

**Worked cost of one minute today.** At these list prices, one minute costs:
- Omni 1.2: 60 × $0.07 = $4.20.
- MAGI-2: $4.80.
- Kling 4.0: $12.60.
- Seedance 2.5: $34.12.

A full 148 s Veo 3.1 extension chain costs 148 × $0.40 = $59.20 at Standard, or 148 × $0.10 = $14.80 at Fast 720p. Google does not state how extension seconds are billed, so these assume the base rate. A minute of video is affordable at list price. The price is linear in seconds, but the attention compute behind a single pass is superlinear.

**Sora's economics, primary statements.** On Oct 30, 2025, Bill Peebles, head of Sora, wrote: "the economics are currently completely unsustainable. we thought 30 free gens/day would be more than enough, but clearly we were wrong!" The next day he added: "video models really are expensive!" He also wrote, "Eventually we will need to bring the free gens down to accommodate growth (we won't have enough [GPUs] to do it otherwise!)". The March 24, 2026 shutdown notice gave no reason, as TechCrunch and Variety both observed. An OpenAI spokesperson said: "As we focus and compute demand grows, the Sora research team continues to focus on world simulation research to advance robotics."

**Third-party cost estimates (secondary, flag accordingly):**
- Forbes (Nov 10, 2025) reported that a 10-second Sora video "costs OpenAI approximately $1.3, according to analyst Deepak Mathivanan of Cantor Fitzgerald", or $0.13 per second. SemiAnalysis analyst AJ Kourabi said the figure "seems reasonable".
- Daily burn estimates range from about $1 million to about $15 million. The low end is Wall Street Journal reporting (March 2026) that "Sora was losing roughly a million dollars a day, according to a person familiar with the matter". The high end is a Forbes estimate (Nov 10, 2025) of "around $15 million per day", modelled on 11.3 million videos a day; OpenAI declined to comment. The wide spread shows that nobody outside OpenAI knows the real figure.
- TechCrunch (Mar 24, 2026), citing Appfigures, put lifetime in-app revenue at "about $2.1 million". Downloads fell from 3,332,200 in November 2025 to 1,128,700 in February 2026.

Compare that $0.13 per second estimate with Sora 2's $0.10 per second API price: if the estimate is right, the product sold below its marginal cost.

**Kling shows the other side.** Kuaishou reported Kling AI revenue of over RMB 650 million in Q1 2026 (up more than 300% year over year) and an ARR of about $500 million in March 2026. Its Aug 19, 2026 results release reported over RMB 850 million in Q2 2026 (up more than 200%). The same release shows Kuaishou's group gross margin falling from 55.7% to 51.6% year over year in Q2 2026. Q1 commentary attributed the decline partly to bandwidth and server costs. The company does not break out Kling's own margin. Kling is the only scaled video generator with disclosed revenue, and it is the one that doubled its cap twice in 2026.

**Is the cap a price point?** The evidence says partly yes:
- Sora tied length to subscription tier: 15 s for everyone, 25 s for $200-per-month Pro.
- Google sells Veo in three quality tiers at an 8× price spread for the same 8 s.
- Google Cloud described the jump from 10 s to 15 s in Omni 1.2 as answering "a top user request", while cutting price 30%.

**Verdict:** confirmed that cost shapes caps. It is plausible but unproven that providers set caps to keep per-clip compute bounded inside linear per-second prices. No provider has published its gross margin on video.

### 1.5 Explanation 3: training data and training length (plausible, thin direct evidence)

- The Wan report says long sequences "substantially reduce training throughput" and describes staged training: low resolution and short clips first, then longer and higher resolution. The open Wan 2.1 release trains and generates at 81 frames.
- Self-Forcing++ (Cui et al., UCLA and ByteDance, [arXiv 2510.02283](https://arxiv.org/abs/2510.02283), Oct 2025) states that the baseline Self-Forcing "restricts the training duration to the first T frames (typically ∼5 seconds)". It also says autoregressive models are "typically by distilling from short-horizon bidirectional teachers".
- The 2026 literature keeps returning to "train short, test long". Titles include "Train short, inference long" ([arXiv 2602.14027](https://arxiv.org/abs/2602.14027)) and "Rolling sink: Bridging limited-horizon training and open-ended testing" ([arXiv 2602.07775](https://arxiv.org/abs/2602.07775)). A dataset paper, "MEV: A Multi-Event Video Dataset for Long-Take Generation" ([arXiv 2610.38241](https://arxiv.org/abs/2610.38241)), exists because long single-take training data is scarce.

I found no public length histogram for a frontier lab's training set, and no primary study of long-video caption quality. Film and online video are built from shots that average about 4 s (see 1.9), so long continuous takes are a small share of available footage. That inference is plausible but has not been measured for training sets.

**Verdict:** plausible and consistent with the papers. Direct measurements of training-length distributions are not public.

### 1.6 Explanation 4: error accumulation and drift (strongest evidence)

**Mechanism.** Autoregressive or chained generation conditions on its own outputs. At training time the model saw clean ground-truth context, so small errors at inference push it into states it never learned to correct. This is exposure bias. Self-Forcing++ says quality "rapidly deteriorates" beyond the training horizon. Its fix trains the student on its own long rollouts so it learns "to recover from degraded states".

**Methods and demonstrated lengths:**

| Approach | Source | Demonstrated length |
|---|---|---|
| Diffusion Forcing, Rolling Diffusion | NeurIPS 2024 and others | Noise-injected history makes models robust to compounding error |
| CausVid, Self-Forcing | 2024–2025 | Real time, 17 FPS on one H100; trained on about 5 s |
| Self-Forcing++ | [arXiv 2510.02283](https://arxiv.org/abs/2510.02283), Oct 2025 | High quality to 100 s; rollouts up to 4 min 15 s, "99.9% of the maximum span supported by our base model's position embedding" |
| FramePack, history guidance | 2025 | Compress past frames into fixed context; lossy |
| Test-time training (TTT) | 2025, "One-minute video generation with test-time training" | 1 minute |
| Mixture of Contexts | [arXiv 2508.21058](https://arxiv.org/abs/2508.21058) | Minute-scale multi-shot scenes, about 180k tokens |
| MAGI-1 | [arXiv 2505.13211](https://arxiv.org/abs/2505.13211), Sand.ai | Chunk-wise autoregressive, streaming |
| LoL | [arXiv 2601.16914](https://arxiv.org/abs/2601.16914), Jan 2026 | Titled "scaling video generation to hour" |
| Genie 3 | Google DeepMind, Aug 5, 2025 | Interactive 720p at 24 fps, "consistent for several minutes, with visual memory extending as far back as one minute ago" |
| SANA-WM (NVIDIA) | May 2026, cited secondarily | 2.6B open world model "natively trained for 60-second video generation" |
| Matrix-Game 3.0 (Skywork) | [arXiv 2604.08995](https://arxiv.org/abs/2604.08995), Apr 2026 | Real-time streaming world model with long-horizon memory |

The Self-Forcing++ result locates the wall precisely. The rollout stopped at the base model's positional-embedding span, which is an architectural limit, while compute was still available. Genie 3's figure locates the memory limit: minutes of play, one minute of recall.

**Verdict:** confirmed. This is the main reason a lab cannot just raise the cap. A 60 s output that drifts in identity or forgets the room is worse than four clean 15 s shots.

### 1.7 Explanation 5: the quality bar and evaluation (plausible)

- Leaderboards rate short clips. Artificial Analysis's AA-Video-T2V v2.1 ranks models by blind pairwise preference and does not score duration. MAGI-2 ranks #2 in Physics there but #7 overall because "audio and dialogue hold it to #7". The current gate is audio, physics and anatomy.
- VBench and VBench++ are the standard short-clip suites, and long-video papers still evaluate on them. Wan 2.1 scored 86.22% on VBench at release.
- One secondary review of Kling 2.6 reported good temporal consistency "for clips under seven seconds". That is a single hands-on test, so treat it as anecdote.

**Verdict:** plausible. Labs compete on rankings that reward short-clip quality, so length gets fewer resources than fidelity. I found no paper that quantifies quality against duration across commercial models.

### 1.8 Explanation 6: compute, data centres, power and GPU supply (weak as the length limit)

**Evidence for:**
- Peebles' "we won't have enough [GPUs]" (Oct 2025).
- OpenAI's "compute demand grows" statement at shutdown (Mar 2026).
- Reporting that freed compute went to coding and enterprise products (Engadget, The Decoder; secondary).
- A secondary report that OpenAI's DevDay 2026 panel cited "extreme resource demands" (unverified secondary blog).
- Sora's rate limits: 30 free generations a day and 100 for Pro (Oct 2025).

**Evidence against:**
- The three labs that reached 30 s single-pass first are Kuaishou, ByteDance and Alibaba. All three operate under US export controls on top-end GPUs. If GPU supply set the length cap, they should have been last.
- Google sells Veo extension chains up to 148 s and published per-second pricing with no free API tier. Throttling shows up in daily quotas and in which tiers get access. Clip length is not where it appears.
- MAGI-1 streams in real time on 24 H100s, and LTX-Video runs faster than real time on one H100. Hardware is enough to produce long outputs.

**Verdict:** GPU scarcity limits volume. OpenAI's case shows it can kill a product. It does not explain why a single clip stops at 10, 15 or 30 s. I found no executive statement from Google, Kuaishou, ByteDance, Alibaba, Runway, MiniMax, Luma, Pika, Lightricks or Black Forest Labs tying clip length to GPU supply. Statements linking power or data-centre capacity to video length specifically: none found.

### 1.9 Explanation 7: product and market fit (supported)

- **Shot length.** The Cornell Chronicle (Mar 9, 2010), reporting James Cutting's study in Psychological Science, said shots ran "about five seconds long" in silent films, rose "up to 10 seconds in the early sound era", and "now average about four seconds". Cutting's 2016 study of 210 films, as summarised by Stephen Follows, puts it at 10.5 s for 1930–1955 and 4.3 s for 1990–2015. Follows' own larger dataset gives 10.3 s in the 1950s and 4.1 s in the 2020s. Action films average 3.5 s, and dramas about 5 s.
- **What this means.** A 15 s single generation already holds three to four average modern shots. Kling 3.0's six-shots-in-15-seconds feature is this logic in product form.
- **Workflow.** Runway, Google Flow, Kling's AI Director and LTX Desktop are all editors or storyboard tools. Generate shots, then cut them together: that is the intended workflow.
- **Usage data.** No provider has published the distribution of requested clip lengths. Runway's guidance that longer durations help with "multiple sequential actions" implies users default shorter.

**Verdict:** supported. The market for a single continuous minute is smaller than the market for good 4 s to 15 s shots.

### 1.10 Explanation 8: native audio (plausible, cost split unpublished)

- Veo 3.1 Standard costs $0.40 per second with audio and $0.20 silent. Google charges a 2× premium for joint audio. That is a price, and it does not reveal cost.
- LTX-2 splits its 19B parameters into 14B video and 5B audio, so audio is about 26% of parameters.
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
| OpenAI | Sora 2 discontinued (app Apr 26; API Sep 24, 2026) | 1080p | 25 s (Pro, at end) | Yes | No | Was $0.10 (Sora 2) |
| Google | Gemini Omni 1.2 Flash (Nov 5, 2026); Veo 3.1 (Oct 15, 2025) | 4K (Veo; Omni via upscale) | 15 s (Omni); 8 s (Veo) | Yes | No | $0.07 (Omni 720p); $0.05–0.60 (Veo) |
| Kuaishou | Kling 4.0 (Oct 15, 2026) | 4K | 30 s | Stereo | No | about $0.21 |
| ByteDance | Seedance 2.5 (Jul 2026); 2.5 Flash (Nov 2026) | 1080p (2.5); 4K (2.0) | 30 s | Yes | No | about $0.57 (2.5); $0.15 (Flash) |
| Alibaba | Wan 3.0 (Aug 24, 2026) | 1080p | 30 s | Yes | No (last open: Wan 2.2, Apache 2.0) | $0.05–0.20 |
| Runway | Gen-4.5 (Dec 1, 2025) | 720p (4K upscale) | 10 s | Reported | No | 12 credits |
| MiniMax | H3 (Jul 2026), H3 Max (Aug 2026) | 768p (open) | 15 s, extendable | Yes | Yes, with carve-outs | $0.08 (H3) |
| Sand.ai | MAGI-2 (Nov 2026), 480B params | — | — | Yes | Not stated | $0.08 |
| Lightricks | LTX-2 (Jan 2026), 2.3 (Mar 2026), 2.5 (Aug 2026) | 4K, 50 fps | 20 s | Yes | Yes | $0.13 (2.5 Fast API) |
| Black Forest Labs | FLUX 3 (Jul 2026), FLUX 3 Max (Oct 2026) | — | — | Yes | No | $0.24 / $0.145 |
| xAI (listed as SpaceXAI) | Grok Imagine Video 1.5 (May 2026) | — | — | Yes | No | $0.25 |
| HeyGen | Video 1 (Oct 2026) | — | — | Yes | No | $0.04 |
| Pika | Pika H3 Flex (Oct 2026) | — | — | Yes | Yes (Hugging Face) | $0.035 |
| Video Rebirth | Hyperflow H3 (Sep 2026) | — | — | Yes | Yes | Coming soon |
| Utopai Studios | Utopai X (Sep 2026) | — | — | Yes | No | No API |
| Skywork | SkyReels V4 (Mar 2026) | — | — | Yes | — | $0.35 |
| PixVerse | V6 (Mar 2026), V6 Max (Oct 2026) | — | 15 s | Yes | No | about $0.10–0.12 |
| Vidu | Q3 Pro (Jan 2026) | — | — | Yes | No | $0.12 |

Prices per second for BFL, xAI, HeyGen, Pika, Skywork, PixVerse and Vidu are converted from Artificial Analysis per-minute listings (price per minute ÷ 60). Dashes mean the figure was not verified in this research pass.

### 2.2 Notes on the major players

- **OpenAI.** Sora 2 launched Sep 30, 2025 as a social app with synced audio. Disney announced a $1 billion investment and a licence for 200+ characters on Dec 11, 2025. OpenAI announced the shutdown on Mar 24, 2026, and Disney said it respected "OpenAI's decision to exit the video generation business". A Wikipedia line claiming a "Sora 3" relaunch on December 1, 2026 is unsourced. An iMini check on Nov 27, 2026 found no official Sora 3 page. Treat it as unverified.
- **Google.** Video moved from the Veo brand into the Gemini Omni "any-to-any" family. Omni Flash was shown at I/O on May 19, 2026, reached the API on Jun 30, went GA as 1.1 on Aug 27, and released 1.2 on Nov 5. Google's docs now steer developers to Omni by default and keep Veo 3.1 for 4K, scene extension and first/last-frame control. Flow is the creative front end, and Genie 3 is the world-model line: Project Genie opened to US AI Ultra subscribers in January 2026.
- **Kuaishou Kling.** Kling is the commercial leader by disclosed revenue: about $500 million ARR in March 2026. Kling 4.0 added 10 keyframes, 15 references, 4K and stereo audio, with 10-bit HDR and the 2-minute extension announced but not yet shipped at launch.
- **ByteDance Seedance.** Seedance 2.0 (Feb 2026) drew cease-and-desist letters from Disney and Paramount and a public condemnation from the MPA. Seedance 2.5 doubled length to 30 s.
- **Alibaba Wan.** The open line stops at Wan 2.2 (Apache 2.0, July 2025). Wan 2.5 through 3.0 are hosted only. Alibaba's own caveat on Wan 3.0: "audio texture and on-screen text rendering accuracy are improving but not yet where we want them."
- **Runway.** Gen-4.5 led the Artificial Analysis text-to-video board at release (1,247 Elo, Nov 30, 2025) and has not been replaced by a numbered successor in the sources I checked. One review site claimed Gen-4.5 makes 40 s clips; Runway's own specs and API say 2–10 s, so treat the 40 s claim as wrong. Aleph (video editing), Act-Two (performance capture) and Runway's world-model work were not re-verified for this report.
- **Lightricks LTX.** This is the main open line for local use. LTX-2 runs on a 24 GB RTX 4090, and LTX Desktop (Mar 2026) is a free local non-linear editor.

**Players not re-verified in this pass.** These are listed with their last confirmed state as of late 2025, and should be checked before citing:
- Luma (Ray3, Sep 2025);
- Midjourney (V1 video, Jun 2025, 5 s clips extendable to about 21 s);
- Adobe Firefly Video;
- Moonvalley Marey (licensed-data model, 2025);
- Meta (Movie Gen research, Oct 2024: 16 s at 16 fps; Vibes feed, Sep 2025);
- Tencent HunyuanVideo (open; 60 GB peak for 720p, 129 frames);
- Genmo Mochi 1 (open, Oct 2024);
- Stability, Higgsfield, Hedra, Synthesia, Decart, Odyssey (Starchild-1, described by Odyssey as "the first ever real-time multimodal world model") and Dynamics Lab.

Krea now hosts third-party models (Runway Gen-4.5, Gemini Omni Flash) rather than leading with its own.

### 2.3 Newcomers and new approaches (last 6–12 months)

- **Open weights near the top of the board.** On the Artificial Analysis text-to-video board, MiniMax H3 (768p) ranks #3 and Hyperflow H3 (Video Rebirth) #4. Pika's H3 Flex is open as well. In mid-2025 the open models trailed the closed ones by a wide margin.
- **Very large models.** Sand.ai's MAGI-2 has 480B parameters and debuted #1 in image-to-video on Nov 25–26, 2026, statistically tied with Seedance 2.5 at one-seventh the price.
- **Avatar companies building general models.** HeyGen Video 1 (Oct 2026) ranks #9 on text-to-video and leads the silent text-to-video board.
- **Real-time and interactive models.**
  - Self-Forcing: 17 FPS on one H100.
  - MAGI-1 streaming.
  - Genie 3: 720p at 24 fps.
  - Matrix-Game 3.0 (Skywork).
  - NVIDIA SANA-WM (60 s).
  - Odyssey Starchild-1.

### 2.4 Running locally on a 24 GB card

| Model | Fits 24 GB? | Clip length | Published speed |
|---|---|---|---|
| LTX-2 / 2.3 | Yes; fp8 variant about 20 GB of weights | up to 20 s (Fast mode); 4K at 50 fps | 4K 10 s in about 5 min on RTX 4090 (secondary) |
| Wan 2.2 TI2V-5B | Yes, with offload | 5 s, 720p, 24 fps | under 9 min |
| Wan 2.1 T2V-1.3B | Yes (8.19 GB) | 5 s, 480p | about 4 min |
| MAGI-1 4.5B | Yes ("at least 24GB") | chunked streaming | — |
| Wan 2.2 A14B | No (80 GB on one GPU) | 5 s, 720p | — |
| HunyuanVideo | No at 720p (60 GB peak) | 129 frames | — |

ComfyUI is the standard workflow tool, with LTX and Wan custom nodes. Wan 3.0 is reachable there only through paid Partner Nodes. LTX Desktop is the turnkey option. Community quantizations such as WanGP run Wan on 6 GB and up, at some cost to quality.

### 2.5 Independent rankings

**Artificial Analysis, AA-Video-T2V v2.1 (with audio), fetched Dec 1, 2026.** The Elo scale is anchored at Kling 3.0 1080p Pro = 1000.

| Rank | Model | Elo | Released | Price/min |
|---|---|---|---|---|
| 1 | Wan 3.0 | 1175 | Aug 2026 | $12.00 |
| 2 | Utopai X | 1174 | Sep 2026 | No API |
| 3 | MiniMax H3 (768p), open | 1165 | Jul 2026 | $4.80 |
| 4 | Hyperflow H3, open | 1158 | Sep 2026 | — |
| 5 | Seedance 2.5 | 1155 | Jul 2026 | $34.12 |
| 6 | Gemini Omni Flash 1.2 | 1152 | Nov 2026 | $6.26 |
| 8 | MAGI-2 | 1151 | Nov 2026 | $4.80 |
| 11 | Kling 4.0 | 1145 | Oct 2026 | $12.60 |
| 30 | Veo 3.1 | 965 | Jan 2026 | $24.00 |

**What the rankings show:**
- The top 10 sit within about 25 Elo of each other, with overlapping confidence intervals. In practice they are tied.
- Price does not track quality. Veo 3.1 is among the most expensive at $24 per minute and ranks 30th. MiniMax H3 is open and costs $4.80 per minute, and it ranks 3rd.
- Chinese labs hold most of the top ten.
- LMArena's video board was not re-verified here. An aggregator (llm-stats, Nov 2026) shows Kling v3 leading its own arena, which illustrates that different arenas disagree.

## Part 3. Trajectory

### 3.1 Strongest long-form examples that exist

| System | Type | Length | Cost / coherence |
|---|---|---|---|
| Self-Forcing++ | Research, autoregressive | High quality to 100 s; up to 4 min 15 s | Stops at the positional-embedding limit |
| Mixture of Contexts | Research, multi-shot | Minute-scale, about 180k tokens | 7× fewer attention FLOPs; 2.2× faster than dense |
| TTT one-minute | Research | 60 s | — |
| Genie 3 | Interactive world model | Several minutes, real time | 1-minute visual memory; limited preview |
| SANA-WM (NVIDIA) | Open world model | 60 s native training | Secondary citation |
| Veo 3.1 extension | Product | about 148 s at 720p | $14.80–$59.20; seams at 7 s steps |
| Kling 4.0 | Product | 30 s single pass; 2 min extension announced | about $6.30 per 30 s |

### 3.2 What has to change

1. **Memory over minutes.** Learned retrieval (MoC), state or memory tokens (VideoSSM, MemFlow, Memory Forcing) and world-model memory (Genie 3) need to move from 1 minute of recall to the full clip.
2. **Positional encoding.** Self-Forcing++ hit 99.9% of its position-embedding span. Longer native spans are a design change and can be made without new hardware.
3. **Tokenization.** Each 2× gain in spatiotemporal compression cuts dense attention cost 4×. Wan 2.2 already moved from 4×8×8 to 4×16×16.
4. **Train on long rollouts.** Self-Forcing++ shows that training a model on its own long outputs fixes drift without needing long real videos.
5. **Price structure.** Per-token pricing (Omni) makes long clips billable at a predictable rate. Whether that holds once attention cost grows superlinearly depends on sparse attention being in production.

### 3.3 Estimate range

The demonstrated numbers are 30 s single-pass in products (Oct 2026), 40 s to 148 s with extension, 60 s or more in research, and a vendor-announced 2-minute extension. The single-pass cap has doubled roughly every 8 months at Kling: 10 s in Dec 2025, 15 s in Feb 2026, 30 s in Oct 2026. From that I estimate a commercial 60-second single generation at 720p–1080p with audio between mid-2027 and mid-2028.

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
2. **The cap behaves like a price tier.** Sora gave 15 s to everyone and 25 s to Pro. Veo sells the same 8 s at an 8× price spread. Omni 1.2 bought 15 s with a 30% price cut. Length is sold as a feature tier.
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
