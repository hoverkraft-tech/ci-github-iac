terraform {
  required_version = "~> 1.3"
}

output "nested" {
  description = "Nested module output."
  value       = "synthetic"
}
