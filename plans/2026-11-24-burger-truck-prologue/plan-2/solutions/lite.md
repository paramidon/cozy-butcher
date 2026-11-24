# Lite solutions (low problems)

## P4. Discovery without telling
User problem: P4 — the player discovers the link between evening actions and replenished stock on their own → feature F2

**Edit:** none beyond the content of `solutions/P3-evening-interactions.md`: the texts there are the whole design. The
rules they follow, which `tests/content/discovery-tone.test.ts` locks in: no cutscene or dialogue starts from an
evening action except the NPC's own talk and meat answer; the boss never mentions people, attack or processing
(`boss_closing` is the user's five lines verbatim); the quest goal is "Пополнить запасы мяса к следующему рабочему
дню." and nothing more; no idle-hint quest or trigger exists (index clarification: hints omitted); `.phase-evening`
keeps the same pastel palette (no dark colours, no music change: the game has no music).
**Check:** `tests/content/discovery-tone.test.ts`: (a) every trigger in `game.json` whose effects contain
`startDialogue` names `day1_closing` or `new_game_welcome`; (b) the joined text of every dialogue line, notification,
quest goal and action label contains none of `убий`, `убит`, `труп`, `кров`, `мертв`, `смерт`, `преступ`, `человечин`
(case-insensitive); (c) the five `<id>_meat` lines equal the five user answers; (d) no quest or trigger id contains
`hint`.
