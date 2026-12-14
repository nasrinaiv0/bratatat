# BRATATAT development workflow

Before finishing a task, review `git status` and commit all local changes in this repository, including new project files and deletions. Preserve existing edits. Keep credentials, signing keys and ignored build outputs out of Git.

Verify the working tree is clean and report the commit. If anything remains uncommitted, explain why. When there are no changes, skip the empty commit.

After committing, push local commits to the current task branch on GitHub and verify that the remote branch points to the intended commit. Check for unpushed commits even when the working tree is clean. Preserve other contributors' work. If the push is blocked, report what remains local and why.
