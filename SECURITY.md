# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem.

- Open a **private security advisory** on this repository (Security tab, "Report a vulnerability"), or
- use the security contact on the Tracewise listing in the Atlassian Marketplace once it is published.

We acknowledge reports within 3 business days and aim to fix confirmed issues in the next release.

## What is in scope

Tracewise runs entirely on Atlassian Forge, with no servers of its own and no third-party services. Reports about the following are welcome:

- a way to read a decision, finding or work item the viewer should not see
- a way to make Tracewise store or display a full secret (it keeps only a redacted preview)
- a way to make Tracewise write to Jira or Confluence other than its labelled remediation work items
- problems in the Rovo advisor or MCP tools that expose more than the viewer's permissions allow

## Data handling

See [PRIVACY.md](PRIVACY.md) for what Tracewise reads and stores.
