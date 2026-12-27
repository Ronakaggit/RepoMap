# Incident response checklist for maintainers

1. Record discovery time with time zone, affected commits, release hashes and observed behavior in a restricted record. Use synthetic data for reproduction. Never request live credentials.
2. If users may be exposed, pause affected distribution or workflows, warn users about specific affected versions and identify a verified alternative. Preserve minimal evidence before making changes. Restrict access and rotate exposed credentials at their issuer.
3. Identify affected data, systems, people and recipients. Determine whether the issue is in a local build, a hosted page, a dependency, a shared report or a release account. Keep confirmed facts separate from hypotheses.
4. Immediately involve qualified security and legal help to determine applicable jurisdictions, responsible parties, deadlines and notification channels, including Indian CERT-In and applicable data protection obligations. Record decisions and times. Do not wait for the patch to assess reporting.
5. Reproduce privately, fix the cause and add a regression test. Review changes, rebuild from a known commit and compare published digests. Publish an advisory with affected versions, mitigation and recovery instructions. Do not publish personal evidence.
6. Verify recovery, monitor for recurrence, document lessons and securely retire evidence when retention duties allow. Keep sensitive case records out of this repository.
