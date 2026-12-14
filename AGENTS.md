# BRATATAT development workflow

Before finishing a task, review `git status` and commit all local project changes in this repository, including new files and deletions. Preserve existing edits. Keep credentials, signing keys and ignored build outputs out of Git. Skip empty commits.

Push the commits to the branch for the relevant open pull request. If there is no matching open pull request, use a topic branch and open a pull request against the default branch. Keep unrelated work in separate pull requests.

Check for unpushed commits even when the working tree is clean. Verify that the working tree is clean and that the pull request head matches the local commit. Report the commit and pull request link. If anything remains uncommitted or unpushed, or a pull request could not be opened, explain why.
