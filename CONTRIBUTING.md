# Working together

Claim an issue and name the files you will change. Use one branch per change. A contributor without write access can use a fork.

```sh
git switch main
git pull --ff-only origin main
git switch -c feature/short-name
npm ci --ignore-scripts
npm start
```

Use a disposable local DATA_DIR. The local SQLite community is isolated. The shared network explicitly uses the live Supabase project. For isolated browser development serve docs/ on localhost, use mock responses and do not write to production. For backend work, start a local Supabase stack with the CLI and Docker and use local credentials only. Never put service keys in browser code, commits or workflow logs.

Edit public/ and build-pages.js. Regenerate docs/ after merging changes from main. Avoid manually merging generated assets. Test fixtures in supabase/ belong in disposable test databases only.

```sh
git fetch origin
git merge origin/main
node build-pages.js
npm test
git status --short
git add public docs
git diff --cached --stat
git commit -m "Describe the change"
git push -u origin HEAD
```

Stage other intended files explicitly. Open a pull request, request review and resolve conversations. After merge pull main on both computers. Pages serves docs/ from main. Git pushes sync committed files only. If a release fails, revert the offending change on a new branch and rebuild docs. A Git revert does not roll back a database. Use a reviewed forward migration and restore only into an isolated environment first.
