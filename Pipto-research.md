# Pipto product research · From saving to doing

## A Reel worth cooking

Imagine saving a 25-minute paneer wrap Reel during a commute. The first useful thing Pipto can do is remember the link even when you have no time to write the recipe. Later, a search for “mint” should bring it back if you saved the ingredients. On Saturday, “Pick for me” can suggest it and you can add only what is missing to Tasks.

### What works in Android 1.2

1. Use Instagram’s share menu and open the Android app chooser. Select Pipto. If the chooser is unavailable, copy the link and add it under Food.
2. Review the title and collection, then save. The original link stays attached. Pipto recognises duplicate Instagram post IDs even when tracking codes differ.
3. To structure a recipe, paste the caption into Notes. Open Recipe details and use **Fill from notes**. Clear English or Hindi section headings work best. It fills empty fields only. Review the result, put each ingredient and step on its own line and add the time.
4. Filter by To try, Cooked or ≤ 30 min. Search also looks inside ingredients and steps. Pick for me selects from visible matches, preferring untried recipes.
5. Tick ingredients you already have and add the rest to Tasks. The same open task is skipped when the ingredient text matches after case and space normalization. Separate quantities are not combined.
6. Open Start cooking, move between steps, and finish to mark the recipe cooked. Pantry selections and step position last for the open view. The cooked status persists.

The phone receives what the sending app shares. A link alone contains no ingredient list. This build does not download videos, transcribe them, scrape captions or send recipes to an AI service. An unavailable or private original may stop opening. Saved recipe text remains usable offline.

## What informed this design

- [Android’s sharing guide](https://developer.android.com/training/sharing/receive) describes how to receive shared text. The receiving screen should give the user a chance to review incoming content.
- [ReciMe’s Instagram guide](https://recime.app/help/en/articles/11659005-import-from-instagram) describes the share-sheet workflow, the advantage of captions and limits around private accounts. Pipto uses a reviewable text parser.
- [Flavorish](https://www.flavorish.ai/blog/help-center-feature-related) connects social saves to groceries, cooking and weekly plans. That informed the actions on Pipto’s recipe page.
- [Raindrop](https://raindrop.io/) includes duplicate detection. Pipto compares common Instagram link variations before saving.

## Where to invest next

| Priority | Proposed experience | Why it helps |
|---|---|---|
| 1 | **Cook this weekend** with a date and reminder that opens the exact saved recipe | It closes the gap between saving and remembering. Extend the same action to travel, articles and movies. [Raindrop reminders](https://help.raindrop.io/reminders) are a useful reference. |
| 2 | **Recipe from screenshot** using on-device text recognition, with the image next to editable fields | It handles captions that cannot be copied. Require a review before saving quantities or timings. [Flavorish image import](https://www.flavorish.ai/blog/help-center-feature-related) illustrates the input method. |
| 3 | **Named kitchen timers** and a screen-awake switch in cooking mode | Cooking often means tracking more than one step. [Paprika](https://www.paprikaapp.com/) combines timers and ingredient tracking. |
| 4 | **Weekly meal plan** and a shared shopping list | Add selected meals to days and combine only compatible units. Ask before merging ambiguous ingredients. Sharing a live list would require account and sync work. |
| 5 | **Weekend picks** showing three older saves with Try, Later and Archive | Revisit a forgotten recipe, film or place without scrolling through the entire collection. Keep private content excluded. |
| 6 | **Travel boards** with map links, neighbourhoods and companions’ notes | Plan a day from saved places. [Google Maps lists](https://support.google.com/maps/answer/7280933) offer a useful model. |
| 7 | **Movie night** with a watchlist, watched date, rating and a random unwatched pick | Give the Movies section its own purpose. See [Letterboxd](https://letterboxd.com/welcome/). |

For motion, keep feedback short and tied to the action. A checkmark can confirm a completed task. A progress bar can show how far a cook has got. Stop decorative movement for users who request reduced motion.

## How to evaluate

Try ten real Reels across link-only shares, written captions, mixed Hindi and English, repeat shares, and expired links. Check whether each save is easy to find again. Measure time to save, corrections needed after parsing and the number of saved recipes actually cooked over two weeks. Use a voluntary diary first. No analytics or tracking is needed for this test.
