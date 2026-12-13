-- HouseFlow Supabase PostgreSQL Schema
-- Matches the entities and relationships in architecture/erd.md.
-- Every application table includes a uuid primary key (default gen_random_uuid()),
-- a user_id foreign key referencing auth.users(id), and a created_at timestamp.

create table if not exists public.households (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    name text not null,
    invite_code text not null unique,
    garbage_day text not null check (
        garbage_day in (
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
            'Saturday',
            'Sunday'
        )
    ),
    member_labels jsonb not null default '[]'::jsonb,
    created_at timestamptz not null default now()
);

create table if not exists public.housemates (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references public.households(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    display_label text not null,
    active_member_label text,
    created_at timestamptz not null default now()
);

create table if not exists public.dish_entries (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references public.households(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    logged_by_label text not null,
    description text,
    created_at timestamptz not null default now(),
    cleared_at timestamptz
);

create table if not exists public.chores (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references public.households(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    title text not null,
    area text not null check (
        area in ('kitchen', 'bathroom', 'living', 'exterior', 'trash')
    ),
    status text not null default 'open' check (
        status in ('open', 'in_progress', 'completed')
    ),
    assigned_to_label text,
    is_weekly_rotation boolean not null default false,
    rotation_index integer,
    completed_at timestamptz,
    created_at timestamptz not null default now()
);

create table if not exists public.supply_items (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references public.households(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    name text not null,
    status text not null default 'stocked' check (
        status in ('stocked', 'low', 'out')
    ),
    note text,
    updated_by_label text not null,
    updated_at timestamptz not null default now(),
    created_at timestamptz not null default now()
);

create table if not exists public.repair_issues (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references public.households(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    title text not null,
    location text not null,
    status text not null default 'open' check (
        status in ('open', 'reported', 'fixed')
    ),
    logged_by_label text not null,
    created_at timestamptz not null default now(),
    reported_at timestamptz,
    fixed_at timestamptz
);

create table if not exists public.house_rules (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references public.households(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    title text not null,
    subtitle text,
    checked boolean not null default false,
    last_checked_at timestamptz,
    created_at timestamptz not null default now()
);

create table if not exists public.reminders (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references public.households(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    dish_entry_id uuid references public.dish_entries(id) on delete cascade,
    chore_id uuid references public.chores(id) on delete cascade,
    reminder_type text not null check (
        reminder_type in ('dish_daytime', 'weekly_rotation', 'garbage_eve')
    ),
    target_label text not null,
    status text not null default 'pending' check (
        status in ('pending', 'sent', 'cleared')
    ),
    scheduled_for timestamptz not null,
    sent_at timestamptz,
    created_at timestamptz not null default now()
);

create table if not exists public.ui_preferences (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null unique references auth.users(id) on delete cascade,
    household_id uuid references public.households(id) on delete set null,
    theme text not null default 'light' check (theme in ('light', 'dark')),
    active_tab text not null default 'today' check (
        active_tab in ('today', 'supplies', 'chores', 'repairs')
    ),
    active_member_label text,
    simulated_hours_offset integer not null default 0,
    force_garbage_eve boolean not null default false,
    created_at timestamptz not null default now()
);
