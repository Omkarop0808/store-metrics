# Date Rules

All dates use ISO calendar format `YYYY-MM-DD`, evaluated inclusively (`start <= date <= end`).

- **Week boundary:** Weeks start on **Monday** and end on **Sunday** (ISO-8601 week).
- **Last week:** The most recent **complete** Monday–Sunday week strictly before the current week.
  - Example: If reference date is `2025-10-27` (Monday), then **last week** is `2025-10-20` (Monday) through `2025-10-26` (Sunday).
  - Example: If reference date is `2025-10-23` (Thursday), then **last week** is `2025-10-13` (Monday) through `2025-10-19` (Sunday).
- **This month:** From the **1st day** of the reference date's calendar month through the **reference date** (inclusive).
  - Example: If reference date is `2025-10-27`, then **this month** is `2025-10-01` through `2025-10-27`.
- **Last month:** From the **1st day** to the **last day** of the calendar month immediately preceding the reference date's month.
  - Example: If reference date is `2025-10-27`, then **last month** is `2025-09-01` through `2025-09-30`.
- **Dataset default reference date:** `2025-10-27` (the latest `order_date` and `return_date` in the CSV).
- **Timezone:** Calendar dates in the CSV have no time-of-day component, so all comparisons are performed in UTC / lexical `YYYY-MM-DD` order to avoid off-by-one timezone shifts.
