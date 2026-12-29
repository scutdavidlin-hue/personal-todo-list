# 可重复运行
须已签出候选，并保留 Git 下 #65 精确基线 commit；安装 Playwright 和已有本地 Chromium，设置 POS_CHROMIUM_EXECUTABLE。所有 HTTP localhost + synthetic fixture, 外网阻断，生产完全不访问。
    POS_CHROMIUM_EXECUTABLE=/path/to/chromium python3 qa/cap_browser.py
    node --test planner-source/*.test.mjs
    CHROMIUM_EXECUTABLE=/path/to/chromium python3 scripts/planner-goal-archive-browser.py
四个分组依次为 #65(6600)；候选6600、1320、132。运行记录和截图在 qa/。候选程序来自 repository 当前编译产物；基线程序 git show 精确commit，不使用旧工作目录。网络延迟模型非Google实测。
