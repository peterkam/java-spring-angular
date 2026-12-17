# Branch Protection Recommendations for peterkam/java-spring-angular

## Recommended Settings (apply via GitHub UI: Settings → Branches → Add rule)

### main branch

| Setting | Value | Rationale |
|---------|-------|-----------|
| **Require a pull request** | ✅ | All changes go through CI |
| **Require approvals** | 1 | At least one reviewer |
| **Dismiss stale PR approvals** | ✅ | Re-review on new pushes |
| **Require review from** | — | No CODEOWNERS yet |
| **Require status checks to pass** | ✅ | CI build must pass |
| **Require branches to be up to date** | ✅ | Rebase/merge before merge |
| **Require conversation resolution** | ✅ | Resolve all threads |
| **Include administrator overrides** | ❌ | Keep admin power intact |
| **Protect from force pushes** | ✅ | Prevent history rewriting |
| **Require linear history** | ❌ | Optional; squash-merge preferred |

### Status checks required

- `build` (the CI workflow job)

## Notes

- These are **recommendations only** — apply via GitHub UI if permitted by account/organization policy.
- No CODEOWNERS file exists yet; add one when team members are known.
- The release workflow (`release.yml`) triggers on `push: tags: v*` and does not require a PR; it runs independently on tagged commits.
