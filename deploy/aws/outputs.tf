output "load_balancer_dns_name" {
  value       = aws_lb.app.dns_name
  description = "Create DNS aliases for both configured hostnames pointing to this load balancer."
}

output "load_balancer_zone_id" {
  value       = aws_lb.app.zone_id
  description = "Hosted zone ID to use for Route 53 ALIAS records."
}

output "backend_ecr_repository_url" {
  value = aws_ecr_repository.backend.repository_url
}

output "frontend_ecr_repository_url" {
  value = aws_ecr_repository.frontend.repository_url
}

output "frontend_url" {
  value = "https://${var.frontend_domain_name}"
}

output "api_url" {
  value = "https://${var.api_domain_name}"
}
