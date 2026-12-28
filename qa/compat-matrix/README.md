# Versioned bridge release matrix
Source base: #67 remote head 44e61644acfea8652affe9e9351d85215117eab3. Retain exact commits #65 be84e1dd41184f6f3238ada95677ab9ec597a064 and #66 f6faa8c2abccf3eb763079f43d648eabf4b763b8 locally (fetch read-only by exact ref if required). Run in this folder:
    python3 prepare_base_programs.py
    python3 prepare68.py
    node --experimental-strip-types matrix-server.mjs > matrix-node.log 2>&1 & pid=$!
    # wait for matrix-node.log to contain origin before running browser; same executor/terminal:
    POS_CHROMIUM_EXECUTABLE=/path/to/chromium python3 compat-browser.py
    kill "$pid"
All programs selected via SHA-bound Git tree; local HTTP only; fake Deno service env and provider; #68 public program-only assets exported from exact build and fingerprint validated by test. Matrix baseline package can also materialize in /tmp/pos-release-matrix-20261229. No real Google, credentials, config, external network or writes.
