# Invitation-only development delivery

**Blocked pending review.** These files describe a single static Cloud Run service in
`witching-606c6`, Iowa (`us-central1`). The build packages the tested browser
release and its Node server. The simulation, policy and guest saves stay on the
device. This module creates no accounts, IAM bindings, buckets, repositories,
APIs, jobs, databases, billing resources or GPU capacity.

## Before any billable operation

Verify the current catalog estimate, month-to-date account charges, recurring
spend, the $1,000 monthly target and authorization. Scaling and timeout settings
do not enforce an account spending ceiling. Use managed federation and
short-lived credentials. Confirm all of the following already exist.

- An approved private Iowa Artifact Registry Docker repository, a private
  regional Cloud Build staging bucket and the required APIs.
- Separate authorized build, deploy and dedicated runtime identities. The
  runtime serves packaged files and needs no data access.
- Direct Cloud Run IAP, the correct OAuth client and named tester access.
  The IAP service agent needs Cloud Run invoker access. Verify there are no
  broad invoker grants, including inherited ones. Stop if new permissions or
  service identities are required. Use a clean, isolated service name and
  disposable browser profiles.

## Build once

From a clean, tested Git revision, run `node deploy/stage.mjs` in the project
root. It checks the release manifest, rejects stale files and stages the
candidate in a new ignored directory. Retain its printed `context`, `candidate`
and `revision` with the test results. The hash binds assets, service worker,
server and packaging files. It cannot prove tests ran.

For a later authorized release, set `CONTEXT` and `CANDIDATE` from that output,
`REPOSITORY` to the existing repository ID, `BUILD_ACCOUNT` to the build identity
email, `STAGING_BUCKET` to the bucket name and `NODE_DIGEST` to the approved
64-hex digest of the official Node 24 Bookworm slim image. Submit only that
staging directory.

```sh
gcloud builds submit "${CONTEXT:?}" \
  --project=witching-606c6 --region=us-central1 --config=deploy/cloudbuild.yaml \
  --service-account="projects/witching-606c6/serviceAccounts/${BUILD_ACCOUNT:?}" \
  --gcs-source-staging-dir="gs://${STAGING_BUCKET:?}/ftlc-garden/" \
  --substitutions="_REPOSITORY=${REPOSITORY:?},_NODE_DIGEST=${NODE_DIGEST:?},_CANDIDATE=${CANDIDATE:?}"
```

Require verified Cloud Build provenance for the output digest, matching build ID,
candidate hash, source, base image and identity. Record the resulting
`us-central1-docker.pkg.dev/witching-606c6/REPO/ftlc-garden@sha256:HEX` URI.
Run local smoke tests against that exact image with `PORT=8080` and
`K_SERVICE=ftlc-garden-dev`. Retain the prior approved image and digest.

## Review the private service

The module passed `terraform fmt -check` and `terraform validate` with Terraform
1.13.5 and the locked Google Beta provider 8.12.0, using `init -backend=false`.
This checks the schema only. Use isolated, protected state for a real deployment.
Review the provider lock, then run `terraform -chdir=deploy init -lockfile=readonly`
and `terraform -chdir=deploy validate`.
Set `TF_VAR_image` to the approved digest URI and `TF_VAR_runtime_account` to
the existing dedicated runtime email. Only after confirming the prerequisites,
set `TF_VAR_private_release_reviewed=true` for the reviewed release. Inspect
`terraform -chdir=deploy plan -out=private.tfplan` before any authorized apply.
Stop on provider incompatibility, unexpected drift or missing access controls.

Internet ingress allows phone browsers to reach IAP. Keep the service's IAP
and IAM invoker checks enabled. Before handing out the URL, verify the ready
revision serves the approved digest. In fresh signed-out profiles, requests to
`/`, `/garden.wasm`, `/sw.js` and `/release.json` must return a sign-in
challenge or denial and no private bytes. Verify a named tester can enter and
resume offline. IAP cannot revoke an already cached offline copy. Test logout
separately and clear site storage on shared test devices. Roll back using the
prior approved digest under the same review.

[Direct Cloud Run IAP](https://cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run)
and [Cloud Build provenance](https://cloud.google.com/build/docs/securing-builds/generate-validate-build-provenance)
cover the provider-specific checks.
