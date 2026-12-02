# TraceWise

**A Jira + Confluence + Rovo app that tells you if a release is safe to ship, and warns you when a work item breaks a decision your team already made.**

Built for Atlassian Codegeist 2026 on Forge.

## What it does

- **Release confidence score (0-100):** Ready, At risk or Blocked, calculated by plain rules, never by AI guessing. Every deduction can be explained.
- **Decision Memory:** reads team decisions from Confluence pages and flags Jira work items that may contradict them. A person confirms every conflict.
- **Secret scanner:** finds leaked secrets (keys, tokens, connection strings) in Jira content. Only a redacted preview is shown.
- **Release Gate:** per-project rules (release notes linked, overdue, blocked links, empty release, required statuses, custom JQL rules, and Done work whose pull request is still open).
- **Delivery evidence (Teamwork Graph):** reads the pull requests linked to each Done work item. A Done item with a pull request still open is a High finding, so the release cannot be Ready. Merge the pull request and the finding clears.
- **Rovo agent "Tracewise Release Advisor":** ask "Is our next release safe to ship?" and it answers from TraceWise results only.

## Install and test (for judges)

Install link: **[Install TraceWise](https://developer.atlassian.com/console/install/df979358-8675-46fc-88c6-d99e04c2a1bc?signature=AYABeEL2pP3BQ47Mu4T72ghDclIAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBcLULgvCouhEq9My1pQSXfwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDG%2BjdGWeVkMu0tiCUQIBEIA7PkI0eQ9bzDT%2B9KEc8y%2FhDlDGCemvs9n84Yden0JlfPStxJVkQIrt5EtCSjWF2tJQYGmJIb19dwIYzSoAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFVu32YubeZPi0rq8U7oY3GAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMBpAlyWEcGXxIKpCNAgEQgDvfUiWi6P47g8R8DgcWUlc63oU50EQ5EAMFSANI0O%2FGSOR1pnvO%2FMUiSTV5ZsdtgNR4DPjWKa6IKu35awAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAeKTAAJ7dDaLaGobV9DL3Z8AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzrCrQVfnuxeyWjGZkCARCAO12GnwE%2B0%2B6n%2BEMpOnBUPyj7ZMMs%2B4Lzps1GfnK4gAIoZZNndgjcmHHR1spw%2FHOLnKtYIEHlAOBcvn0QAgAAAAAMAAAQAAAAAAAAAAAAAAAAAPkBUBWfQMkpT3zHxEU2OO%2F%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADL0z3eg%2FTrJBJIgE2LnbUwe0yC8cbKlX8jPiRMyivZzx9hMyr%2BAwhAXP3dAwmHap10I3HGOhZgILqEoImrInznHQS0%3D&product=jira&product=confluence)**

You need a Jira + Confluence site where you are admin. Rovo is needed only for step 8 (a Forge demo site has it: `forge site provision`).

### Set up test data (about 3 minutes)

A fresh site is empty, so create this first:

1. In Jira, create a **Scrum** space (any name and key). Under **Releases**, create a version **v1.0** with a future date.
2. In Confluence, create and publish a page titled **Decision: Use MySQL for the orders database** with this text:
   `We will use MySQL for the orders database. Rationale: the team already runs MySQL and Forge SQL is MySQL-compatible.`
3. Create and publish a second page titled **Engineering team rules**, one line each:
   ```
   We will use Forge SQL for storing all app data.
   We will build the frontend with React and Atlaskit components.
   We will require code review before every merge.
   We will run automated tests before every release.
   We will release new versions only on weekdays.
   We will write all backend code in JavaScript.
   We will store no secrets in Jira issues.
   We will use semantic versioning for releases.
   We will keep every API response under two seconds.
   ```
   (The matcher ranks decisions against each other, so it needs about 10 to work well.)
4. In Jira, go to **Space settings → Apps → TraceWise** and click **Scan now**. Wait for "Done", click **Refresh**, and check "Decisions: 10 active".
5. Create 3 work items:
   - **Set up MongoDB for the orders database**, with description `Switch the orders database to MongoDB.` and **Fix version v1.0**
   - **Fix login button color**
   - **Add API credentials to config**, with description `AWS key: AKIAIOSFODNN7EXAMPLE` (AWS's public example key, not real)

### Test it

6. Open the space's **TraceWise** tab. Wait a few minutes. **Overview** shows the score and **Blocked** (a critical secret always blocks). **Findings** shows the secret (redacted), "No release notes linked", and the decision conflict.
7. Open the MongoDB work item. The **TraceWise** panel shows the conflict with the MySQL decision. Click **Confirm conflict**, then check **Overview** again.
8. Open Rovo, choose **Tracewise Release Advisor** (if you see two, use either), and ask: `Is the next release safe to ship in <your space key>?` and `What is blocking the release?`
9. Back in **Findings**, click **Confirm rotated** on the secret and watch the score recover.

10. (Optional, needs GitHub or Bitbucket linked to Jira, for example the free "GitHub for Atlassian" app.) Create a work item, put it in a version, and mark it **Done**. Open a pull request whose title contains the work item key and leave it open. In **Release gate**, run the gate: "Done work is merged" fails with a High finding. Merge the pull request, wait a minute, and run the gate again: the finding clears.

## How the score works

Start at 100, subtract points per open finding (low 2, medium 5, high 10, critical 25), capped per type. 80+ is Ready, 50-79 is At risk, below 50 is Blocked. Two rules override the number: a confirmed critical secret always means Blocked, and a confirmed High or Critical finding keeps a release at At risk even if its score is 80 or more. Details: [docs/imp.md](docs/imp.md).

## Results and limits

Decision matching was measured on 10 decisions and 40 labeled issues: precision 0.85, recall 0.92. See [eval/RESULTS.md](eval/RESULTS.md).

Limits: the eval data is synthetic and labeled by the author, the threshold is tuned for about 10 decisions, and there is no AI verification step yet.

Decisions on the same Confluence page share the page title in scoring, so one page with many decisions can hide matches. Use a neutral page title, or one decision per page.

Delivery evidence limits: it uses the Teamwork Graph, which Atlassian lists as a Preview API, so installing needs an organization admin to approve graph access. It only sees pull requests that Jira has linked (the work item key must be in the branch or pull request title), and only those the person opening the gate may see. It checks up to 40 Done work items per run and refreshes when a person opens the Release gate tab, not in the background. If the graph cannot be read, the gate says so and keeps the earlier result instead of passing the release.

## Develop

```
npm install
cd static/hello-world && npm install && npm run build && cd ../..
forge deploy
forge install
node --test tests/*.test.js
```

Run `forge install --upgrade` after changing `manifest.yml` scopes or modules.