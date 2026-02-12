import postgres from 'postgres';

const connectionString = process.env.DATABASE_URL || 'postgres://noda:noda@localhost:5432/noda';

async function migrate() {
  const sql = postgres(connectionString);

  console.log('Running migrations...');

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      name VARCHAR(100) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'user',
      push_token TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users(email)`;

  await sql`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token VARCHAR(500) NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS refresh_tokens_user_idx ON refresh_tokens(user_id)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS refresh_tokens_token_idx ON refresh_tokens(token)`;

  await sql`
    CREATE TABLE IF NOT EXISTS roles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(200) NOT NULL,
      description TEXT DEFAULT '',
      persona TEXT NOT NULL,
      goals JSONB NOT NULL DEFAULT '[]',
      constraints JSONB NOT NULL DEFAULT '[]',
      dos JSONB NOT NULL DEFAULT '[]',
      donts JSONB NOT NULL DEFAULT '[]',
      tone VARCHAR(500) DEFAULT '',
      tools_allowed JSONB NOT NULL DEFAULT '[]',
      qa_rubric JSONB NOT NULL DEFAULT '[]',
      is_template BOOLEAN NOT NULL DEFAULT false,
      created_by UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS roles_created_by_idx ON roles(created_by)`;
  await sql`CREATE INDEX IF NOT EXISTS roles_is_template_idx ON roles(is_template)`;

  await sql`
    CREATE TABLE IF NOT EXISTS workflows (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(200) NOT NULL,
      description TEXT DEFAULT '',
      steps JSONB NOT NULL DEFAULT '[]',
      created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      is_template BOOLEAN NOT NULL DEFAULT false,
      tags JSONB NOT NULL DEFAULT '[]',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS workflows_created_by_idx ON workflows(created_by)`;
  await sql`CREATE INDEX IF NOT EXISTS workflows_is_template_idx ON workflows(is_template)`;

  await sql`
    CREATE TABLE IF NOT EXISTS runs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status VARCHAR(20) NOT NULL DEFAULT 'queued',
      inputs JSONB NOT NULL DEFAULT '{}',
      step_results JSONB NOT NULL DEFAULT '[]',
      idempotency_key VARCHAR(255),
      started_at TIMESTAMPTZ,
      completed_at TIMESTAMPTZ,
      error TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS runs_workflow_idx ON runs(workflow_id)`;
  await sql`CREATE INDEX IF NOT EXISTS runs_user_idx ON runs(user_id)`;
  await sql`CREATE INDEX IF NOT EXISTS runs_status_idx ON runs(status)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS runs_idempotency_idx ON runs(idempotency_key)`;

  await sql`
    CREATE TABLE IF NOT EXISTS artifacts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      run_id UUID NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      step_id UUID NOT NULL,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title VARCHAR(200) NOT NULL,
      content TEXT NOT NULL,
      format VARCHAR(20) NOT NULL DEFAULT 'markdown',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS artifacts_run_idx ON artifacts(run_id)`;
  await sql`CREATE INDEX IF NOT EXISTS artifacts_user_idx ON artifacts(user_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS user_secrets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name VARCHAR(100) NOT NULL,
      provider VARCHAR(50) NOT NULL,
      encrypted_value TEXT NOT NULL,
      iv VARCHAR(32) NOT NULL,
      auth_tag VARCHAR(32) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS user_secrets_user_idx ON user_secrets(user_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS audit_log (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      action VARCHAR(100) NOT NULL,
      resource VARCHAR(50) NOT NULL,
      resource_id UUID,
      metadata JSONB DEFAULT '{}',
      timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS audit_log_user_idx ON audit_log(user_id)`;
  await sql`CREATE INDEX IF NOT EXISTS audit_log_action_idx ON audit_log(action)`;
  await sql`CREATE INDEX IF NOT EXISTS audit_log_timestamp_idx ON audit_log(timestamp)`;

  await sql`
    CREATE TABLE IF NOT EXISTS telemetry_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      event VARCHAR(100) NOT NULL,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      metadata JSONB DEFAULT '{}',
      timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS telemetry_event_idx ON telemetry_events(event)`;
  await sql`CREATE INDEX IF NOT EXISTS telemetry_user_idx ON telemetry_events(user_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS sync_queue (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      table_name VARCHAR(50) NOT NULL,
      operation VARCHAR(10) NOT NULL,
      data JSONB NOT NULL,
      local_timestamp TIMESTAMPTZ NOT NULL,
      server_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      applied BOOLEAN NOT NULL DEFAULT false
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS sync_queue_user_idx ON sync_queue(user_id)`;
  await sql`CREATE INDEX IF NOT EXISTS sync_queue_applied_idx ON sync_queue(applied)`;

  console.log('Migrations complete.');
  await sql.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
