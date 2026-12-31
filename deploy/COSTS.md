# Private delivery estimate

This estimate is for an invitation-only test on an existing project in Iowa, `us-central1`. It covers one candidate build and 30 days of static asset delivery. No chargeable resources were created or changed. No training, GPU, cloud inference, saved games, IAM or billing changes are part of it.

## Source and assumptions

Authenticated Google Cloud Billing [Catalog API](https://cloud.google.com/billing/docs/reference/rest/v1/services.skus/list), USD use rates effective 2026-12-31. SKU IDs below identify the retrieved prices. The calculations use marginal paid rates even where shared free tiers could apply. They assume existing regional build staging and Artifact Registry, no retained old images beyond the stated allowance, a dedicated zero-minimum Cloud Run service with request billing, and North American test traffic.

| Component and SKU | Workload | Estimate in USD |
|---|---|---:|
| Cloud Build A464-9020-6404 | One e2-standard-2 build, 10 min at 0.006 per min | 0.060000 |
| GCS 4DBF-185F-A415 | 10 regional class A operations at 0.000005 | 0.000050 |
| Artifact Registry 8502-299A-ABAF | 0.25 GiB for a month at 0.10 per GiB | 0.025000 |
| Standard GCS E5F0-6A5D-7BAD | 0.02 GiB staged source for a month at 0.02 per GiB | 0.000400 |
| Cloud Run 4856-B847-F1EB and 02A2-9231-36A6 | 500 active seconds at 1 vCPU and 0.5 GiB, 0.000024 per vCPU-second and 0.0000025 per GiB-second | 0.012625 |
| Requests 2DA5-55D3-E679 | 200 visits × 20 requests at 0.40 per million | 0.001600 |
| Internet transfer DDFD-AE42-E219 | 0.20 GiB at 0.105 per GiB | 0.021000 |
| Cloud Logging 143F-A1B0-E0BE | 0.01 GiB at 0.50 per GiB, default retention | 0.005000 |

One-time build and staging operations total $0.06005. Monthly retained storage totals $0.0254. Monthly variable usage totals $0.040225, assuming each request bills separately for 100 ms plus 50 two-second cold starts. That gives approximately **$0.13 for the first month** and **$0.07 per month** thereafter with this traffic and no further builds. The service would allow up to five instances, concurrency 80, 30-second timeout and no startup boost. This does not bound billed usage.

Cloud Run IAP is assumed to use existing organization authentication and no external load balancer. There is no charge modeled for premium identity features. Exclusions include taxes, support, OAuth changes, build cache and worker disk beyond default build pricing, inter-region transfers, public traffic, unexpected retries, soft-delete growth, extra logs and long-lived revision history. Transfer volumes, startup costs and credits are uncertain. Recheck the catalog, actual inventory and usage before applying anything.

## Spending and access

Managed GCP federation successfully read the active project. Billing is enabled. The accessible billing export had no December usage rows and ended November 1 UTC. Existing current recurring spend and the account's month-to-date cost remain unknown. A comparison to the desired $1,000 monthly total requires those amounts and the remaining forecast. The first month would add approximately $0.13 to that forecast under the assumptions above. No account-wide hard cap was verified.

A project-wide IAP policy read returned HTTP 403. There was no existing FTLC Garden service in Iowa or identified dedicated runtime service account. The IAP service agent's invoker binding and tester authorization were unverified. No unrelated service or runtime identity was reused. These access checks and the spend check remain open for P01, P02 and P05.
