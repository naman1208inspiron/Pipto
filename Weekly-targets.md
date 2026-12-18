# Pipto 1.3 · Weekly targets and evening review

## The problem

A saved idea, a task and a repeated commitment need different interactions. Saving a paneer recipe takes one tap. Buying paneer has a due date. Cooking one new recipe each week for eight weeks needs a fresh count and a visible finish. The design keeps these actions together in Tasks without creating eight copies of a task.

The goal is to make three questions easy to answer. What did I plan for this week? How much have I actually done? What is worth my attention tonight?

## What informed the design

| Reference | Observed pattern | Pipto decision |
| --- | --- | --- |
| [Todoist recurring dates](https://www.todoist.com/help/todoist/troubleshooting/does-todoist-support-start-dates-qhqlgZhk) | A schedule can have a start, an end or no fixed end. | Offer a first week, quick durations, any final week and an ongoing option. |
| [Streaks](https://streaksapp.com/) | A habit can have a weekly frequency. | Count sessions flexibly. Three gym visits can happen on any days. |
| [TickTick weekly habits](https://help.ticktick.com/articles/7055780404896202752) | A weekly overview shows progress across habits. | A Home shortcut leads to the weekly planner, with current totals and six weeks of history. |
| [Android haptic guidance](https://developer.android.com/develop/ui/views/haptics/haptic-feedback) | System interaction feedback respects device haptic settings. | Use the system confirmation effect for check-ins and a lighter response for undo. Keep visual confirmation available. |
| [Android notification permissions](https://developer.android.com/develop/ui/compose/notifications/notification-permission) and [alarm scheduling](https://developer.android.com/develop/background-work/services/alarms) | Android controls notification access and can batch inexact alarms. | Ask on opt-in, offer a local time and keep the evening summary separate from explicit task reminders. |

## How to plan

1. Open **Weekly targets** on Home or select **Tasks → Weekly targets**. Tap **Add target**.
2. Enter a name and check-ins per week. Use one for a single milestone, three for three sessions or a custom integer up to 9,999.
3. Select any day in the first week. Choose one, four, eight or twelve weeks, **Through a date…**, or **Every week until stopped**. The preview shows the inclusive range from Monday through Sunday.
4. Tap ✓ after each session. Tap − to undo an accidental check-in. The target turns green when the quota is reached. A new week begins with zero check-ins. Missed sessions do not increase the next quota.
5. Tap the date range to jump to another week. Use the arrows for adjacent weeks. Only the current week permits logging. The six-week chart shows completed targets over all scheduled targets for each week.
6. Open the three-dot menu on a target to adjust its quota or end week. Earlier counts and quotas are preserved. Deletion removes the whole series, including history, after confirmation. To stop with history intact, set the end date to this week.
7. For different goals in different weeks, create one-week targets in those weeks. For a task due once on a specific date, use **Tasks → + → Due date**.

A target counts check-ins, not distinct calendar days. You can log two sessions on the same day. A check-in is manual. Cooking a recipe or ticking a regular task does not silently increment a weekly target.

### Reading the progress ring

For a goal of 3 walks, 5 reading sessions and 1 recipe, the total is 9 check-ins. Logging 1 walk, 2 reading sessions and the recipe gives 4/9 or 44%. One of the three targets is complete. The ring counts check-ins and the heading counts completed targets. Extra historical check-ins above a reduced quota cannot push progress above 100%.

## Evening notification policy

Turn on **Tasks → bell → Remind me about unfinished work** and allow Android notifications. The initial local time is **8 PM**. Pick a different time if desired. Settings also contains the same controls and a haptics switch.

| Situation at review time | Outcome |
| --- | --- |
| Open task due today or overdue | Included |
| Open task with no date or reminder | Included, including groceries added to Tasks |
| Future due date | Excluded until that local date |
| No due date, with a future reminder date | Excluded until the reminder date |
| Both due date and reminder | The due date controls the summary. The explicit reminder remains independent. |
| Task finished, deleted, or weekly quota met | Excluded |
| Unfinished weekly target | Included on Sunday by default or every evening if Daily is selected |
| Upcoming or expired target | Excluded |
| Only custom checklists, notes or private cards | No evening reminder |
| Nothing pending | No notification |
| Several outstanding items | One count-only summary. Tapping opens Due tasks, or Weekly targets if only weekly work is open. |

The app schedules a local Android alarm and reads a projection of dates and weekly completion flags from the encrypted metadata row at delivery. It schedules the following local day and handles reboot, clock, time-zone and package changes. It suppresses repeat alerts on the same calendar day and alerts delayed by two hours or more. Android may delay or suppress delivery because of permission, battery restrictions or force-stop. The laptop preview cannot deliver Android reminders.

Task titles are omitted from the evening summary. Explicit individual reminders still display the task title. No network, remote account or analytics service is required. Encrypted backups include the targets, history, due dates and timing preferences. Restoring keeps the receiving device’s current review opt-in.

## Product validation

Use a two-week trial. Record results manually on the device with synthetic examples.

| Question | Measure | Initial acceptance criterion |
| --- | --- | --- |
| Can a user set a finite goal without help? | Time from Home to saving a four-week goal | Under 45 seconds after first use |
| Is logging effortless? | Actions from Home | Open the planner and tap once on the chosen goal |
| Is the progress display understandable? | Ask how many goals are met and sessions are left | Correct answers for mixed quotas |
| Are reminders useful? | Count duplicates, completed-only alerts and skipped open reviews | Zero duplicates or completed-only alerts. Investigate delays separately from logic. |
| Is history trustworthy? | Compare each weekly result with a written record | Correct through Monday, after editing and after encrypted restore |

### Device acceptance checklist

- Update the existing installation without uninstalling. Back up important data first.
- Create two targets. Complete one and undo a check-in. Confirm a distinct tactile response, then turn off haptics in Settings and repeat.
- Give one task a future due date and leave another open today. Enable the evening review for a few minutes ahead and put the phone to sleep. Check that the summary contains only the eligible count. Allow for Android alarm batching.
- Tap the alert while Pipto is locked. Authenticate and verify the Due list. Finish the task and confirm that an empty summary is cleared.
- On another day, complete all due work before the review. Confirm silence. Try Daily weekly alerts with one unmet target and no ordinary tasks.
- Check that a reboot retains the next reminder and that a backup restored on a test device preserves each week’s progress.

### Follow-up priorities

First validate notification timing and the distinction between session counts and days. Consider a distinct-days mode, optional links from completed tasks and recipes to selected targets, an Android home-screen widget and a snooze action. Each should preserve manual control and avoid double counting.
