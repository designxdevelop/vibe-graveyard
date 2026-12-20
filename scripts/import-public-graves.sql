-- One-time backfill of public repositories. Reruns leave existing graves alone.
-- Repository creation supplies the birth date. Last push orders the historical
-- entries behind newer burials without claiming to know a date of death.
WITH archive(id, name, url, born, last_push, cause, epitaph, stack, stars) AS (
  VALUES
  ('electrobun-google-messages', 'Google Messages Wrapper', 'https://github.com/designxdevelop/electrobun-google-messages',
   '2026-02-19', '2026-10-22T15:55:41.000Z', 'The browser was already open', 'Read in February. Left on read ever since.',
   '["Electrobun","Bun","TypeScript"]', 0),
  ('baseball-bench', 'Baseball Bench', 'https://github.com/designxdevelop/baseball-bench',
   '2026-06-12', '2026-10-22T15:55:11.000Z', 'Rain delay', 'Taught a language model when to pull a pitcher. Couldn’t tell when to pull the plug.',
   '["Python"]', 0),
  ('discord-tv-bridge', 'Discord TV Bridge', 'https://github.com/designxdevelop/discord-tv-bridge',
   '2026-10-06', '2026-10-15T20:42:58.000Z', 'Never left the simulator', 'It made it all the way to the living room in theory.',
   '["Swift","WebRTC","tvOS"]', 0),
  ('plastic-ball-lab', 'Plastic Ball Lab', 'https://github.com/designxdevelop/wiffle-ball-game',
   '2026-07-13', '2026-07-13T22:36:22.000Z', 'Lost the ball over the fence', 'Eleven commits. One afternoon. Still the first inning.',
   '["C#"]', 0),
  ('te-sm-blog', 'TE/SM Blog', 'https://github.com/austin-thesing/te-sm-blog',
   '2026-07-08', '2026-07-08T23:17:30.000Z', 'The theme was the hobby', 'Spent all day designing a blog. Wrote one commit.',
   '["Astro"]', 1),
  ('bun-video-chat', 'Bun Video Chat', 'https://github.com/austin-thesing/bun-video-chat',
   '2025-07-10', '2025-07-11T01:38:41.000Z', 'Nobody joined', 'You’re the only one in this call.',
   '["Bun","WebRTC","React","SQLite"]', 0),
  ('short-commit-hash-copy', 'Short Commit Hash Copy', 'https://github.com/austin-thesing/short-commit-hash-copy',
   '2025-04-21', '2025-04-21T23:45:54.000Z', 'Clipboard overwritten', 'Survived by seven characters.',
   '["TypeScript","VS Code"]', 0),
  ('font-converter', 'Font Converter', 'https://github.com/austin-thesing/font-converter-app',
   '2024-08-22', '2025-03-04T00:16:00.000Z', 'Archived', 'It went out with a WOFF.',
   '["Next.js","TypeScript"]', 0),
  ('git-commit-genius', 'GitCommitGenius', 'https://github.com/austin-thesing/GitCommitGenius',
   '2024-09-06', '2024-09-06T04:54:32.000Z', 'Ran out of words', 'It wrote commit messages. Its last one? Commit.',
   '["TypeScript","VS Code"]', 0),
  ('blocitoff', 'Blocitoff', 'https://github.com/austin-thesing/blocitoff',
   '2016-04-08', '2016-05-16T22:25:38.000Z', 'Worked as designed', 'A self-destructing to-do list. Eventually it got to itself.',
   '["Ruby on Rails"]', 0)
)
INSERT INTO graves (
  id, name, url, birth_date, death_date, cause_of_death, epitaph,
  tech_stack, star_count, status, created_at
)
SELECT id, name, url, born, '', cause, epitaph, stack, stars, 'approved', last_push
FROM archive
WHERE NOT EXISTS (
  SELECT 1 FROM graves AS existing
  WHERE existing.id = archive.id
     OR lower(trim(existing.name)) = lower(archive.name)
     OR lower(rtrim(trim(existing.url), '/')) IN (lower(archive.url), lower(archive.url) || '.git')
);
