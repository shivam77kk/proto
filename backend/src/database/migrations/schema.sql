-- ClearPort CHA (Clearing/Custom House Agency) MySQL Schema
-- Every table includes audit columns: CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive

CREATE TABLE IF NOT EXISTS users (
  UserId VARCHAR(20) NOT NULL,
  EmployeeId VARCHAR(30) NOT NULL,
  FullName VARCHAR(120) NOT NULL,
  Email VARCHAR(191) NOT NULL,
  PasswordHash VARCHAR(255) NOT NULL,
  Role ENUM('Admin', 'OperationManager') NOT NULL,
  Department VARCHAR(120) NOT NULL DEFAULT '',
  Phone VARCHAR(30) NOT NULL DEFAULT '',
  LastLoginDate DATETIME(3) NULL,
  DeletedAt DATETIME(3) NULL,
  DeletedBy VARCHAR(50) NULL,
  CreatedBy VARCHAR(50) NOT NULL,
  CreatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UpdatedBy VARCHAR(50) NOT NULL,
  UpdatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  IsActive TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (UserId),
  UNIQUE KEY uq_users_employee_id (EmployeeId),
  UNIQUE KEY uq_users_email (Email),
  KEY idx_users_role_active (Role, IsActive, DeletedAt),
  KEY idx_users_updated_date (UpdatedDate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_sessions (
  SessionId VARCHAR(64) NOT NULL,
  UserId VARCHAR(20) NOT NULL,
  TokenHash CHAR(64) NOT NULL,
  RememberMe TINYINT(1) NOT NULL DEFAULT 1,
  ExpiresAt DATETIME(3) NOT NULL,
  RevokedAt DATETIME(3) NULL,
  RevokedReason VARCHAR(100) NULL,
  IpAddress VARCHAR(64) NULL,
  UserAgent VARCHAR(255) NULL,
  CreatedBy VARCHAR(50) NOT NULL,
  CreatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UpdatedBy VARCHAR(50) NOT NULL,
  UpdatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  IsActive TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (SessionId),
  UNIQUE KEY uq_sessions_token_hash (TokenHash),
  KEY idx_sessions_user_active (UserId, IsActive, RevokedAt),
  KEY idx_sessions_expires_at (ExpiresAt),
  CONSTRAINT fk_sessions_user
    FOREIGN KEY (UserId) REFERENCES users (UserId)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shipping_companies (
  CompanyId VARCHAR(20) NOT NULL,
  CompanyName VARCHAR(150) NOT NULL,
  OnlineTrackingAvailable TINYINT(1) NOT NULL DEFAULT 0,
  OnlineTrackingUrl VARCHAR(500) NOT NULL DEFAULT '',
  Status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  CreatedBy VARCHAR(50) NOT NULL,
  CreatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UpdatedBy VARCHAR(50) NOT NULL,
  UpdatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  IsActive TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (CompanyId),
  UNIQUE KEY uq_shipping_companies_name (CompanyName),
  KEY idx_shipping_companies_status (Status, OnlineTrackingAvailable)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS containers (
  ContainerId VARCHAR(30) NOT NULL,
  SourcePort VARCHAR(150) NOT NULL,
  DestinationPort VARCHAR(150) NOT NULL,
  Eta DATETIME(3) NULL,
  ShippingCompanyId VARCHAR(20) NOT NULL,
  CustomerName VARCHAR(150) NOT NULL,
  ItemName VARCHAR(200) NOT NULL DEFAULT '',
  Address TEXT NULL,
  CustomerPhone VARCHAR(40) NOT NULL DEFAULT '',
  CustomerEmail VARCHAR(191) NOT NULL DEFAULT '',
  Status ENUM('YetToStart', 'InTransit', 'Arrived', 'Delivered', 'Archived') NOT NULL DEFAULT 'YetToStart',
  CreatedBy VARCHAR(50) NOT NULL,
  CreatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UpdatedBy VARCHAR(50) NOT NULL,
  UpdatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  IsActive TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (ContainerId),
  KEY idx_containers_status_active (Status, IsActive),
  KEY idx_containers_company (ShippingCompanyId),
  KEY idx_containers_eta (Eta),
  KEY idx_containers_updated (UpdatedDate),
  CONSTRAINT fk_containers_company
    FOREIGN KEY (ShippingCompanyId) REFERENCES shipping_companies (CompanyId)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS container_tracking (
  TrackingId VARCHAR(24) NOT NULL,
  ContainerId VARCHAR(30) NOT NULL,
  OldStatus ENUM('YetToStart', 'InTransit', 'Arrived', 'Delivered', 'Archived') NULL,
  NewStatus ENUM('YetToStart', 'InTransit', 'Arrived', 'Delivered', 'Archived') NOT NULL,
  Location VARCHAR(150) NOT NULL DEFAULT '',
  MilestoneTitle VARCHAR(180) NOT NULL DEFAULT '',
  VesselName VARCHAR(150) NOT NULL DEFAULT '',
  Comment TEXT NOT NULL,
  CreatedBy VARCHAR(50) NOT NULL,
  CreatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UpdatedBy VARCHAR(50) NOT NULL,
  UpdatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  IsActive TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (TrackingId),
  KEY idx_tracking_container_date (ContainerId, UpdatedDate DESC),
  KEY idx_tracking_updated_date (UpdatedDate DESC, TrackingId DESC),
  KEY idx_tracking_updated_by (UpdatedBy),
  KEY idx_tracking_new_status (NewStatus),
  CONSTRAINT fk_tracking_container
    FOREIGN KEY (ContainerId) REFERENCES containers (ContainerId)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS carrier_sync_jobs (
  JobId VARCHAR(24) NOT NULL,
  ContainerId VARCHAR(30) NOT NULL,
  ShippingCompanyId VARCHAR(20) NOT NULL,
  PortalUrl VARCHAR(500) NOT NULL DEFAULT '',
  DurationSec INT UNSIGNED NOT NULL DEFAULT 0,
  JobStatus ENUM('Queued', 'Running', 'Completed', 'Failed', 'Disabled') NOT NULL DEFAULT 'Completed',
  ExtractedStatus ENUM('YetToStart', 'InTransit', 'Arrived', 'Delivered', 'Archived') NULL,
  ExecutedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  Summary TEXT NOT NULL,
  CreatedBy VARCHAR(50) NOT NULL,
  CreatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UpdatedBy VARCHAR(50) NOT NULL,
  UpdatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  IsActive TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (JobId),
  KEY idx_sync_jobs_container_exec (ContainerId, ExecutedAt DESC),
  KEY idx_sync_jobs_company (ShippingCompanyId),
  CONSTRAINT fk_sync_jobs_container
    FOREIGN KEY (ContainerId) REFERENCES containers (ContainerId)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_sync_jobs_company
    FOREIGN KEY (ShippingCompanyId) REFERENCES shipping_companies (CompanyId)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clearance_trends (
  TrendId INT NOT NULL AUTO_INCREMENT,
  WeekLabel VARCHAR(20) NOT NULL,
  SortOrder INT NOT NULL,
  ClearedCount INT NOT NULL DEFAULT 0,
  InTransitCount INT NOT NULL DEFAULT 0,
  DelayedCount INT NOT NULL DEFAULT 0,
  AutoSyncedCount INT NOT NULL DEFAULT 0,
  ManualCount INT NOT NULL DEFAULT 0,
  CreatedBy VARCHAR(50) NOT NULL,
  CreatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UpdatedBy VARCHAR(50) NOT NULL,
  UpdatedDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  IsActive TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (TrendId),
  UNIQUE KEY uq_clearance_trends_week (WeekLabel),
  KEY idx_clearance_trends_sort (SortOrder)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
