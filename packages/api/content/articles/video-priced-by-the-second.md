---
slug: "video-priced-by-the-second"
kind: "Article"
form: "Brief"
topic: "AI-directed development"
title: "Generated video: the price per second and the compute behind it"
dek: "What AI video costs to buy, set against the computing it takes to make, as clips get longer. Video is sold at one price per second, while in an open model each second of a 30-second clip takes about five times the computing of a second in a 5-second clip. The longest clips tripled in length in 2026 at the same prices."
date: "2026-12-03"
news: true
based_on:
  - id: generative-video-why-clips-stay-short
    label: "Generative Video, December 2026: Why Clips Stay Short, Where the Field Stands, and What Has to Change"
thesis: "Generated video is priced at one rate per second for a given model and resolution, whatever the length of the clip. The compute behind a second is not fixed: a video model turns each second into a fixed number of tokens, attention compares every token with every other, and so attention's work per token grows with the length of the clip while the rest of the network does the same work for every token. In HunyuanVideo, attention took 800 of 945 seconds to generate a 5-second 720p clip on an H100 (85%); a count of operations for Wan 2.1 at 14 billion parameters gives about 72%. If attention is a share a of the work at 5 seconds, a clip k times as long takes 1 + (k − 1) × a times the compute per second (this brief's arithmetic): about 1.7 to 1.9 times at 10 seconds, 4.6 to 5.2 times at 30 seconds and 8.9 to 10.3 times at 60 seconds. The longest single-pass commercial clips went from about 10 to 30 seconds in 2026, so on these shares a second at today's cap takes about 2.7 to 2.8 times the compute of a second at last year's, sold at the same rate. A per-second price fits a long clip where each token attends to a fixed neighbourhood (sliding-tile attention), where attention grows slowly with length (radial attention, mixture of contexts), or where the clip is built from short extensions. Closed models publish neither their attention design nor their margins, so which of these the 30-second products use is not public."
cite: "Telford, C. (2026). Generated video: the price per second and the compute behind it. Canopticon. canopticon.com/articles/video-priced-by-the-second"
glance_words: "The price and the compute of generated video"
glance_formula: "price → one rate per second || compute per second → 1 + (k − 1) × attention share || 30-second clip → about 5× the compute per second of a 5-second clip"
glance_sentence: "Generated video is sold at one price per second, while in an open model each second of a 30-second clip takes about five times the computing of a second in a 5-second clip."
glance_aloud: "AI video is sold at one price per second. But each second takes more computing the longer the clip. A second of a 30-second clip takes about five times the computing of a second in a 5-second clip. In 2026 the longest clips tripled in length, at the same prices. Newer designs keep the computing per second nearly flat, and the companies do not say which they use."
chart_title: "Compute per generated second, by clip length, against a 5-second clip"
chart_unit: "×"
chart_note: "Dense full attention, with attention taking 85% of the time at 5 seconds as measured in HunyuanVideo at 720p; resolution, frame rate and steps held fixed. This brief's arithmetic."
chart_source: "Attention share from Zhang et al. [1]; this brief's arithmetic"
chart_after: "Compute per second, by clip length"
chart:
  - bar: "5 s|1"
  - bar: "10 s|1.85"
  - bar: "15 s|2.69"
  - bar: "30 s|5.23"
  - bar: "60 s|10.31"
build:
  - move: "Question|How does the compute behind one second of generated video change with the length of the clip?"
  - move: "Evidence|Video models are priced at one rate per second for a given model and resolution|record"
  - move: "Evidence|In HunyuanVideo, attention took 800 of 945 seconds of a 5-second 720p clip|1"
  - move: "Evidence|A count of operations for Wan 2.1 at 14 billion parameters gives attention about 72%|2,3"
  - move: "Evidence|Compute per second at k times the length is 1 + (k − 1) times the attention share: about 5 times at 30 seconds|1,2,3"
  - move: "Evidence|Sliding-tile, radial and retrieval attention, and extension chains, keep compute per second flat or close to it|1,4,5,record"
  - move: "Limit|Closed models publish neither their attention design nor their margins|record"
  - move: "So|A per-second price fits long clips only where attention is kept local or the clip is built from short pieces"
