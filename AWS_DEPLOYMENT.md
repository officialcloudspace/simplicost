# =============================================================
# SIMPLICOST — AWS Deployment Guide
# Architecture: EC2 (app) + RDS PostgreSQL + ALB + S3 + ACM
# =============================================================

## ARCHITECTURE OVERVIEW

```
Internet
   │
   ▼
[Route 53] → yourdomain.com
   │
   ▼
[ACM Certificate] (SSL/TLS)
   │
   ▼
[Application Load Balancer]
   ├── /api/*  → Target Group: Backend (port 5000)
   ├── /ws     → Target Group: Backend (port 5000, WebSocket)
   └── /*      → Target Group: Frontend (port 80)
                           │
             ┌─────────────┴──────────────┐
             │                            │
         [EC2 Instance]              [EC2 Instance]
      Backend (Docker)           Frontend (Docker/Nginx)
             │
             ▼
        [RDS PostgreSQL]
        (private subnet)
             │
             ▼
    [S3 bucket — exports/backups]
```

---

## STEP 1 — Prerequisites

```bash
# Install AWS CLI v2
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip && sudo ./aws/install

# Configure
aws configure
# AWS Access Key ID:     [your key]
# AWS Secret Access Key: [your secret]
# Default region:        ap-south-1     ← Mumbai (or your preferred region)
# Default output:        json
```

---

## STEP 2 — RDS PostgreSQL Setup

```bash
# Create subnet group (use your existing VPC subnets)
aws rds create-db-subnet-group \
  --db-subnet-group-name simplicost-db-subnet \
  --db-subnet-group-description "SimpliCost DB Subnets" \
  --subnet-ids subnet-xxxxxx subnet-yyyyyy   # Replace with your private subnet IDs

# Create security group for RDS (only allow EC2 SG)
aws ec2 create-security-group \
  --group-name simplicost-rds-sg \
  --description "SimpliCost RDS Security Group" \
  --vpc-id vpc-xxxxxxxx   # Replace with your VPC ID

# Note the GroupId from output, e.g. sg-rds-id

# Create RDS PostgreSQL instance
aws rds create-db-instance \
  --db-instance-identifier simplicost-db \
  --db-instance-class db.t3.medium \
  --engine postgres \
  --engine-version 16.1 \
  --master-username simplicost \
  --master-user-password "YourSecurePassword123!" \
  --db-name simplicost \
  --vpc-security-group-ids sg-rds-id \
  --db-subnet-group-name simplicost-db-subnet \
  --storage-type gp3 \
  --allocated-storage 20 \
  --backup-retention-period 7 \
  --no-publicly-accessible \
  --deletion-protection \
  --tags Key=Project,Value=SimpliCost

# Wait for it to be available (takes ~5 minutes)
aws rds wait db-instance-available --db-instance-identifier simplicost-db

# Get the endpoint
aws rds describe-db-instances \
  --db-instance-identifier simplicost-db \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text
# → simplicost-db.xxxxxxxxx.ap-south-1.rds.amazonaws.com
```

---

## STEP 3 — EC2 Instance Setup

```bash
# Create security group for EC2
aws ec2 create-security-group \
  --group-name simplicost-ec2-sg \
  --description "SimpliCost App Server" \
  --vpc-id vpc-xxxxxxxx

SG_ID=$(aws ec2 describe-security-groups \
  --filters Name=group-name,Values=simplicost-ec2-sg \
  --query 'SecurityGroups[0].GroupId' --output text)

# Allow HTTP + HTTPS + SSH
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 22   --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 80   --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 443  --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 5000 --cidr 0.0.0.0/0

# Allow RDS to accept traffic from EC2
aws ec2 authorize-security-group-ingress \
  --group-id sg-rds-id \
  --protocol tcp --port 5432 \
  --source-group $SG_ID

# Launch EC2 instance (Ubuntu 22.04 LTS)
aws ec2 run-instances \
  --image-id ami-0f5ee92e2d63afc18 \
  --instance-type t3.medium \
  --key-name your-key-pair \
  --security-group-ids $SG_ID \
  --subnet-id subnet-public-xxxxxx \
  --associate-public-ip-address \
  --block-device-mappings '[{"DeviceName":"/dev/sda1","Ebs":{"VolumeSize":30,"VolumeType":"gp3"}}]' \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=simplicost-app},{Key=Project,Value=SimpliCost}]' \
  --user-data file://aws/ec2-userdata.sh

# Get public IP
aws ec2 describe-instances \
  --filters "Name=tag:Name,Values=simplicost-app" \
  --query 'Reservations[0].Instances[0].PublicIpAddress' \
  --output text
```

