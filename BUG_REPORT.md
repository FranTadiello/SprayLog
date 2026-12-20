# Bug report: `planJob`

A teammate wrote `planJob` for SprayLog. I reviewed it against the business rules of the challenge (section 2) and found **8 bugs**.
The function is kept unchanged in [`bug-hunt/planJob.ts`](bug-hunt/planJob.ts). Each bug has a failing test in
[`bug-hunt/planJob.bugs.test.ts`](bug-hunt/planJob.bugs.test.ts).

```sh
npm run test:bugs    # fails on purpose: 14 failing tests, one or more per bug
npm test             # does not run these tests, so it stays green
```

I also ran the same tests against a correct version of the function, and all 14 passed. So the tests check the rules, not a detail of the bad code.

**Which rules I used.** Every bug here is judged against the rules written in the challenge PDF (section 2), and only those. SprayLog
itself has one rule that the PDF does not ask for: a job also needs a wind reading below 15 mph to **start**, not only to complete.
That extra rule is a choice of this project, and I did not use it to call anything a bug. BUG-05 and BUG-06 are about **completing** a
job, which is what the PDF says.

## Summary

| ID     | Title                                         | Severity | Priority |
| ------ | --------------------------------------------- | -------- | -------- |
| BUG-01 | Total volume is rounded to a whole number     | High     | P1       |
| BUG-02 | Tank loads are rounded to the nearest, not up | High     | P1       |
| BUG-03 | Tank loads are counted from the rounded total | Medium   | P2       |
| BUG-04 | No high wind alert at exactly 10 mph          | High     | P1       |
| BUG-05 | A job can be completed at exactly 15 mph      | Critical | P1       |
| BUG-06 | A job can be completed with no wind reading   | Critical | P1       |
| BUG-07 | No input validation                           | High     | P1       |
| BUG-08 | An unknown drone model gives `NaN` tank loads | Medium   | P2       |

Severity is the impact on the user or on safety. Priority is how soon we should fix it.

**A note about Severity and Priority.** I do not know the spraying business well enough to rank these myself. The values above are a first
proposal, written with the help of an AI assistant, and they make sense to me, but I cannot back them with real operational knowledge
(for example, how costly it is to mix the wrong amount of product, or how often wind decides a flight). The bugs themselves, the
expected results and the tests do not depend on these two columns. Someone who knows the operation should review them.

---

## BUG-01 · Total volume is rounded to a whole number

- **Severity / priority:** High / P1
- **Rule:** total volume = rate x area, rounded to **2 decimals**.
- **Input:** `planJob(2.5, 3, "T50")`
- **Expected:** `totalGal` is `7.5`.
- **Actual:** `totalGal` is `8`. The code uses `Math.round(...)`, which drops the decimals.
- **Impact:** the pilot mixes the wrong amount of product (here 0.5 gal too much). On big areas the error grows.
- **Suggested fix:** round to 2 decimals, for example `Math.round(rate * acres * 100) / 100`. Watch the floating point noise (`0.1 * 3`).
- **Test:** `BUG-01`.

## BUG-02 · Tank loads are rounded to the nearest, not up

- **Severity / priority:** High / P1
- **Rule:** tank loads = total volume / tank size, **rounded up** (a partial load is still a load).
- **Input:** `planJob(2, 11, "T50")`: 22 gal with a 10.5 gal tank.
- **Expected:** `tankLoads` is `3` (22 / 10.5 = 2.1).
- **Actual:** `tankLoads` is `2`. The code uses `Math.round`, so every fraction below `.5` is lost.
- **Impact:** the pilot prepares too few loads, and the last part of the field stays without product.
- **Suggested fix:** use `Math.ceil`. Clean the division first, so `15.9 / 5.3` (`3.0000000000000004`) is 3 loads and not 4.
- **Test:** `BUG-02`.

## BUG-03 · Tank loads are counted from the rounded total