---

This piece compares what AI video costs to buy with the computing it takes to make, as clips get longer. It rests on the research report on this site about why generated clips stay short, and on the papers listed below.

First, AI video is sold at one price per second, whatever the length of the clip. But the computing behind each second grows with the clip. Researchers who timed the open model HunyuanVideo found that 85 per cent of the work goes into comparing each piece of the video with every other piece. Worked through, each second of a 30-second clip takes about five times the computing of a second in a 5-second clip.

Second, the longest clips tripled in length in 2026, at the same prices per second. The research report on this site finds the longest single clips went from about 10 seconds to 30. A second at the new length takes almost three times the computing of a second at the old one. Whether the companies still earn more than it costs them is not known, because none publishes its costs.

Third, newer designs keep the computing per second nearly flat. Some let each piece of the video look only at its neighbours. Others build a long clip from short ones. Which of these the companies selling 30-second clips use is not public.

## The price

The report's price table, as of December 2026, lists Kling 4.0 at about $0.21 a second, Wan 3.0 at $0.10 a second at 720p and Veo 3.1 Standard at $0.40 a second at 720p and 1080p. Google bills its Gemini Omni model by output token, and the report notes that <q doc="generative-video-why-clips-stay-short" section="1.3 Explanation 1: attention cost over video tokens (confirmed mechanism)">Google prices video by token, as LLMs are priced, and the token rate per second is fixed.</q> Either way, a 30-second clip costs the buyer six times a 5-second clip. The report states the mismatch in one line: <q doc="generative-video-why-clips-stay-short" section="1.4 Explanation 2: inference cost and economics (confirmed, partly a pricing choice)">The price is linear in seconds, but the attention compute behind a single pass is superlinear.</q>

## Where the computing goes

A video model compresses each second of video into a fixed number of tokens and runs a transformer over all of them at once. For HunyuanVideo, a 5-second clip at 720p is about 115,000 tokens [1]. The feed-forward layers do the same work for every token, so their total grows in step with the length of the clip. Attention compares every token with every other, so its work for each token grows with the number of tokens.