---

## STEP 4 — EC2 User Data Script (runs on first boot)

Save as `aws/ec2-userdata.sh`:

```bash
#!/bin/bash
set -e

# Update system
apt-get update -y && apt-get upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
systemctl enable docker
systemctl start docker

# Install Docker Compose v2
curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 -o /usr/local/bin/docker-compose
chmod +x /usr/local/bin/docker-compose

# Install git + nginx (for certbot)
apt-get install -y git nginx certbot python3-certbot-nginx

# Add ubuntu to docker group
usermod -aG docker ubuntu

# Create app directory
mkdir -p /opt/simplicost
chown ubuntu:ubuntu /opt/simplicost

# Log completion
echo "EC2 bootstrap complete" >> /var/log/simplicost-setup.log
```

---

## STEP 5 — Deploy Application on EC2

```bash
# SSH into EC2
ssh -i your-key.pem ubuntu@YOUR_EC2_IP

# Clone repository
cd /opt/simplicost
git clone https://github.com/yourorg/simplicost.git .

# Create .env
cat > .env << 'EOF'
POSTGRES_PASSWORD=YourSecurePassword123!
JWT_SECRET=<generate: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))">
JWT_REFRESH_SECRET=<generate: same command>
DOMAIN=yourdomain.com
FRONTEND_URL=https://yourdomain.com
EOF

# Update backend .env
cat > backend/.env << EOF
NODE_ENV=production
PORT=5000
DATABASE_URL=postgresql://simplicost:YourSecurePassword123!@simplicost-db.xxxxxxxxx.ap-south-1.rds.amazonaws.com:5432/simplicost
JWT_SECRET=$(grep JWT_SECRET .env | cut -d= -f2)
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=$(grep JWT_REFRESH_SECRET .env | cut -d= -f2)
JWT_REFRESH_EXPIRES_IN=7d
BCRYPT_ROUNDS=12
FRONTEND_URL=https://yourdomain.com
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
AUTH_RATE_LIMIT_MAX=10
EOF

# Build and start (skip seeder service by default)
docker-compose build
docker-compose up -d postgres backend frontend

# Wait for backend to be healthy
sleep 30

# Run seeder once
docker-compose --profile seed up seeder

# Verify
docker-compose ps
curl http://localhost:5000/health
```

---

## STEP 6 — Application Load Balancer

