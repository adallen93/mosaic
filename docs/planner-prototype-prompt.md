# Build a prototype: a low-friction, colorful life-planning app

## Context

I want a personal planning app for setting goals and planning my days across a few areas of life. I've struggled to plan consistently for years. The one year I did it well, I used a colorful paper system, but the friction of paper wore me down.

I already built a habit-tracking app called **Habitat**, and I use it consistently. It takes under 30 seconds a day, it rewards consistency, and there's little penalty for missing a day. Its code is at `~/Home/Projects/habitat` (it's live at https://adallen93.github.io/habitat/).

**Use Habitat as your guide.** Before writing any code, read through its codebase and match its:
- tech stack, build setup, and deployment approach (it's on GitHub Pages)
- data storage approach
- visual style, component patterns, and overall feel

This new app is a **separate app**, not a feature of Habitat. Habitat is a scorecard of daily health touchpoints. This app is for goals and plans. Create it as a new sibling project, for example `~/Home/Projects/<new-app-name>`. Suggest a name if you have a good one.

## Core design principles

These matter more than any single feature. When in doubt, follow these.

1. **Low activation energy.** Daily use should take less than a minute. Every extra field or tap is a reason not to open the app.
2. **Wiggle room everywhere.** Too much structure makes me feel overwhelmed, and then I stop using the system. Nearly every field should be optional. Track completion rates, never all-or-nothing results.
3. **Never make me feel behind.** No notifications, no badges, no red dots, no "overdue" labels, no red at all for missed things. Missed days stay blank, not failed. Unfinished tasks quietly roll forward or fade away.
4. **Always start from today.** Coming back after two weeks away should feel as easy as day one. There's no backlog to clear and no going back to fill in past plans.
5. **Color is the reward.** Each life area has a color. The joy of the system is looking back and seeing a colorful record of attention across my life. Make the history views beautiful.
6. **Many ways to view the data.** In Habitat I've found multiple views and measures fun and insightful. Lean into that.

## Life areas

- I can create 3–5 areas, each with a name and a color.
- Suggested defaults (editable): Work, Family, Spiritual/Personal/Health, Community/Church/Service, Learning.
- **Balance doesn't mean touching every area every week.** I deliberately move between whichever areas need attention. Don't nudge me to "balance."

## Goal hierarchy

Four levels. **Each item has at most one parent, and linking to it is always optional.** Every item has an area: either inherited from its parent or picked directly. No level depends on another. I can plan a day with no weekly plan, or a week with no monthly plan.

| Level | Typical count | Optional parent | Notes |
|---|---|---|---|
| Yearly goal | 3–5 (about one per area at most) | none | Concrete goals, not themes. Can be edited or retired mid-year with no "failed" state. |
| Monthly goal | 1–2 (3 max) | a yearly goal | The month's "wildly important" outcomes. |
| Weekly goal | 2–4 | a monthly goal | Small and focused. **No day-by-day planning inside the weekly plan.** |
| Task (daily) | any | a weekly goal | Can also be logged after the fact (see below). |

Counts are soft guidance (gentle hints), not hard limits. The exception is monthly: show a gentle note after 3.

Progress should roll up automatically. For example, a yearly goal shows progress from its linked monthly goals, and those show progress from their linked weekly goals.

## Daily use: tasks and logging

A task and a log entry are **the same object at different stages**:

1. **Morning plan (optional):** add tasks. Each has optional fields: priority, time estimate, parent weekly goal or area.
2. **During the day:** mark a task done, and optionally record the actual time it took.
3. **Unplanned work:** I can quickly log something I did that I hadn't planned ("did X," with an area). It counts exactly like a completed task.
4. **Unfinished tasks** roll over quietly, or I can dismiss them. Never use guilt-inducing language.

Each week can have an optional **parking lot**: tasks I want to get to sometime that week. I pull from it each morning.

## Planning sessions

- **No fixed planning days.** I'll plan whenever, sometimes on weekends, sometimes on weekdays.
- Provide a **"Plan" tab or area** (find better UX wording if you can) that always shows the next sensible action: plan this week, plan next week, plan next month, and so on.
- **Missed periods:** if it's Thursday and the week has no plan, offer **"Plan the rest of this week."** Never offer to plan backwards or fill in past days.
- **Reminders:** at most, a subtle **gray banner** during the last week of the month: "Plan next month?" It should be easy to dismiss. Nothing else.
- **Target durations:** planning a week should take about 5 minutes, and planning a month about 10.

### Monthly planning flow
1. **Optional look-back on last month:** the colorful calendar, area balance, goal progress, and one reflection prompt ("What do you want more of?"). This is the emotional reward, so make it feel good.
2. **Pick 1–2 monthly goals,** with my yearly goals shown alongside as a compass to link to.

### Weekly planning flow
1. A brief glance at last week (optional).
2. Pick 2–4 weekly goals, with this month's goals shown to link to.
3. Optionally add items to the week's parking lot.

### Quarters
**Quarters are not a planning level.** Offer a quarterly look-back view only, with no planning required.

## Views and insights

Build several of these. Prioritize the first three for the prototype.

1. **Color calendar:** each day painted with the colors of the areas I worked on (similar to my old paper system). There should be month and year views.
2. **Area balance:** time or completions per area by week, month, quarter, and year. Present this descriptively, never as a judgment.
3. **Goal progress:** yearly → monthly → weekly roll-up.
4. **Estimate accuracy:** estimated vs. actual time, by area and by type of task (for example, "I underestimate Family tasks by 40%").
5. **Completion rates:** shown as rates over time, never as streaks that "break."

## Prototype scope

Build a working, polished prototype, not a full product:
- Areas setup
- Yearly, monthly, and weekly goals with optional linking
- Daily tasks plus quick logging, with priority, estimates, and actual time
- The Plan tab with "rest of this week/month" behavior and the gray month-end banner
- Color calendar, area balance, and goal progress views
- Data storage that follows Habitat's approach. Seed it with a few weeks of realistic sample data so the views can be judged right away (and make the sample data easy to clear).

## How to work

1. Read Habitat's codebase first and summarize what you'll reuse: the stack, storage, styling, and components.
2. Briefly propose the data model and screen list before building.
3. Build iteratively, testing as you go. Check it on a phone-sized viewport, since daily use will probably happen on my phone.
4. At the end, tell me how to run it locally and what you would build next.