The authors of sliding-tile attention measured the split: generating a 5-second 720p video with HunyuanVideo on an H100, attention took 800 of 945 seconds of total inference time [1]. A count of operations for another open model gives a lower share. Wan 2.1 at 14 billion parameters has 40 layers of width 5,120 with feed-forward layers of width 13,824 [2][3], and a 5-second 720p clip is 75,600 tokens; attention is then about 72% of the arithmetic for each token (this brief's arithmetic). The two figures come from different models measured in different ways, and they bracket the share used below.

## Compute per second, by clip length

If attention is a share a of the work on a 5-second clip, a clip k times as long takes 1 + (k − 1) × a times the compute for each second, because the attention part per token grows with the number of tokens and the rest does not (this brief's arithmetic, holding resolution, frame rate and the number of denoising steps fixed). The whole clip takes k times that.

| Clip length | Compute per second, attention 72% (Wan 2.1, by operations) | Compute per second, attention 85% (HunyuanVideo, by time) | Whole clip, by time |
| --- | --- | --- | --- |
| 5 s | 1 | 1 | 1 |
| 10 s | 1.72 | 1.85 | 3.7 |
| 15 s | 2.44 | 2.69 | 8.1 |
| 30 s | 4.61 | 5.23 | 31.4 |
| 60 s | 8.94 | 10.31 | 123.7 |

*Multiples of a 5-second clip at the same resolution, frame rate and number of steps. This brief's arithmetic from the attention shares in [1], [2] and [3].*

On HunyuanVideo's measured times, a 60-second clip in one pass would take about 117,000 GPU-seconds, about 32 hours on one H100, against 945 seconds for the 5-second clip (this brief's arithmetic). The report's figure of about 132 times the work for 60 seconds against 5 counts attention alone; with the rest of the network included, the whole 60-second clip takes about 107 to 124 times the 5-second one.

## Longer clips at the same price

The cap on single generations moved in 2026: <q doc="generative-video-why-clips-stay-short" section="TL;DR">The longest single-pass commercial clips went from about 10 seconds in late 2025 to 30 seconds in the second half of 2026 (Kling 4.0, Seedance 2.5, Wan 3.0).</q> On the rule above, a second of a 30-second clip takes about 2.7 to 2.8 times the compute of a second of a 10-second clip (this brief's arithmetic), if the model attends over the whole clip at once. Each model in the report's table carries one rate per second for both lengths.

Google's Omni 1.2 went the other way on price: the report notes that <q doc="generative-video-why-clips-stay-short" section="Part 4. Threads to pull for CANOPTICON">Omni 1.2 bought 15 s with a 30% price cut.</q> On the same rule a second of a 15-second clip takes about 1.4 to 1.5 times the compute of a second of a 10-second clip. If Omni's attention took the share it takes in these open models, which Google has not published, the price received for each unit of compute on its longest clips would have fallen to about half (this brief's arithmetic: 0.7 divided by 1.42 to 1.46).

## Designs that keep the cost flat

Sliding-tile attention restricts each token to a window around it; with the window fixed, attention per token no longer depends on the clip's length, and after fine-tuning it brought HunyuanVideo's 5-second clip from 945 to 268 seconds [1]. Radial attention shrinks the window with distance in time, so its cost grows as n log n; its authors report clips up to 4 times longer and inference up to 3.7 times faster than dense attention [4]. Mixture of contexts has each token choose a few relevant chunks of the clip, and its authors describe the scaling as near-linear at minute scale [5].

The other route is the extension chain. Veo 3.1 adds 7 seconds a step, up to 148 seconds, and in the report's description <q doc="generative-video-why-clips-stay-short" section="1.2 What extend, scene extension, storyboard and multi-shot actually do">Each step is a separate generation that sees only a short window of the past.</q> With every step the same size, the compute per second of the chain stays near the short clip's rate (this brief's reading; Google does not state how extension seconds are billed). The cost is in quality: faces and costumes change, and scenes are forgotten when the camera returns.

Fewer denoising steps divide both kinds of work alike, so they lower the cost of every clip without changing the multiples in the table.

## What the evidence does not show

- **Whether the shares carry over.** They come from two open models at one resolution and one length, one measured in seconds and one counted in operations [1][2][3].
- **What closed models do.** The models that reached 30 seconds publish neither their attention design nor their compute per clip, and they may lower resolution, frame rate or steps for longer clips, which the rule holds fixed.
- **Whether providers lose money on long clips.** The report says <q doc="generative-video-why-clips-stay-short" section="1.4 Explanation 2: inference cost and economics (confirmed, partly a pricing choice)">It is plausible but unproven that providers set caps to keep per-clip compute bounded inside linear per-second prices. No provider has published its gross margin on video.</q> A rate set well above the cost of a short clip can carry the longer ones.

## Sources

1. Zhang, P., Chen, Y., Su, R., Ding, H., Stoica, I., Liu, Z., & Zhang, H. Fast video generation with sliding tile attention. arXiv:2502.04507, 2025. https://arxiv.org/abs/2502.04507
2. Wan Team, Alibaba Group. Wan: open and advanced large-scale video generative models. arXiv:2503.20314, 2025. https://arxiv.org/abs/2503.20314
3. Wan-AI. Wan2.1-T2V-14B model configuration (config.json). Hugging Face, 2025. https://huggingface.co/Wan-AI/Wan2.1-T2V-14B
4. Li, X., Li, M., Cai, T., Xi, H., Yang, S., Lin, Y., Zhang, L., Yang, S., Hu, J., Peng, K., Agrawala, M., Stoica, I., Keutzer, K., & Han, S. Radial attention: O(n log n) sparse attention with energy decay for long video generation. arXiv:2506.19852, 2025. https://arxiv.org/abs/2506.19852
5. Cai, S., Yang, C., Zhang, L., Guo, Y., Xiao, J., Yang, Z., Xu, Y., Yang, Z., Yuille, A., Guibas, L., Agrawala, M., Jiang, L., & Wetzstein, G. Mixture of contexts for long video generation. arXiv:2508.21058, 2025. https://arxiv.org/abs/2508.21058
