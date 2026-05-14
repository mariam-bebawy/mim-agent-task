# mim-deploy — Deploy dev-agent to mimOE

Usage: `/mim-deploy`

Copy the current `dev-agent/src/mimoe-agent.js` into the mimOE image store, recompute the SHA-256 digest and byte size, update `image.json`, then restart mimOE. Finishes with a health-check to confirm the agent is live.

Resolve all paths relative to the project root (`new-project/`). Run commands from `dev-agent/` unless noted.

---

## Steps

Follow these steps in order.

### 1. Copy the agent file into the mimOE image store

Run:
```bash
cp dev-agent/src/mimoe-agent.js ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js
```

If the destination directory does not exist, tell the user that mimOE has not been set up yet and stop.

### 2. Compute SIZE and SHA-256

Run:
```bash
SIZE=$(wc -c < ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | tr -d ' ')
SHA=$(shasum -a 256 ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | awk '{print $1}')
echo "size=$SIZE sha256=$SHA"
```

Capture both values for the next step.

### 3. Update image.json with new digest and size

Run:
```bash
python3 -c "
import json, os
path = os.path.expanduser('~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/image.json')
d = json.load(open(path))
d['digest'] = 'sha256:$SHA'; d['size'] = $SIZE
json.dump(d, open(path,'w'), indent=2)
print('Updated image.json: digest=sha256:%s size=%s' % ('$SHA', '$SIZE'))
"
```

Substitute `$SHA` and `$SIZE` with the values from step 2.

### 4. Stop the running mimOE process

Run:
```bash
kill -TERM $(pgrep -f 'mimoe --work-dir') 2>/dev/null && echo "mimOE stopped" || echo "mimOE was not running"
```

### 5. Restart mimOE

Wait 3 seconds then start mimOE in the background:
```bash
sleep 3 && ~/.mimoe/bin/mimoe --work-dir ~/.mimoe > /tmp/mimoe.log 2>&1 &
echo "mimOE restarting (PID $!)"
```

### 6. Confirm the agent is live

Wait 5 seconds for mimOE to initialise, then run:
```bash
sleep 5 && curl -s http://localhost:8083/api/dev-agent/v1/health
```

If the response contains `"status"`, report success and show the JSON. If `curl` times out or returns an error, tell the user to check `/tmp/mimoe.log` for startup errors.
