# SprayLog test plan

How we test SprayLog, what is automated, and what we still check by hand.
Short version: the rules and the API were tested **while we built them** (unit and API tests). The last part of the work
focused on **end-to-end (E2E) tests** and **manual checks** for what a test cannot see (how the screen looks).

## 1. What we test

**In scope** (the five use cases of the challenge):

- **UC1** List jobs and filter them by status (the screen also has search and sort).
- **UC2** Create a job. The tank size comes from the drone model. A new job starts as `PLANNED`. Wind is optional.
- **UC3** Job detail: total volume, tank loads, and the alert "High wind, drift risk" when wind is 10 mph or more.
- **UC4** Edit a job and move its status forward: `PLANNED` -> `IN_PROGRESS` -> `COMPLETED`.
  To start or to complete a job, the wind must be filled in and below 15 mph. A `COMPLETED` job is read only.
- **UC5** Delete a job (soft delete: the row stays in the database but is hidden).
- Also: input validation, the error format `{ error: { code, message } }`, accessibility, small screens, high contrast theme.

**Out of scope:** login, many users at the same time, speed and load tests, browsers other than the ones in section 8.

## 2. Test levels

| Level                    | Where                              | What it checks                                                                                           | When it was written                    |
| ------------------------ | ---------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Unit (shared)            | `packages/shared`                  | The business rules: total, tank loads (round up), wind limits (10 and 15 mph), status order, Zod schemas | During development, with each rule     |
| Unit and API (API)       | `apps/api/test`                    | Each endpoint on a real PostgreSQL test database: status codes, error format, filters, soft delete       | During development, with each endpoint |
| Web components and pages | `apps/web/src`                     | Each component and each page: states, forms, messages, modals, navigation, one accessibility (axe) check | During development, with each screen   |
| **E2E**                  | `e2e/tests` (Playwright, Chromium) | Real browser + real API + real database. The main user flows (section 5)                                 | After the features were done           |
| **Manual**               | Checklist in section 7             | Things a test cannot judge: layout on small screens, focus ring, contrast                                | Before delivery                        |

We do not repeat the same rule at every level. The business rules are tested once, in `shared`.
The API tests check that the rules are connected. The web and E2E tests check what the user sees.

`npm test` runs everything (unit tests, then E2E). `npm run test:unit` runs only the unit and API tests.

## 3. Main risks

| Risk                                                | Why it matters                            | Where we test it                                                          |
| --------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| Wrong wind limit (10 and 15 mph)                    | A job starts or ends in unsafe wind       | `shared` (limits 9.9 / 10 and 14.9 / 15), API, E2E (start and complete)   |
| Tank loads rounded down                             | The pilot orders too little product       | `shared`, E2E (105 acres = 20 loads, 106 acres = 21 loads)                |
| Status goes back or skips a step                    | The job history is wrong                  | `shared`, API (409), E2E                                                  |
| A completed job is changed                          | Work that is done must not change         | API (409), web, E2E                                                       |
| Data lost by mistake                                | A delete cannot be undone by the user     | API (soft delete), E2E (cancel keeps the job)                             |
| The form accepts bad data or hides the error        | The user is stuck                         | `shared` schemas, API (422), web, E2E (error summary)                     |
| The API and the screen do not agree                 | Confusing messages                        | One shared schema package used by both; E2E crosses both                  |
| The screen is hard to use (small screens, contrast) | About a quarter of the grade is UI and UX | axe checks in web tests, manual checklist (section 7)                     |
| Tests change real data                              | We lose the development data              | Three separate databases (section 4); E2E refuses to run on the wrong one |

## 4. Test data

- **Three databases:** `spraylog` (development), `spraylog_test` (API tests), `spraylog_e2e` (E2E).
  The E2E and API setups refuse to run on the development database.
- **Seed** (`npm run db:seed`): six jobs. North 40 (`PLANNED`, no wind), River Bottom (`PLANNED`, 6 mph),
  Hilltop Pasture (`IN_PROGRESS`, 8 mph), East Quarter (`IN_PROGRESS`, 11.5 mph), Creek Side (`COMPLETED`, 6.5 mph),
  South Field (`COMPLETED`, 12 mph). The seed checks that no job breaks the wind rules.
