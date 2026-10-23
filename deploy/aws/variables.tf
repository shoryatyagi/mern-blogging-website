variable "aws_region" {
  description = "AWS region to deploy into."
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Short name used to name AWS resources."
  type        = string
  default     = "convey"
}

variable "vpc_id" {
  description = "ID of an existing VPC containing the supplied public and private subnets."
  type        = string
}

variable "public_subnet_ids" {
  description = "At least two public subnet IDs in different availability zones for the internet-facing ALB."
  type        = list(string)
}

variable "private_subnet_ids" {
  description = "At least two private subnet IDs in different availability zones. They need NAT egress or VPC endpoints for ECR, CloudWatch, and external services."
  type        = list(string)
}

variable "frontend_domain_name" {
  description = "Public frontend hostname, for example blog.example.com."
  type        = string
}

variable "api_domain_name" {
  description = "Public API hostname, for example api.example.com."
  type        = string
}

variable "certificate_arn" {
  description = "ACM certificate ARN covering both hostnames, created in the same region as the ALB."
  type        = string
}

variable "image_tag" {
  description = "ECR tag deployed by ECS. Use a unique tag for each release."
  type        = string
  default     = "latest"
}

variable "frontend_domain_aliases" {
  description = "Additional frontend origins accepted by the backend CORS policy, comma separated."
  type        = string
  default     = ""
}

variable "backend_secrets" {
  description = "Map of backend environment variable names to AWS Secrets Manager secret ARNs. Required keys include DB_LOCATION and JWT_SECRET."
  type        = map(string)
  sensitive   = true
  default     = {}
}

variable "backend_cpu" {
  type    = number
  default = 512
}

variable "backend_memory" {
  type    = number
  default = 1024
}

variable "frontend_cpu" {
  type    = number
  default = 256
}

variable "frontend_memory" {
  type    = number
  default = 512
}

variable "minimum_tasks" {
  description = "Minimum tasks kept running for each service across the load balancer."
  type        = number
  default     = 2
}

variable "maximum_tasks" {
  description = "Maximum tasks autoscaling can add for each service."
  type        = number
  default     = 6
}
