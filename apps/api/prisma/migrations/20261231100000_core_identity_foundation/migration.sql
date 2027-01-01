-- Core identity and organization foundation.
-- RLS is enabled and client-role grants are revoked: all application data access
-- is expected to pass through the trusted NestJS API, not the Supabase Data API.

CREATE TYPE "OrganizationStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'ARCHIVED');
CREATE TYPE "SystemRole" AS ENUM ('CEO', 'ADMIN', 'MEMBER');
CREATE TYPE "MemberStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED', 'LEFT');
CREATE TYPE "DepartmentStatus" AS ENUM ('ACTIVE', 'ARCHIVED');
CREATE TYPE "PositionStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');
CREATE TYPE "PositionAssignmentStatus" AS ENUM ('ACTIVE', 'ENDED', 'CANCELLED');

CREATE TABLE "organizations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" VARCHAR(160) NOT NULL,
  "slug" VARCHAR(80) NOT NULL,
  "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
  "status" "OrganizationStatus" NOT NULL DEFAULT 'DRAFT',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "auth_provider_id" UUID NOT NULL,
  "username" VARCHAR(32) NOT NULL,
  "email" VARCHAR(320),
  "full_name" VARCHAR(160) NOT NULL,
  "must_change_password" BOOLEAN NOT NULL DEFAULT FALSE,
  "avatar_path" VARCHAR(512),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "organization_members" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "system_role" "SystemRole" NOT NULL,
  "status" "MemberStatus" NOT NULL DEFAULT 'INVITED',
  "joined_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "employee_profiles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "member_id" UUID NOT NULL,
  "employee_number" VARCHAR(40) NOT NULL,
  "full_name" VARCHAR(160) NOT NULL,
  "date_of_birth" DATE,
  "phone" VARCHAR(32),
  "contact_email" VARCHAR(320),
  "joined_at" DATE NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "employee_profiles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "departments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "normalized_name" VARCHAR(120) NOT NULL,
  "description" TEXT,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "status" "DepartmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "positions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "department_id" UUID,
  "name" VARCHAR(120) NOT NULL,
  "normalized_name" VARCHAR(120) NOT NULL,
  "description" TEXT,
  "capacity" INTEGER,
  "status" "PositionStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "positions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "position_assignments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "member_id" UUID NOT NULL,
  "position_id" UUID NOT NULL,
  "start_at" TIMESTAMPTZ(6) NOT NULL,
  "end_at" TIMESTAMPTZ(6),
  "status" "PositionAssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "position_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "position_assignments_dates_check" CHECK ("end_at" IS NULL OR "end_at" >= "start_at"),
  CONSTRAINT "position_assignments_status_dates_check" CHECK (
    ("status" = 'ACTIVE' AND "end_at" IS NULL) OR
    ("status" IN ('ENDED', 'CANCELLED') AND "end_at" IS NOT NULL)
  )
);

CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");
CREATE UNIQUE INDEX "users_auth_provider_id_key" ON "users"("auth_provider_id");
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "organization_members_organization_id_user_id_key" ON "organization_members"("organization_id", "user_id");
CREATE UNIQUE INDEX "organization_members_id_organization_id_key" ON "organization_members"("id", "organization_id");
CREATE INDEX "organization_members_user_id_status_idx" ON "organization_members"("user_id", "status");
CREATE INDEX "organization_members_organization_id_status_system_role_idx" ON "organization_members"("organization_id", "status", "system_role");

CREATE UNIQUE INDEX "employee_profiles_member_id_organization_id_key"
  ON "employee_profiles"("member_id", "organization_id");

CREATE UNIQUE INDEX "employee_profiles_organization_id_employee_number_key"
  ON "employee_profiles"("organization_id", "employee_number");
