# Internal QA artifact handling — proposed operational control

FC-025/026 remain release blockers. No external distribution or deployment.

The QA archive includes an in-archive warning and manifest. These are labels, not access controls. Store QA outputs only in authorized private CI/artifact storage or a restricted local test directory; do not copy into public_html, public releases, shared public links or deployment pipelines. Limit access to authorized QA staff; record owner, SHA256, build SHA and expiry. Actual storage permissions and legacy inventory require GPT-2/Founder verification.

Legacy archive quarantine plan (not executed): inventory prior release-named ZIPs in authorized storage; record path, hash, owner, date and existing shares. Ask the owner to authorize moving them to a restricted quarantine and revoking public access if any. Preserve originals and audit record; do not delete or relocate without approval. Do not interpret absence of a known inventory as evidence that no archives exist.

Release remains disabled until exact-version notices, corresponding source/build/codec evidence, authenticated digest lock and legal review are complete. No evidence has been invented. Offline tests exercise synthetic fixtures only. Windows and Linux CI validate filesystem cleanup; they do not certify access controls or concurrent execution.
