# Tracewise privacy policy

Last updated: 2026-12-01

Tracewise is a Forge app for Jira and Confluence. It helps teams judge release readiness. This page explains what data it handles.

## Where your data is processed
- Tracewise runs entirely on Atlassian Forge. It has no servers of its own, no external hosts and no third-party services.
- Your data never leaves Atlassian's infrastructure, and the vendor does not receive copies of it.
- Tracewise does not use your data to train any AI model.

## What Tracewise reads
- Jira: work items, their descriptions, comments, links, versions and statuses in projects where the app is used, plus the display name of an item's assignee.
- Pull requests: when a person opens the Release gate, Tracewise asks the Atlassian Teamwork Graph, as that person, for the state (open, draft, merged or declined) of pull requests linked to Done work items. It stores only the work item key and the state, never pull request titles, links or code.
- Confluence: the text of pages that use the decision template, in spaces where decisions are recorded.
## What Tracewise stores
Stored in Forge SQL, a database that belongs to your own installation:
- Decisions found on Confluence pages (page id, title, version, decision text and status).
- Findings about work items and decisions: type, severity, a short title and detail, and a **redacted preview** of any suspected secret (never the full secret).
- The history of actions people take on findings, with the Atlassian account id of the person, plus short notes they typed.
- Release gate settings, release score history, the secret allowlist, and technical scan progress.

## What Tracewise writes
- It creates remediation work items in Jira, labelled `tracewise`, only when a user chooses to fix a finding.
- It does not change or delete any other Jira or Confluence content.

## Access control
- Tracewise reads data as the app, then checks each row against the viewing person's own permissions. If it cannot confirm that access, it hides the row.
- The Rovo advisor and the MCP tools are read-only and apply the same checks.

## Logs
- Tracewise writes technical logs for troubleshooting. They contain project and work item identifiers, counts, and error messages. They never contain issue or page content, or secrets.
- Site admins can view, download or turn off the vendor's log access in Atlassian Administration.

## Retention and deletion
- When the app is uninstalled, a cleanup step deletes the app's stored records for the product being removed. Forge keeps uninstalled-app data for a limited period (up to about 21 days) before permanent removal.
- Contact us to request deletion of anything earlier.

## Contact
Questions or requests: https://github.com/Kali-RampageGod/Tracewise/issues

## Changes
We will update this page and its date when the app's handling of data changes.