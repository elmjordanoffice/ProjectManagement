# Meetings, and what they are arranged with

The pages of meetings, connected accounts and working hours. They follow [house-style.md](../house-style.md) and [design-system.md](../../design-system.md) section 15; what each holds and who may see it is in [meetings-and-minutes.md](../../meetings-and-minutes.md), whose section 0 wins. This file says what is particular to the pages. It is the design, paused on 1 January 2027: so far only the first page is begun, as stories, and nothing of it is in the app.

| Page | Kind | Its one large true thing | Quiet | Address |
| --- | --- | --- | --- | --- |
| Meetings | Tiles | What needs the reader, or the next meeting: its hour in large light digits on the dark tile | Everything already booked or answered | `/run/meetings` |
| Propose a meeting | Panel | The purpose, as the first and largest field | Days, length and place, each already filled in | from any page |
| A proposal | Tiles | The three times as three tiles. Once one suits everyone needed it is the dark one, with "Book Thursday 08:00" | Why a time was offered, earlier times, links | `/run/meetings/proposal/[id]` |
| Booking | Panel | The day and the hour | Who gets an invitation, and what it says | on the proposal |
| A guest's answer | Alone | The purpose, then the times, a thumb's width each | Who asks, how long, which time zone | `/meet/[token]` |
| A meeting | Tiles | The hour, with Join on the day | The brief, who comes | `/run/meetings/[id]` |
| Connected accounts, Your working hours | Settings | The account's own name and address; the week, drawn | What is never read | `/settings` |
| The organisation's working week, email | Settings | The week, drawn | Where each comes from | `/organisation/settings` |

## Meetings

The title says what there is to do, and where nothing waits what comes next: "One meeting is ready to book", "Two meetings wait for your answer", "One meeting today", "The next meeting is on Thursday". The dark tile holds the first of these that is true:

1. a meeting today that isn't over, with Join or Open
2. a proposal of the reader's own that everyone needed can make, with "Book Thursday 08:00"
3. times the reader is asked about, with "Pick your times"
4. the next meeting

Beside it stand the others that are being arranged, each with the one thing it waits for. **The days ahead** is a row a day for the next ten working days and the hours along it, so two weeks are seen at once and a name has room beside its own time. A booked meeting is a filled mark of its true length, a time on offer a dashed one. An empty day is a low row. The weekend is a gap. A phone has the same drawing with the names under the marks.

States: nothing planned (one tile that explains and begins), only past ones, several today, a meeting that is on now, two at once, a finished project, somebody who may only answer, loading, not loaded.

## Propose a meeting

Four questions in the order a person thinks of them: what for, who, how long, when. All but the first two are answered already: 45 minutes, in the next two weeks, online where the reader's account can, and otherwise in person. People stand as names with their faces, by company, and a press picks one. Whoever is only welcome, and whoever isn't on the project, are each one quiet press away. The button says what comes of it: "Find times for 4 people".

States: no calendar connected (a line that says what it changes, and the way to connect), somebody without an address, the longest names, 30 people on the project, in person without a place, sending, not sent.

## A proposal

The name of the page is the purpose. Each time is a tile: the day, the hour in large light digits, where it stands in the working day, then everybody who is needed by face with what they said. A name is written only where it changes what to do: whoever can't, and whoever hasn't answered. The same three tiles are what an invitee answers, with "Suits me" and "Doesn't suit me" in the place of the faces they may not see.

One line says "Everyone whose calendar was read is free". What lies under it (whose wasn't, what is tentative, why not earlier) unfolds.

States: looking for times; waiting for answers; one suits all; none suits all; no time is left in those days, with what would open it up; fewer than three; no calendar was read; being booked; a calendar that now shows busy; not booked, by each reason; booked; cancelled; the second and the last round; the reader is needed, is only welcome, or looks on as a manager.

## A guest's answer

No account, no menu, one hand. The purpose, then the times under each other. Each answer is kept as it is pressed and can be changed until the meeting is booked. The times are in the project's zone, which is named; where the phone is in another, its own time stands under each. It holds nothing of the project but the purpose, the length, who asks and the times.

States: to answer, partly, all answered, none of them suits, another round, booked, the link has ended, no connection.

## A meeting

Where the brief is long it is the page, and the hour stays at its head. Once the meeting is over the hour gives way to what was said: the place of the minutes is the first tile, and stays empty of words until there are any.

## Settings

An account is a row with its name, the address it is connected as, and one press. What Almodeer sees of it is two short lists that are read before connecting, not after: "It sees" and "It never sees". Working hours are seven bars, one a day, with the times of prayer cut out of them where they are kept free; the bars move as the hours are changed.

## Left out

- No month view and no calendar of the reader's own appointments. Outlook and Google do that, and Almodeer never reads what they hold.
- No agenda builder, no rooms, no repeating meetings, no reminders of our own.
- No count of who answered how fast, and no number of people who can't make a time. It names them, since a name is somebody to call.
- No badge on the menu. What waits is on Today.