CREATE INDEX "employee_profiles_organization_id_full_name_idx" ON "employee_profiles"("organization_id", "full_name");
CREATE UNIQUE INDEX "departments_organization_id_normalized_name_key" ON "departments"("organization_id", "normalized_name");
CREATE UNIQUE INDEX "departments_id_organization_id_key" ON "departments"("id", "organization_id");
CREATE INDEX "departments_organization_id_status_sort_order_idx" ON "departments"("organization_id", "status", "sort_order");
CREATE UNIQUE INDEX "positions_organization_id_normalized_name_key" ON "positions"("organization_id", "normalized_name");
CREATE UNIQUE INDEX "positions_id_organization_id_key" ON "positions"("id", "organization_id");
CREATE INDEX "positions_organization_id_status_idx" ON "positions"("organization_id", "status");
CREATE INDEX "positions_department_id_organization_id_idx" ON "positions"("department_id", "organization_id");
CREATE INDEX "position_assignments_organization_id_member_id_status_idx" ON "position_assignments"("organization_id", "member_id", "status");
CREATE INDEX "position_assignments_organization_id_position_id_status_idx" ON "position_assignments"("organization_id", "position_id", "status");

-- One current position per member in an organization. Historical assignments remain.
CREATE UNIQUE INDEX "position_assignments_one_active_per_member_key"
  ON "position_assignments"("organization_id", "member_id")
  WHERE "status" = 'ACTIVE';

ALTER TABLE "organization_members"
  ADD CONSTRAINT "organization_members_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "organization_members_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "employee_profiles"
  ADD CONSTRAINT "employee_profiles_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "employee_profiles_member_id_organization_id_fkey"
  FOREIGN KEY ("member_id", "organization_id") REFERENCES "organization_members"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "departments"
  ADD CONSTRAINT "departments_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "positions"
  ADD CONSTRAINT "positions_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "positions_department_id_organization_id_fkey"
  FOREIGN KEY ("department_id", "organization_id") REFERENCES "departments"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "position_assignments"
  ADD CONSTRAINT "position_assignments_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "position_assignments_member_id_organization_id_fkey"
  FOREIGN KEY ("member_id", "organization_id") REFERENCES "organization_members"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "position_assignments_position_id_organization_id_fkey"
  FOREIGN KEY ("position_id", "organization_id") REFERENCES "positions"("id", "organization_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Canonical lowercase usernames are required for predictable, case-insensitive login.
ALTER TABLE "users" ADD CONSTRAINT "users_username_normalized_check"
  CHECK ("username" = lower("username") AND "username" ~ '^[a-z0-9][a-z0-9._-]{2,31}$');
ALTER TABLE "users" ADD CONSTRAINT "users_email_normalized_check"
  CHECK ("email" IS NULL OR "email" = lower("email"));
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_slug_normalized_check"
  CHECK ("slug" = lower("slug") AND "slug" ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$');
ALTER TABLE "employee_profiles" ADD CONSTRAINT "employee_profiles_employee_number_check"
  CHECK (length(trim("employee_number")) > 0);
ALTER TABLE "positions" ADD CONSTRAINT "positions_capacity_check"
  CHECK ("capacity" IS NULL OR "capacity" >= 0);

-- Validate Department and Position names.
ALTER TABLE "departments"
  ADD CONSTRAINT "departments_name_not_blank_check"
  CHECK (length(btrim("name")) > 0),
  ADD CONSTRAINT "departments_normalized_name_check"
  CHECK ("normalized_name" = lower(btrim("name")));

ALTER TABLE "positions"
  ADD CONSTRAINT "positions_name_not_blank_check"
  CHECK (length(btrim("name")) > 0),
  ADD CONSTRAINT "positions_normalized_name_check"
  CHECK ("normalized_name" = lower(btrim("name")));

-- Application data is private. The trusted NestJS server connects through its
-- server-side database credentials. No direct browser role gets table grants.
REVOKE ALL ON TABLE
  "organizations", "users", "organization_members", "employee_profiles",
  "departments", "positions", "position_assignments"
FROM anon, authenticated;

ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "organization_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "employee_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "departments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "positions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "position_assignments" ENABLE ROW LEVEL SECURITY;
