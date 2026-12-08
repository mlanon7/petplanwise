# Lesson 11 — `sed -i` on HTML rewrites line endings

**Date:** 2026-12 (data audit sweep)
**Severity:** process — noisy diffs hide the real change

## What happened

A bulk text fix across the breed pages was run with `sed -i` in Git Bash. 34 breed pages then showed whole-file diffs in `git diff`, although only one line in each had changed. The real edit could not be reviewed.

## Why

The copies on disk are CRLF (`core.autocrlf=true`; `git ls-files --eol` shows `i/lf w/crlf`). `sed -i` in Git Bash rewrote the line endings of every file it touched, so git reported every line as changed.

## Rule

Never run `sed -i` on HTML. Use a node script that reads and writes UTF-8 and leaves other bytes alone. Assert the match count before writing, and give it a `--dry` flag:

```js
const s = fs.readFileSync(f, "utf8");
if (s.split(a).length !== 2) throw new Error("expected exactly 1 match in " + f);
fs.writeFileSync(f, s.replace(a, () => b)); // function form: "$" in b is literal (lesson 03)
```

## Check

`git diff --stat` after the script should list only the pages you meant, with small line counts.
