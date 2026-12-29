terraform {
  required_version = ">= 1.12"
  backend "gcs" { prefix = "prototypes/sadovaya" }
  required_providers {
    google = { source = "hashicorp/google", version = "~> 7.0" }
  }
}
variable "project" { type = string }
variable "region" { default = "europe-north1" }
variable "image" {
  type    = string
  default = ""
}
variable "secret_version" { default = "1" }
provider "google" {
  project = var.project
  region  = var.region
}
locals {
  name = "sadovaya-ray"
}
resource "google_service_account" "ray" {
  account_id   = local.name
  display_name = "Ray — grocery demo"
}
resource "google_artifact_registry_repository" "ray" {
  location      = var.region
  repository_id = local.name
  format        = "DOCKER"
  cleanup_policies {
    id     = "release"
    action = "KEEP"
    most_recent_versions { keep_count = 3 }
  }
  cleanup_policies {
    id     = "aged"
    action = "DELETE"
    condition { older_than = "604800s" }
  }
}
resource "google_secret_manager_secret" "provider" {
  secret_id = local.name
  replication {
    auto {}
  }
}
resource "google_secret_manager_secret_iam_member" "access" {
  secret_id = google_secret_manager_secret.provider.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.ray.email}"
}
# Only counters live here. Never chat messages, clients, IPs, prompts or keys.
resource "google_storage_bucket" "meter" {
  name                        = "${local.name}-${var.project}-meter"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  soft_delete_policy { retention_duration_seconds = 0 }
}
resource "google_storage_bucket_iam_member" "counter" {
  bucket = google_storage_bucket.meter.name
  role   = "roles/storage.objectUser"
  member = "serviceAccount:${google_service_account.ray.email}"
  condition {
    title      = "monthly-counter"
    expression = "resource.name.startsWith('projects/_/buckets/${google_storage_bucket.meter.name}/objects/meter-')"
  }
}
resource "google_cloud_run_v2_service" "ray" {
  count               = var.image == "" ? 0 : 1
  name                = local.name
  location            = var.region
  deletion_protection = false
  ingress             = "INGRESS_TRAFFIC_ALL"
  template {
    service_account                  = google_service_account.ray.email
    timeout                          = "18s"
    max_instance_request_concurrency = 16
    scaling {
      min_instance_count = 0
      max_instance_count = 2
    }
    containers {
      image = var.image
      resources {
        limits   = { cpu = "1", memory = "256Mi" }
        cpu_idle = true
      }
      env {
        name  = "COUNTER_BUCKET"
        value = google_storage_bucket.meter.name
      }
      env {
        name = "DEEPINFRA_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.provider.secret_id
            version = var.secret_version
          }
        }
      }
    }
  }
  depends_on = [google_secret_manager_secret_iam_member.access, google_storage_bucket_iam_member.counter]
  lifecycle {
    prevent_destroy = true
  }
}
resource "google_cloud_run_v2_service_iam_member" "visitor" {
  count    = var.image == "" ? 0 : 1
  name     = google_cloud_run_v2_service.ray[0].name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}
output "url" { value = try(google_cloud_run_v2_service.ray[0].uri, null) }
