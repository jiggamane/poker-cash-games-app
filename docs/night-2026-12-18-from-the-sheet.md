# 18 December: a night entered from the owner's spreadsheet

Played on Friday 18 December, recorded on paper, not in the app. Written to the
live project on 21 December at the owner's word ("can fake the buyins/rebuys if
we can't do without them"). Session `3ffef3d3-1909-4132-8a5c-d9b6507a3bda` in
Kaklebi, settled.

## What is real and what is not

- **Real, from the sheet:** each player's result, the ₾1,200 food fronted by
  Vahicka and how it was split, the 10% piggy bank.
- **Made up:** the times (14:00–22:00 UTC) and the buy-ins. Each loser bought in
  exactly their loss and counted nothing; each winner bought in ₾500 and
  counted ₾500 plus their win. One buy-in per player, no rebuys. Any figure
  about buy-ins or time for this night means nothing.
- **Xuro** was not in Kaklebi and was added (`ce8c222f-…`).

## The sheet, and the settlement

| | Result | Food | Piggy 10% | Final |
|---|---|---|---|---|
| Rati | +13,700 | 600 | 1,370 | +11,730 |
| Vahicka | +7,500 | 350 | 750 | +7,600 (+2,520 piggy he holds, +1,200 food back) |
| Gega | +4,000 | 150 | 400 | +3,450 |
| Goga | +1,900 | 100 | exempt | +1,800 |
| Andro | −11,800 | | | −11,800 |
| Oto | −8,500 | | | −8,500 |
| Shono | −6,500 | | | −6,500 |
| Xuro | −300 | | | −300 |

The food shares are the sheet's own, typed against each name
(`manualCharges`), not the engine's by-win split (which gives 610/330/180/80).
Settled with `closeOf()` under the group's two rules as the server holds them,
rounding to tens: ₾3,720 off the table, `verifyNight` ok (194 checks). Transfers:
Andro → Rati 11,730 · Andro → Vahicka 70 · Oto → Vahicka 8,500 · Shono → Gega
3,450 · Shono → Goga 1,800 · Shono → Vahicka 1,250 · Xuro → Vahicka 300.

Phones take it on their next pull of settled nights; nothing was sent to a
phone directly.