- **API tests** create their own rows. **Web tests** use fake data and a fake API.
- **E2E tests** only read the seed jobs. When a test changes something, it first creates its own job through the API,
  with a unique name, and deletes it at the end.
- **Edge values** used in the tests: wind 0, 9.9, 10, 14.9, 15, empty and negative; area and rate at the minimum and above the maximum; unknown drone; ids that are not positive numbers.

## 5. E2E tests (automated, 11)

| Test file                       | What it does                                                                                         | Scenario |
| ------------------------------- | ---------------------------------------------------------------------------------------------------- | -------- |
| `create-job.spec.ts`            | Create a job in the form and find it in the list as Planned                                          | S1       |
| `create-job-validation.spec.ts` | Send an empty form: error summary and one message per field; wind -1 shows an error                  | S2       |
| `filter-jobs.spec.ts`           | Filter by Completed; a search with no result shows the empty message                                 | S4       |
| `job-detail.spec.ts` (2)        | 105 acres = 210 gal and 20 loads, alert at 10 mph; 106 acres = 212 gal and 21 loads, no alert at 9.9 | S5, S6   |
| `job-lifecycle.spec.ts` (2)     | Start with no wind: modal, 15 refused, 14.9 accepted; saved 15 mph blocks the button; then complete  | S7, S8   |
| `completed-job.spec.ts`         | A completed job has no Edit and no advance button, but can be deleted                                | S9       |
| `edit-job.spec.ts`              | Change the pilot name, see "Job updated", status stays the same                                      | S10      |
| `delete-job.spec.ts`            | Cancel keeps the job; confirm removes it; the old address shows "not found"                          | S11      |
| `back-keeps-filters.spec.ts`    | Header Back returns to the list with the filter still on                                             | S15      |

Run them with `npm run test:e2e`. Use `npm run test:e2e:ui` to watch them in the browser.

## 6. Not automated yet: automate or keep manual?

These scenarios have no E2E test today. Some have a web test already. This is our choice for each one.

| Scenario                                                    | Covered now by  | Decision          | Why                                                                                                  |
| ----------------------------------------------------------- | --------------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| S13 Server is unreachable                                   | Web state tests | **Automate next** | Playwright can block the API calls. We test the error message and the retry in a real browser        |
| S3 Tank size follows the drone model                        | Web form test   | **Automate next** | A wrong tank size gives wrong tank loads. One small test for the three drones                        |
| S12 Unknown job or page                                     | Web route tests | **Automate next** | Easy: open `/jobs/9999`, `/jobs/abc` and `/nothing` and check the "not found" page and the link back |
| S14 High contrast persists                                  | Web theme test  | **Automate next** | Easy: switch the theme, reload the page, check that the theme is still on                            |
| How the screen looks (focus ring, spacing, contrast by eye) | -               | **Keep manual**   | A test cannot judge looks. Automatic screenshots would break on every small change                   |
| Real phone                                                  | -               | **Keep manual**   | Needs a real device                                                                                  |

If we have time we add the "Automate next" tests, in the order of the table (risk first). Each one that is done moves to section 5.

## 7. Manual checklist

Run in a browser, in both themes (standard and high contrast), with the app on the seed data.
Write the result (pass or fail) next to each line before delivery.

1. **Layout** at 320, 360, 390, 768 and 1280 px: no horizontal scroll; the action bar is at the bottom on small screens and at the top right on desktop.
2. **Focus ring** is visible on every control, also on the green header (it is white there).
3. **High contrast theme:** text and borders are easy to read; status is never shown by color alone.

## 8. Browsers and devices

- **Automated:** Chromium (Playwright) and jsdom (Vitest).
- **Manual:** current Chrome and Firefox on desktop (1280 px); Chrome device mode at 320, 360, 390 and 768 px. One real phone if possible.

## 9. Entry and exit criteria

**Entry (we can start testing a change):** the code builds, and `npm run lint`, `npm run format:check` and `npm run typecheck` pass. The database is running.

