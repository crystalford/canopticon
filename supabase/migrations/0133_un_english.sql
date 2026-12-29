-- UN Web TV: ask for the English channel by name (src/clips/un.ts, 2026-12-29).
UPDATE clip_sources
SET media_url = replace(media_url, '/format/applehttp', '/defaultAudioLang/en/format/applehttp')
WHERE id LIKE 'un:%' AND media_url LIKE '%/playManifest/%' AND media_url NOT LIKE '%defaultAudioLang%';
