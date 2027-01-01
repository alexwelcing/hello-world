# Delivery costs

## Together update, January 1, 2027

One more immutable static build on the existing global Firebase Hosting development site in `witching-606c6`. The [Google Cloud Billing Catalog](https://cloud.google.com/billing/docs/reference/rest/v1/services.skus/list) returned these USD rates for January 1, 2027, effective 08:00 UTC, through a managed OIDC request. The estimate assumes 30 days, one additional retained version, 200 cold downloads at up to 0.6 MiB each and no available shared free quota. It charges the full transfer for each download even though many assets are unchanged.

| Item | Allowance and rate | Additional USD |
|---|---|---:|
| One local build and upload | No paid build or server time | 0 |
| Retained files, 6B36-F770-533F | 0.002 GiB × $0.026 per GiB-month | 0.000052 |
| Transfer, 5DF2-5F92-77F0 | 0.12 GiB × $0.15 per GiB | 0.018 |
| Logging contingency, 143F-A1B0-E0BE | 0.01 GiB × $0.50 per GiB | 0.005 |

The estimated increment is **$0.023052 per 30 days**, or about **$0.17 for the Garden** including the previous estimate. Storage recurs for the retained lifetime. Usage depends on traffic, cache hits, bots, file retention and shared allowances. There is no change to logging, access, service capacity or billing configuration. Taxes, support, unrelated infrastructure, training and GPU workloads are excluded. Simulation and saves stay local.

The latest account export available during the check covered usage through December 6, 2026 at 22:00 UTC. December to that date was $20.90 net account-wide and $9.30 in the project. The last complete month, November, was $599.64 account-wide and $461.20 in this project. A read-only inventory found one running instance, 50 GB of standard persistent disk, one reserved IP, 39 Cloud Run services with zero aggregate minimums, two stopped Cloud SQL instances with 10 GB disks and 17 buckets. **January spending and the recurring account and project forecasts are unavailable.** The account projection is the unknown baseline plus $0.023052. Using November only as a reference would give $599.66, below the $1,000 target. That comparison cannot establish January headroom or a hard cap.

## Light and surface update, January 1, 2027

The existing global Firebase Hosting site in `witching-606c6` serves the signed-out static build. On January 1, 2027 a managed OIDC read of the [Google Cloud Billing Catalog](https://cloud.google.com/billing/docs/reference/rest/v1/services.skus/list) returned the USD rates below, effective 08:00 UTC. Assume 30 days of availability, one retained build, 200 visits and no shared free allowance. Building locally and uploading have an estimated one-time charge of $0. No service, compute instance, database, GPU, paid build or increased logging configuration is needed.

| Additional cost over 30 days | Assumption | USD |
|---|---|---:|
| Retained hosting files, 6B36-F770-533F | 0.002 GiB × $0.026/GiB-month | 0.000052 |
| Outgoing data, 5DF2-5F92-77F0 | 0.05 GiB extra × $0.15/GiB | 0.007500 |
| Possible logging, 143F-A1B0-E0BE | 0.01 GiB × $0.50/GiB | 0.005000 |

The estimate adds **$0.012552 per 30 days**, or about **$0.142 per month for the garden** including the previous estimate. Storage recurs while retained. The usage amounts are allowances for uncertainty in transfer and log volume. Cache hits, crawlers, unusual download volumes, retention and shared pricing tiers can change them. Taxes, support, unrelated resources and future training are excluded.

The available billing export stops at December 4, 2026, 13:00 UTC. Partial December net costs were $10.83 account-wide and $4.59 in the project. November net totals were $599.64 and $461.20 respectively. Inventory included a running instance, 50 GB of standard persistent disk, one reserved address, 39 Cloud Run services with zero minimum instances, two stopped Cloud SQL instances with 10 GB disks and 17 buckets. January month-to-date charges and a current recurring forecast were unavailable. The account projection is the unknown existing forecast plus the increment above. The $1,000 monthly target cannot be verified from this data. No hard cap was verified.

## Resident moves, January 1, 2027

A read-only [Cloud Billing Catalog](https://cloud.google.com/billing/docs/reference/rest/v1/services.skus/list) query using managed OIDC returned the following USD prices effective January 1, 2027, 08:00 UTC. This release changes static files on the existing global Firebase Hosting site in `witching-606c6`. Assume one extra retained build and continuous availability for 30 days. The local build and upload add no expected setup charge. Simulation, animation, player history and inference stay on the device. There is no added database, server runtime, paid builder or GPU.

| Increment before shared allowances | Assumption | USD |
|---|---|---:|
| Hosting retention, 6B36-F770-533F | 0.002 GiB × $0.026/GiB-month | 0.000052 |
| Bandwidth, 5DF2-5F92-77F0 | 0.05 GiB extra across 200 visits × $0.15/GiB | 0.007500 |
| Possible log storage, 143F-A1B0-E0BE | 0.01 GiB × $0.50/GiB | 0.005000 |

The modeled additional **$0.012552 per month** brings the garden estimate to about **$0.129/month**. Storage continues while the version is retained. Transfer and logging depend on cache misses, bots, downloads, location and actual logging. Taxes, support, unrelated resources and future training are excluded.

On January 1 the available billing export ended on November 30, 2026 at 21:00 UTC. It showed $594.08 net account usage and $458.78 project usage for the November rows. Existing resources include 39 Cloud Run services with zero minimum instances, two stopped Cloud SQL instances with 10 GB disks, one reserved address and 17 storage buckets. January month-to-date spend and a reliable current recurring forecast were unavailable. The projected account-wide cost is the unknown existing forecast plus the increment above. The $1,000 monthly target cannot be verified from this export. No hard cap was verified.

## Working farms increment, January 1, 2027

The [Google Cloud Billing Catalog API](https://cloud.google.com/billing/docs/reference/rest/v1/services.skus/list) was queried through managed OIDC on January 1. Hosting and Firestore rates below were effective January 1, logging and network rates December 31. USD estimates below use the full marginal rates before shared allowances. This is one additional static release on the existing global development site and one create-only edition in the existing Standard Firestore database in nam5. Clients run locally. No paid build service, GPU or always-on compute is added.

| Increment over 30 days | SKU and assumption | USD |
|---|---|---:|
| Global delivery | 5DF2-5F92-77F0, extra 0.10 GiB over 200 visits at $0.15/GiB | 0.015000 |
| Hosting retention | 6B36-F770-533F, 13th build, 0.002 GiB at $0.026/GiB-month | 0.000052 |
| Firestore storage | D36D-B95D-8F80, 0.004 GiB including index allowance at $0.18/GiB-month | 0.000720 |
| One document create | 0FD8-FD9E-2D84, 329,271 bytes | 0.0000018 |
| 100 team edition reads | 369B-DC02-4DAB, $0.0000006 each | 0.000060 |
| Americas network | F274-1692-F213, 0.05 GiB at $0.12/GiB | 0.006000 |
| Possible logging | 143F-A1B0-E0BE, 0.01 GiB at $0.50/GiB | 0.005000 |

The write and verification cost less than $0.001 once. The first 30 days add about **$0.027**, bringing the garden estimate below to **$0.116** including the previous $0.088886. Subsequent months omit the create. The estimate assumes normal test traffic, no paid backups or custom domain, and excludes taxes, support and unrelated workloads. Bots, player locations, network tiers, index size, caching, retention and logging can materially change usage.

The latest accessible billing export stopped on November 29, 2026 at 21:00 UTC, with $588.49 net account usage and $456.12 project usage for the partial November period. Current month-to-date charges and recurring spend cannot be determined from this snapshot. The inventory included 39 Cloud Run services with zero minimum instances, two stopped SQL instances retaining disks, one reserved IP and 17 buckets. The projected account total is the unknown existing forecast plus the increment. A comparison with the $1,000 target is inconclusive. No account cap was verified. No changes to billing, permissions or database rules are needed.

## Prior Firebase Hosting development site baseline

The dedicated public site uses global Firebase Hosting in the existing project. It serves static files continuously with no provisioned compute or container build. Google Cloud's [Billing Catalog API](https://cloud.google.com/billing/docs/reference/rest/v1/services.skus/list) returned these USD rates effective 2026-12-31 in an authenticated query on 2027-01-01 using managed OIDC. Estimates use marginal rates before any shared free allowances.

| Component | 30-day assumption | Estimated USD |
|---|---|---:|
| Site setup and one local build | No separate setup SKU or paid cloud build | 0 |
| Global Hosting storage, SKU 6B36-F770-533F | 0.024 GiB at $0.026/GiB-month, twelve retained versions | 0.000624 |
| Global Hosting outgoing bandwidth, SKU 5DF2-5F92-77F0 | 200 visits, 0.25 GiB total at $0.15/GiB | 0.037500 |
| Logging allowance, SKU 143F-A1B0-E0BE | 0.01 GiB at $0.50/GiB with default retention | 0.005000 |
| Firestore Standard nam5, 0FD8-FD9E-2D84 | 101 document creates at $0.0000018 | 0.000182 |
| Firestore nam5, 369B-DC02-4DAB | 50,100 reads at $0.0000006 | 0.030060 |
| Firestore nam5, D36D-B95D-8F80 | 0.004 GiB for documents and indexes at $0.18/GiB-month | 0.000720 |
| Americas transfer estimate, F274-1692-F213 | 0.04 GiB at $0.12/GiB | 0.004800 |
| Additional logs, 143F-A1B0-E0BE | 0.02 GiB at $0.50/GiB | 0.010000 |

The 30-day estimate is **$0.043124 for Hosting plus $0.045762 for the catalogue**, about $0.09 rounded up. The county expansion adds roughly $0.016 against the prior $0.073512 estimate. This includes one 111,353-byte Firestore edition, 100 edition reads, one more release, and allowances for extra transfer, indexes and logs. One more retained build adds $0.000052 a month. The initial write and verification of a small definition cost less than $0.001 at marginal rates. No separate setup fee was identified. The catalogue uses the existing default Standard database in the North America 5 multi-region. There is no scheduled worker. Authoring and release tools read the collection on demand. Players receive the reviewed data with the game. No Cloud Storage bucket was provisioned. The attempted creation was refused.

The bandwidth estimate allows about 1.28 MiB per site visit. Prices and actual usage depend on shared allowances, caches, repeat traffic, region, bots, retention and logging. Catalogue reads grow with the number of objects and pulls. No custom logging pipeline was enabled. Each additional billed GiB of Hosting outgoing data adds $0.15. Taxes, support, custom domains, optional backup, training and unrelated services are excluded. No IAM, billing or GPU changes were made.

The billing export checked January 1, 2027 ended November 18, 2026, 21:00 UTC. It contained no January usage. The project had zero minimum Cloud Run instances, two stopped SQL instances with persistent storage, a reserved IP and existing storage buckets. Their current recurring total and the account's month-to-date charges are unknown. The projected account-wide monthly cost would equal the existing forecast plus about $0.09 at this usage. Compliance with the $1,000 monthly target could not be established. No hard cap was verified.

## Unused private Cloud Run estimate

This estimate is for an invitation-only test on an existing project in Iowa, `us-central1`. It covers one candidate build and 30 days of static asset delivery. No resources were provisioned for this option. No training, GPU, cloud inference, saved games, IAM or billing changes are part of it.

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
| Internet transfer DDFD-AE42-E219 | 0.25 GiB at 0.105 per GiB | 0.021000 |
| Cloud Logging 143F-A1B0-E0BE | 0.01 GiB at 0.50 per GiB, default retention | 0.005000 |

One-time build and staging operations total $0.06005. Monthly retained storage totals $0.0254. Monthly variable usage totals $0.040225, assuming each request bills separately for 100 ms plus 50 two-second cold starts. That gives approximately **$0.13 for the first month** and **$0.07 per month** thereafter with this traffic and no further builds. The service would allow up to five instances, concurrency 80, 30-second timeout and no startup boost. This does not bound billed usage.

Cloud Run IAP is assumed to use existing organization authentication and no external load balancer. There is no charge modeled for premium identity features. Exclusions include taxes, support, OAuth changes, build cache and worker disk beyond default build pricing, inter-region transfers, public traffic, unexpected retries, soft-delete growth, extra logs and long-lived revision history. Transfer volumes, startup costs and credits are uncertain. Recheck the catalog, actual inventory and usage before applying anything.

## Spending and access

Managed GCP federation successfully read the active project. Billing is enabled. The accessible billing export had no December usage rows and ended November 6 UTC. Existing current recurring spend and the account's month-to-date cost remain unknown. A comparison to the desired $1,000 monthly total requires those amounts and the remaining forecast. The first month would add approximately $0.13 to that forecast under the assumptions above. No account-wide hard cap was verified.

A project-wide IAP policy read returned HTTP 403. There was no existing FTLC Garden service in Iowa or identified dedicated runtime service account. The IAP service agent's invoker binding and tester authorization were unverified. No unrelated service or runtime identity was reused. These access checks and the spend check remain open for P01, P02 and P05.