```bash
# Create ALB
aws elbv2 create-load-balancer \
  --name simplicost-alb \
  --subnets subnet-public-1 subnet-public-2 \
  --security-groups sg-alb-id \
  --scheme internet-facing \
  --type application \
  --ip-address-type ipv4 \
  --tags Key=Project,Value=SimpliCost

ALB_ARN=$(aws elbv2 describe-load-balancers \
  --names simplicost-alb \
  --query 'LoadBalancers[0].LoadBalancerArn' --output text)

# Create target groups
# Frontend TG
aws elbv2 create-target-group \
  --name simplicost-frontend-tg \
  --protocol HTTP --port 80 \
  --vpc-id vpc-xxxxxxxx \
  --health-check-path /nginx-health \
  --target-type instance

# Backend TG
aws elbv2 create-target-group \
  --name simplicost-backend-tg \
  --protocol HTTP --port 5000 \
  --vpc-id vpc-xxxxxxxx \
  --health-check-path /health \
  --target-type instance

# Register EC2 with both target groups
INSTANCE_ID=$(aws ec2 describe-instances \
  --filters "Name=tag:Name,Values=simplicost-app" \
  --query 'Reservations[0].Instances[0].InstanceId' --output text)

FE_TG_ARN=$(aws elbv2 describe-target-groups \
  --names simplicost-frontend-tg \
  --query 'TargetGroups[0].TargetGroupArn' --output text)

BE_TG_ARN=$(aws elbv2 describe-target-groups \
  --names simplicost-backend-tg \
  --query 'TargetGroups[0].TargetGroupArn' --output text)

aws elbv2 register-targets --target-group-arn $FE_TG_ARN --targets Id=$INSTANCE_ID
aws elbv2 register-targets --target-group-arn $BE_TG_ARN --targets Id=$INSTANCE_ID

# Create HTTPS listener (requires ACM cert — see Step 7)
# aws elbv2 create-listener \
#   --load-balancer-arn $ALB_ARN \
#   --protocol HTTPS --port 443 \
#   --certificates CertificateArn=arn:aws:acm:... \
#   --default-actions Type=forward,TargetGroupArn=$FE_TG_ARN

# Create HTTP→HTTPS redirect
aws elbv2 create-listener \
  --load-balancer-arn $ALB_ARN \
  --protocol HTTP --port 80 \
  --default-actions '[{"Type":"redirect","RedirectConfig":{"Protocol":"HTTPS","Port":"443","StatusCode":"HTTP_301"}}]'

# Add /api/* rule to route to backend
LISTENER_ARN=$(aws elbv2 describe-listeners \
  --load-balancer-arn $ALB_ARN \
  --query 'Listeners[?Port==`443`].ListenerArn' --output text)

aws elbv2 create-rule \
  --listener-arn $LISTENER_ARN \
  --priority 10 \
  --conditions '[{"Field":"path-pattern","Values":["/api/*","/ws"]}]' \
  --actions Type=forward,TargetGroupArn=$BE_TG_ARN
```

---

## STEP 7 — SSL Certificate (ACM)

```bash
# Request certificate
aws acm request-certificate \
  --domain-name yourdomain.com \
  --subject-alternative-names "*.yourdomain.com" \
  --validation-method DNS \
  --region ap-south-1

# Get validation CNAME records
aws acm describe-certificate \
  --certificate-arn arn:aws:acm:... \
  --query 'Certificate.DomainValidationOptions[0].ResourceRecord'

# Add CNAME to Route 53 (or your DNS provider)
# Then wait for validation
aws acm wait certificate-validated --certificate-arn arn:aws:acm:...
```

---

## STEP 8 — Route 53 DNS

```bash
# Get ALB DNS name
aws elbv2 describe-load-balancers \
  --names simplicost-alb \
  --query 'LoadBalancers[0].DNSName' --output text

# Get ALB hosted zone ID
aws elbv2 describe-load-balancers \
  --names simplicost-alb \
  --query 'LoadBalancers[0].CanonicalHostedZoneId' --output text

# Create A record in Route 53
# Replace HOSTED_ZONE_ID, ALB_DNS, ALB_ZONE_ID with actual values
aws route53 change-resource-record-sets \
  --hosted-zone-id HOSTED_ZONE_ID \
  --change-batch '{
    "Changes": [{
      "Action": "CREATE",
      "ResourceRecordSet": {
        "Name": "yourdomain.com",
        "Type": "A",
        "AliasTarget": {
          "HostedZoneId": "ALB_ZONE_ID",
          "DNSName": "ALB_DNS_NAME",
          "EvaluateTargetHealth": true
        }
      }
    }]
  }'
```

---

## STEP 9 — S3 for Database Backups

