"""plan.md と status.json の項目の状態を合わせて更新する: set.py '現在地の文' ID=状態 ..."""
import datetime, json, pathlib, re, sys

base = pathlib.Path(__file__).parent
note, *pairs = sys.argv[1:]
plan = (base / "plan.md").read_text()
status = json.loads((base / "status.json").read_text())
now = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
for pair in pairs:
    item, state = pair.split("=")
    plan, n = re.subn(rf"(?m)^(\| {item} \|.*\| )[\w]+ \|$", rf"\g<1>{state} |", plan)
    assert n == 1, item
    if state == "done" and status["items"][item] != "done":
        status["lastDoneAt"] = now
    status["items"][item] = state
values = list(status["items"].values())
status.update(updatedAt=now, done=values.count("done"), total=len(values))
plan = re.sub(
    r"(?m)^現在地: .*",
    lambda _: f"現在地: {note} done {status['done']} / {status['total']}。review {values.count('review')}。更新 {now}",
    plan,
)
(base / "plan.md").write_text(plan)
(base / "status.json").write_text(json.dumps(status, indent=2))