**Exit (ready to deliver):**

- `npm test` is green (unit, API, web and E2E), and CI is green on the pull request. The E2E job of CI runs after the merge to main, or by hand.
- No open serious defect (wrong data, unsafe completion, lost data, a screen that does not work).
- The manual checklist in section 7 was run on the final version and the result is written down.

## 10. Status

| Item                 | Count at the last check |
| -------------------- | ----------------------- |
| Shared unit tests    | 256                     |
| API tests            | 714                     |
| Web tests            | 583                     |
| E2E tests            | 11                      |
| Manual checklist run | not run yet             |

## Appendix A. Scenarios in Given / When / Then (BDD)

The main flows in plain steps. They are the base of the E2E tests and of the manual checks.
Priority: **P1** must pass to deliver, **P2** should pass, **P3** nice to have.
"Risk if missing" is what can reach the user if no test covers it.
"Tested now by" is the main level. An E2E test checks the main steps of a scenario; the web and API tests check the details.

| #   | Scenario                                      | Prio | Risk if missing                                                                  | Tested now by |
| --- | --------------------------------------------- | ---- | -------------------------------------------------------------------------------- | ------------- |
| S1  | Create a job and see it in the list           | P1   | The core use case breaks between form, API and database without anyone noticing  | E2E           |
| S2  | Creation rejects invalid input                | P1   | Bad data is stored, or the user is stuck without knowing which field is wrong    | E2E           |
| S3  | Tank size follows the drone model             | P1   | Wrong tank size gives wrong tank loads, so product is under-ordered              | Web test      |
| S4  | Filter the list by status                     | P1   | A pilot sees the wrong jobs, or a filter hides work                              | E2E           |
| S5  | Detail shows total volume and tank loads      | P1   | Wrong numbers on the screen the pilot trusts in the field                        | E2E           |
| S6  | High wind alert at the 10 mph boundary        | P1   | Missing drift warning, or a false one that teaches users to ignore it            | E2E           |
| S7  | Start a job: confirmation, wind below 15 mph  | P1   | A job is started in unsafe wind or with no wind reading, or without confirmation | E2E           |
| S8  | Complete a job: wind is required and below 15 | P1   | A job is completed in unsafe wind or with no wind reading                        | E2E           |
| S9  | A completed job is read-only                  | P1   | History is edited or advanced after the work is done                             | E2E           |
| S10 | Edit a job                                    | P2   | Changes are lost or the detail shows stale values                                | E2E           |
| S11 | Delete with confirmation                      | P1   | Accidental or silent data loss; deleted jobs still visible                       | E2E           |
| S12 | Unknown job or page                           | P3   | Blank screen or crash on a bad link                                              | Web test      |
| S13 | The server is unreachable                     | P2   | The user sees a blank page or a raw error and cannot retry                       | Web test      |
| S14 | High contrast theme persists                  | P3   | Low-vision users lose the theme on every visit                                   | Web test      |
| S15 | Header Back keeps the list filters            | P3   | The user loses the filter after every visit to a job                             | E2E           |

