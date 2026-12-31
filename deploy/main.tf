terraform {
  required_version = ">= 1.6.0, < 2.0.0"

  required_providers {
    google-beta = {
      source  = "hashicorp/google-beta"
      version = ">= 7.0, < 9.0"
    }
  }
}

locals {
  project = "witching-606c6"
  region  = "us-central1"
}

provider "google-beta" {
  project = local.project
  region  = local.region
}

variable "image" {
  type        = string
  description = "Approved image URI from Cloud Build with its immutable Artifact Registry digest."
  validation {
    condition     = can(regex("^us-central1-docker[.]pkg[.]dev/witching-606c6/[a-z][a-z0-9-]*/ftlc-garden@sha256:[0-9a-f]{64}$", var.image))
    error_message = "Only an Iowa development image pinned by sha256 is accepted."
  }
}

variable "runtime_account" {
  type        = string
  description = "Existing, dedicated runtime service account email. No garden data permissions are needed."
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{4,28}[a-z0-9]@witching-606c6[.]iam[.]gserviceaccount[.]com$", var.runtime_account))
    error_message = "Supply a project-local, user-managed service account."
  }
}

variable "private_release_reviewed" {
  type        = bool
  default     = false
  description = "Confirm current spend and authorization, private IAP prerequisites and tested image provenance for this release."
}

resource "google_cloud_run_v2_service" "garden" {
  provider            = google-beta
  project             = local.project
  location            = local.region
  name                = "ftlc-garden-dev"
  deletion_protection = true

  # Direct IAP on the Cloud Run URL. Off-network testers need routable
  # ingress. Both IAP and the invoker IAM check must remain in force.
  ingress              = "INGRESS_TRAFFIC_ALL"
  iap_enabled          = true
  invoker_iam_disabled = false

  scaling {
    min_instance_count = 0
    max_instance_count = 5
  }

  template {
    service_account                  = var.runtime_account
    max_instance_request_concurrency = 80
    timeout                          = "30s"

    containers {
      image = var.image
      ports {
        container_port = 8080
      }
      resources {
        limits            = { cpu = "1", memory = "512Mi" }
        cpu_idle          = true
        startup_cpu_boost = false
      }
    }
  }

  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  lifecycle {
    prevent_destroy = true
    precondition {
      condition     = var.private_release_reviewed
      error_message = "Hold the release until billing, authorization, private access and provenance are verified."
    }
  }
}