- **Severity / priority:** Medium / P2 (it comes from BUG-01, but it is not fixed by fixing BUG-02 alone)
- **Rule:** tank loads use the real total volume.
- **Input:** `planJob(8.5, 2.5, "T50")`: the real total is 21.25 gal.
- **Expected:** `tankLoads` is `3`. Two tanks hold 21 gal, and 0.25 gal is still left.
- **Actual:** `tankLoads` is `2`, because the code divides the **rounded** total (21), not 21.25.
- **Impact:** the same as BUG-02, in a case that stays wrong even if `Math.ceil` is used.
- **Suggested fix:** calculate the loads from the unrounded total (or the 2 decimal total), and never from an integer.
- **Test:** `BUG-03`.

## BUG-04 · No high wind alert at exactly 10 mph

- **Severity / priority:** High / P1
- **Rule:** wind of **10 mph or more** shows "High wind, drift risk".
- **Input:** `planJob(2, 10, "T50", 10)`
- **Expected:** `highWind` is `true`.
- **Actual:** `highWind` is `false`. The code uses `> 10`, not `>= 10`.
- **Impact:** the drift warning is missing exactly at the limit.
- **Suggested fix:** `windMph !== undefined && windMph >= 10`. Keep the limit as a named constant.
- **Test:** `BUG-04`.

## BUG-05 · A job can be completed at exactly 15 mph

- **Severity / priority:** Critical / P1
- **Rule:** a job with wind of **15 mph or more** cannot be completed.
- **Input:** `planJob(2, 10, "T50", 15)`
- **Expected:** `canComplete` is `false`.
- **Actual:** `canComplete` is `true`. The code uses `<= 15`, not `< 15`.
- **Impact:** a safety rule is broken at the limit.
- **Suggested fix:** `windMph < 15`.
- **Test:** `BUG-05`.

## BUG-06 · A job can be completed with no wind reading

- **Severity / priority:** Critical / P1
- **Rule:** wind is **required** to complete a job.
- **Input:** `planJob(2, 10, "T50")` (no wind)
- **Expected:** `canComplete` is `false`.
- **Actual:** `canComplete` is `true`. The code treats "no wind" as "OK" (`windMph === undefined || ...`).
- **Impact:** the wind check is skipped when nobody entered the wind.
- **Suggested fix:** `windMph !== undefined && windMph < 15`.
- **Test:** `BUG-06`.

## BUG-07 · No input validation

- **Severity / priority:** High / P1
- **Rules:** rate is more than 0 and at most 10 gal/acre. Area is more than 0 and at most 2,000 acres. Wind cannot be negative.
- **Inputs:** `planJob(0, 10, "T50")`, `planJob(11, 10, "T50")`, `planJob(-2, 10, "T50")`, `planJob(2, 0, "T50")`, `planJob(2, 2001, "T50")`, `planJob(2, NaN, "T50")`, `planJob(2, 10, "T50", -5)`
- **Expected:** every call is rejected with a clear error.
- **Actual:** every call returns a result, with zero, negative or `NaN` values.
- **Impact:** bad data goes into the calculation and the user sees a wrong plan without any message.
- **Suggested fix:** validate all inputs at the start and throw, or use one shared schema (as the SprayLog API does with Zod).
- **Test:** `BUG-07` (7 cases).

## BUG-08 · An unknown drone model gives `NaN` tank loads

- **Severity / priority:** Medium / P2
- **Rule:** the drone is one of the three known models (T50, T40, T25).
- **Input:** `planJob(2, 10, "T99")` (a value that can come from a request, because TypeScript types are removed at run time)
- **Expected:** the call is rejected.
- **Actual:** `TANK_GAL["T99"]` is `undefined`, so `tankLoads` is `NaN`, and the call does not fail.
- **Impact:** `NaN` reaches the screen or the database.
- **Suggested fix:** check that the drone exists in the table, and throw an error if it does not.
- **Test:** `BUG-08`.

---

## How SprayLog avoids these bugs

The real app does not use `planJob`. The rules live once, in `packages/shared`:

- Total volume and tank loads: `calcTotalGal` and `calcTankLoads` (2 decimals, round up, float noise handled).
- Wind: the 10 mph and 15 mph limits are named constants, and the API checks the wind when a job completes (the rule of the PDF). SprayLog
  also checks it when a job starts, which is an extra rule of this project, not of the PDF.
- Input: Zod schemas check every field in the API and in the form, with the limits of the challenge.
- Tests: the limits (9.9 / 10 and 14.9 / 15) and the rounding cases are tested in `packages/shared`.
