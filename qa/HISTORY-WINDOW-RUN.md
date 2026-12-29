# Reproducible QA
From this exact candidate checkout with parent #66 f6faa8c2abccf3eb763079f43d648eabf4b763b8 retained (shallow fetch sufficient):
    node --experimental-strip-types --test planner-source/*.test.mjs
    POS_CHROMIUM_EXECUTABLE=/path/chromium python3 qa/history_browser.py
    POS_CHROMIUM_EXECUTABLE=/path/chromium python3 qa/history_cache.py
    CHROMIUM_EXECUTABLE=/path/chromium python3 scripts/planner-goal-archive-browser.py
    POS_CHROMIUM_EXECUTABLE=/path/chromium python3 qa/cap_continued_browser.py
Python needs installed Playwright; existing Chromium can be reused. Exact static candidate files are served localhost; previous SW cache uses git show exact #66. Synthetic services deny all external network. Actual Edge handler is unit-run with fake Deno environment and mock HTTP (no production data/credentials). All local screenshots are actual browser render of synthetic records.