```bash
# Create S3 bucket for backups
aws s3 mb s3://simplicost-backups-$(date +%Y) --region ap-south-1

# Enable versioning
aws s3api put-bucket-versioning \
  --bucket simplicost-backups-$(date +%Y) \
  --versioning-configuration Status=Enabled

# Create backup script on EC2
cat > /opt/simplicost/backup.sh << 'EOF'
#!/bin/bash
DATE=$(date +%Y-%m-%d-%H%M)
BUCKET="simplicost-backups-$(date +%Y)"
DB_URL="postgresql://simplicost:password@rds-endpoint:5432/simplicost"

# Dump database
pg_dump "$DB_URL" | gzip > /tmp/simplicost-backup-$DATE.sql.gz

# Upload to S3
aws s3 cp /tmp/simplicost-backup-$DATE.sql.gz s3://$BUCKET/daily/

# Clean up
rm /tmp/simplicost-backup-$DATE.sql.gz

echo "Backup complete: $DATE"
EOF

chmod +x /opt/simplicost/backup.sh

# Schedule daily backup at 2am
(crontab -l 2>/dev/null; echo "0 2 * * * /opt/simplicost/backup.sh >> /var/log/simplicost-backup.log 2>&1") | crontab -
```

---

## STEP 10 — CloudWatch Monitoring

```bash
# Create CloudWatch alarm for high CPU
aws cloudwatch put-metric-alarm \
  --alarm-name simplicost-high-cpu \
  --alarm-description "CPU > 80% for 5 min" \
  --metric-name CPUUtilization \
  --namespace AWS/EC2 \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=InstanceId,Value=$INSTANCE_ID \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:ap-south-1:ACCOUNT_ID:simplicost-alerts

# Create alarm for low disk space
aws cloudwatch put-metric-alarm \
  --alarm-name simplicost-disk-full \
  --alarm-description "Disk > 85% full" \
  --metric-name DiskSpaceUtilization \
  --namespace System/Linux \
  --statistic Average \
  --period 300 \
  --threshold 85 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:ap-south-1:ACCOUNT_ID:simplicost-alerts
```

---

## STEP 11 — Zero-Downtime Deploy Script

```bash
# Save as /opt/simplicost/deploy.sh

#!/bin/bash
set -e

cd /opt/simplicost

echo "🚀 Starting SimpliCost deployment..."

# Pull latest code
git fetch origin main
git reset --hard origin/main

# Build new images
docker-compose build backend frontend

# Rolling restart — backend first
docker-compose up -d --no-deps backend
sleep 15

# Health check
if curl -sf http://localhost:5000/health > /dev/null; then
  echo "✅ Backend healthy"
else
  echo "❌ Backend health check failed — rolling back"
  git stash
  docker-compose up -d --no-deps backend
  exit 1
fi

# Deploy frontend
docker-compose up -d --no-deps frontend

# Clean up old images
docker image prune -f

echo "✅ Deployment complete!"
```

---

## COST ESTIMATE (ap-south-1 / Mumbai)

| Service | Spec | Monthly Cost |
|---------|------|-------------|
| EC2 t3.medium | 2 vCPU, 4GB RAM | ~$30 |
| RDS db.t3.medium | PostgreSQL 16 | ~$35 |
| ALB | per hour + LCU | ~$20 |
| S3 | 10 GB | ~$0.25 |
| Route 53 | 1 hosted zone | ~$0.50 |
| ACM | SSL cert | Free |
| **Total** | | **~$86/mo** |

For production scale:
- Upgrade to t3.large EC2 ($60/mo)
- Use RDS Multi-AZ for high availability (+$35/mo)
- Add ElastiCache Redis for session caching (+$15/mo)

---

## ENVIRONMENT VARIABLES SUMMARY

### Backend (.env)
```
NODE_ENV=production
PORT=5000
DATABASE_URL=postgresql://simplicost:PASSWORD@RDS_ENDPOINT:5432/simplicost
JWT_SECRET=<64-char hex>
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=<different 64-char hex>
JWT_REFRESH_EXPIRES_IN=7d
BCRYPT_ROUNDS=12
FRONTEND_URL=https://yourdomain.com
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
AUTH_RATE_LIMIT_MAX=10
```

### Frontend (.env)
```
VITE_API_URL=https://yourdomain.com/api
VITE_WS_URL=wss://yourdomain.com/ws
VITE_APP_NAME=SimpliCost
```
