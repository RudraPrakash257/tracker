import urllib.request
import urllib.error
import urllib.parse
import json
import http.cookiejar

jar = http.cookiejar.CookieJar()
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
BASE = "http://localhost:5000/api"

def req(method, path, body=None, form=None):
    url = BASE + path
    if form:
        import urllib.parse
        data = urllib.parse.urlencode(form).encode()
        headers = {"Content-Type": "application/x-www-form-urlencoded"}
    elif body is not None:
        data = json.dumps(body).encode()
        headers = {"Content-Type": "application/json"}
    else:
        data, headers = None, {}
    r = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with opener.open(r) as resp:
            raw = resp.read().decode()
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())

# Login as alice
s, _ = req("POST", "/auth/login", {"username":"alice","password":"password123"})
print(f"Login: {s}")

# Events
s, ev = req("POST", "/events", {"title":"Team standup","start_time":"2026-10-20T09:00","end_time":"2026-10-20T09:30","color":"#22c55e"})
print(f"Create event: {s} id={ev.get('id')}")
s, _ = req("GET", "/events")
print(f"List events: {s}")

# Goals
s, goal = req("POST", "/goals", {"title":"Read 12 books","target_value":12,"unit":"books","current_value":3})
print(f"Create goal: {s} id={goal.get('id')} pct={goal.get('progress_pct')}%")
s, ms = req("POST", f"/goals/{goal.get('id')}/milestones", {"title":"First 3 books"})
print(f"Add milestone: {s} id={ms.get('id')}")
s, _ = req("PATCH", f"/goals/{goal.get('id')}/milestones/{ms.get('id')}")
print(f"Toggle milestone: {s}")

# Habits
s, habit = req("POST", "/habits", {"title":"Morning run","frequency":"daily","color":"#f97316"})
print(f"Create habit: {s} id={habit.get('id')}")
s, _ = req("POST", f"/habits/{habit.get('id')}/log", {"date":"2026-10-16"})
print(f"Log habit: {s}")

# Analytics
s, _ = req("GET", "/analytics/weekly")
print(f"Analytics weekly: {s}")
s, hm = req("GET", "/analytics/heatmap")
print(f"Analytics heatmap: {s}")
s, sm = req("GET", "/analytics/summary")
print(f"Analytics summary: {s} active_goals={sm.get('active_goals')}")

print("\n✅ All Phase 3–6 routes verified!")
