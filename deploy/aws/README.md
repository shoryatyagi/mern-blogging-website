# Optional AWS deployment (ECS Fargate)

The current Vercel deployment is unchanged. These files provide an optional container path for AWS. Terraform creates ECR repositories, an internet-facing Application Load Balancer, separate ECS Fargate services for the frontend and API, CloudWatch logs, and CPU-based autoscaling. Each service keeps at least two tasks running across the provided subnets.

## Requirements

- Docker, AWS CLI, and Terraform 1.5 or newer.
- An AWS VPC with at least two public subnets for the ALB and two private subnets for ECS tasks, spread across availability zones. Private subnets need NAT egress or suitable VPC endpoints for ECR, CloudWatch, MongoDB, and other external services.
- Two DNS names (for example `blog.example.com` and `api.example.com`) and an ACM certificate covering both names in the selected AWS region.
- Backend credentials saved individually in AWS Secrets Manager. At minimum, configure `MONGODB_URI` and `JWT_SECRET`; add mail, Firebase, Cloudinary, and Gemini secrets for the corresponding features.

ECS tasks have no public IP and accept inbound traffic only from the ALB. A NAT Gateway adds cost but gives outbound traffic a stable public IP that you can allowlist in MongoDB Atlas. Configure NAT egress or VPC endpoints before deploying.

## Deploy

1. Copy `terraform.tfvars.example` to `terraform.tfvars` and set your VPC, subnet IDs, domains, certificate ARN, and Secrets Manager ARNs. Do not put secret values in this file.
2. Bootstrap only the two image repositories:

   ```sh
   terraform init
   terraform apply -target=aws_ecr_repository.backend -target=aws_ecr_repository.frontend
   ```

3. Log Docker into ECR and build/push both images. Replace `<account-id>` and `<region>` with your AWS values. Use the same unique image tag in both commands and in `terraform.tfvars`.

   ```sh
   aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <account-id>.dkr.ecr.<region>.amazonaws.com
   docker build -f server/Dockerfile -t <account-id>.dkr.ecr.<region>.amazonaws.com/convey-backend:<tag> server
   docker push <account-id>.dkr.ecr.<region>.amazonaws.com/convey-backend:<tag>
   docker build -f "blogging website - frontend/Dockerfile" --build-arg VITE_SERVER_DOMAIN=https://api.example.com -t <account-id>.dkr.ecr.<region>.amazonaws.com/convey-frontend:<tag> "blogging website - frontend"
   docker push <account-id>.dkr.ecr.<region>.amazonaws.com/convey-frontend:<tag>
   ```

4. Set `image_tag` to that tag and run `terraform apply` to create the ALB and ECS services.
5. Point both DNS names to the `load_balancer_dns_name` output using Route 53 ALIAS records or your DNS provider's equivalent.
6. Verify `https://<api-domain>/api/health` and `https://<frontend-domain>`. Future releases use new image tags; push both images and update `image_tag` before applying Terraform again.

## Local Docker

The root `docker-compose.yml` runs the frontend on `http://localhost:8080` and the API on `http://localhost:3000`. First copy `server/.env.example` to `server/.env` and add your local backend settings; keep real credentials out of Git. Build the frontend with the API URL compiled into the Vite bundle.

```sh
docker compose up --build
```