```gherkin
Feature: Spray jobs

  Background:
    Given the database holds the six seed jobs

  # S1 (P1)
  Scenario: Create a job and see it in the list
    Given I am on the job list
    When I choose "New job"
    And I fill in field name, crop, product, pilot, drone model, application rate, area and date
    And I submit the form
    Then I am back on the job list
    And I see a confirmation message
    And the new job appears with the status "Planned"

  # S2 (P1)
  Scenario: Creation rejects invalid input
    Given I am on the New job form
    When I submit it empty
    Then I see an error summary that links to each invalid field
    And each invalid field shows its message
    And no job is created
    When I enter a wind speed of -1 or a text value
    Then the wind field shows an error and the form is not sent

  # S3 (P1)
  Scenario Outline: Tank size follows the drone model
    Given I am on the New job form
    When I choose the drone model <model>
    Then the tank size field shows <tank> and cannot be edited

    Examples:
      | model     | tank     |
      | Agras T50 | 10.5 gal |
      | Agras T40 | 10.5 gal |
      | Agras T25 | 5.3 gal  |

  # S4 (P1)
  Scenario: Filter the list by status
    Given I am on the job list
    When I filter by "Completed"
    Then I only see Creek Side and South Field
    And the counts next to each status still show the totals
    When I search for a name that matches nothing
    Then I see the "no matches" message and a way to clear the filters

  # S5 (P1)
  Scenario: Detail shows total volume and tank loads
    Given a job with the Agras T50 (10.5 gal tank), application rate 2 gal/acre and area 105 acres
    When I open its detail
    Then the total volume is 210 gal
    And the tank loads are 20
    And with an area of 106 acres the total is 212 gal and the loads are 21 (rounded up)

  # S6 (P1)
  Scenario Outline: High wind alert at the boundary
    Given a job with wind <wind> mph
    When I open its detail
    Then the "High wind, drift risk" alert is <visible>

    Examples:
      | wind | visible    |
      | 9.9  | not shown  |
      | 10   | shown      |
      | none | not shown  |

  # S7 (P1)
  Scenario: Start a job with confirmation
    Given I am on the detail of River Bottom, which is "Planned" with 6 mph
    When I choose "Start job"
    Then a confirmation shows the change from "Planned" to "In Progress"
    When I cancel
    Then the job is still "Planned"
    When I choose "Start job" again and confirm
    Then the job is "In Progress"
    And I cannot go back to "Planned"

  # S7b (P1)
  Scenario Outline: Start a job needs a wind below 15 mph
    Given a "Planned" job with <saved wind>
    When I choose "Start job"
    Then <result>

    Examples:
      | saved wind | result                                                              |
      | no wind    | a modal asks for the wind; entering 14.9 starts the job             |
      | no wind    | entering 15 shows "Wind must be below 15 mph." and the job stays Planned                    |
      | 15 mph     | the button is disabled and "Advance blocked" explains why                    |
      | 15 mph     | after editing the wind to 14.9 the job can be started               |

  # S8 (P1)
  Scenario Outline: Complete a job needs a wind below 15 mph
    Given an "In Progress" job with <saved wind>
    When I choose "Mark as Completed"
    Then <result>

    Examples:
      | saved wind | result                                                              |
      | no wind    | a modal asks for the wind; entering 14.9 completes the job          |
      | no wind    | entering 15 shows "Wind must be below 15 mph." and the job stays In Progress   |
      | 6 mph      | the confirmation completes the job                                  |
      | 15 mph     | the button is disabled and "Advance blocked" explains why        |

  # S9 (P1)
  Scenario: A completed job is read-only
    Given I am on the detail of Creek Side, which is "Completed"
    Then there is no Edit button and no advance button
    And the delete action is still available
    And opening /jobs/<id>/edit directly does not allow saving changes

  # S10 (P2)
  Scenario: Edit a job
    Given I am on the detail of an "In Progress" job
    When I choose "Edit", change the pilot name and save
    Then I see "Job updated"
    And the detail shows the new pilot name
    And the status is unchanged

  # S11 (P1)
  Scenario: Delete with confirmation
    Given I am on the detail of a job
    When I choose the delete icon
    Then a confirmation asks me to confirm the deletion
    When I cancel
    Then the job is still there
    When I delete it and confirm
    Then I am back on the list and the job is gone
    And opening its old address shows "not found"

  # S12 (P3)
  Scenario: Unknown job or page
    When I open /jobs/abc, /jobs/9999 or /nope
    Then I see a "not found" message with a button back to the jobs

  # S13 (P2)
  Scenario: The server is unreachable
    Given the API is stopped
    When I open the job list
    Then I see an error message with a retry action
    When the API is back and I retry
    Then the list loads

  # S14 (P3)
  Scenario: High contrast theme persists
    When I switch to high contrast and reload the page
    Then the high contrast theme is still on

  # S15 (P3)
  Scenario: Header Back keeps the list filters
    Given I filtered the list by "In Progress" and opened a job
    When I press the header Back button
    Then I am on the list and the "In Progress" filter is still applied
```
