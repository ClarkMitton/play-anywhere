# Session shapes

What Create makes. A shape is a fixed running order: the topic changes, the
order does not, so staff learn it. The code version is
`supabase/functions/_shared/sessionShapes.ts`, which the AI prompt, the Create
page and the shapes test all read. **Change both together.**

Every session follows LEAD (Launch, Establish, Apply, Demonstrate), and works
in the room and on tablets without changes.

## The running order (60 minutes)

| Step | LEAD | What it is | Minutes | Notes |
|---|---|---|---|---|
| L1 | Launch | Starter | 3 | Needs no explaining. **Swap** |
| L2 | Launch | Learning aims | 2 | Three aims, climbing Bloom's |
| L3 | Launch | Opening question | 3 | A vote, answer hidden. Asked again at D3 |
| E1 | Establish | Watch with a task | 5 | Video on the big screen, questions on learner screens |
| E2 | Establish | Talk about it | 4 | The same questions, never new ones |
| E3 | Establish | The key ideas | 5 | Two or three, what the tasks need |
| E4 | Establish | Quick check | 4 | Question round, at least 5 questions. Dropped at 45 minutes |
| A1 | Apply | Main task | 9 | **Swap** |
| A2 | Apply | Second task | 6 | **Swap.** Dropped at 45 minutes |
| A3 | Apply | The hard case | 5 | "Which is best, and why?" **Swap.** Dropped at 30 |
| D1 | Demonstrate | Make it | 7 | Against criteria. **Swap** |
| D2 | Demonstrate | Check it | 3 | Peer check, or the other team scores |
| D3 | Demonstrate | Opening question again | 2 | Now with the answer |
| D4 | Demonstrate | Aims revisited | 2 | Which can you do now? Feed forward |

At 90 minutes a 5 minute break comes after Establish and a second Apply round
(A4, **swap**) after the hard case. Other lengths stretch or squeeze the
minutes; the aims, the break and the closing steps keep theirs.

## What each shape puts in the steps

First is what is made; second is the swap, made at the same time.

| Step | Head to head | Talk it through | Make and prove it |
|---|---|---|---|
| Feel | Blue v Red all session, the tutor keeps score | Pairs and the room talking | One realistic case, then make something |
| L1 | Closest guess wins (word cloud) / picture puzzle | Picture talk / one-word cloud | The case on a slide / one-word cloud |
| A1 | Buzzer round applying the ideas / team whiteboard | Rank up to six cards on paper / ranking ladder on the whiteboard | Mark up the case file on paper / circle it on a photo |
| A2 | Table race on paper / wheel of cases | Wheel picks a pair to defend / message wall | A second case on the message wall / wheel of cases |
| A3 | Team huddle on a hard case / take a side | Take a side / role play | Would your answer hold up? / two answers compared |
| A4 (90 min) | Harder case on the message wall / argued aloud | Think, pair, share / message wall | Third case on paper / talked through |
| D1 | Team product on paper / on the message wall | Write three rules / 30 second briefing | Make the product on paper / on the whiteboard |
| D2 | The other team scores it | Partner ticks it | Another pair checks it |

## When a step cannot be filled

The order holds; the step changes form.

| Problem | What happens |
|---|---|
| No usable video | E1 becomes a picture and a short real-life case the tutor reads, with the same questions |
| No photo found | The slide uses a layout without one |
| Opinion topic | The opening and closing questions become the same vote: who changed their mind? |
| Nothing to argue (facts, a method) | The hard case becomes "spot the mistake" |
| Sensitive topic | One made-up person, nothing about learners' own lives, a step-out rule; Head to head is not recommended |
| Low reading (Pre-Entry, Entry) | Six words a title, three options at most, the tutor reads aloud |
| Safety-critical | No figures or legal claims stated as fact; a check-before-teaching list |
| No printed resources | Paper tasks use plain paper or exercise books |

## Is it working?

The shapes are tested before the Create page is built: see
[SHAPES-TEST.md](SHAPES-TEST.md) and `scripts/shapes-test.ts`.
