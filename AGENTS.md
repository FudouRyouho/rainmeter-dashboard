# Agent instructions

Follow these language conventions for repository contributions:

| Artifact | Language |
| --- | --- |
| Issues (titles and descriptions) | Spanish |
| Commits | English |
| Source code and inline comments | English |
| Project documentation | Spanish |
| Pull requests, summaries, and review notes | English |
| Agent instructions (including this file) | English |

When editing a file, review Spanish inline comments you encounter against the code. Remove redundant or obsolete comments that add no useful context. Keep useful comments by updating them to match the behavior and writing them in English. Do not translate user-facing strings or expand the task into a repository-wide comment cleanup.

## Product versioning

- Keep one canonical product version. The dashboard header and release package metadata must derive from it; do not maintain separate product versions in source-file comments.
- Use patch releases for fixes and stabilization, and minor releases for user-facing features such as the settings panel. While the product is pre-1.0, document breaking changes explicitly.
- Do not bump the product version for individual work-in-progress changes. Apply the bump when preparing a verified release.
