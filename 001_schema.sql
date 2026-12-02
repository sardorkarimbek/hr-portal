-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table (extends auth.users)
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text not null,
  role text not null default 'employee' check (role in ('admin', 'employee')),
  department text,
  position text,
  avatar_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Leave balances
create table public.leave_balances (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  year int not null default extract(year from now()),
  vacation_total int not null default 21,
  vacation_used int not null default 0,
  sick_total int not null default 10,
  sick_used int not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(user_id, year)
);

-- Leave requests
create table public.leave_requests (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text not null check (type in ('vacation', 'sick')),
  start_date date not null,
  end_date date not null,
  days_count int generated always as (end_date - start_date + 1) stored,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text,
  admin_note text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Monthly goals
create table public.monthly_goals (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  created_by uuid references public.profiles(id) not null,
  title text not null,
  description text,
  month int not null check (month between 1 and 12),
  year int not null,
  is_done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Projects
create table public.projects (
  id uuid default uuid_generate_v4() primary key,
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz default now()
);

-- Transport expenses
create table public.transport_expenses (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  description text not null,
  amount numeric(10,2) not null,
  currency text not null default 'UZS',
  project text not null,
  expense_date date not null,
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected')),
  admin_note text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- RLS Policies
alter table public.profiles enable row level security;
alter table public.leave_balances enable row level security;
alter table public.leave_requests enable row level security;
alter table public.monthly_goals enable row level security;
alter table public.transport_expenses enable row level security;
alter table public.projects enable row level security;

-- Profiles policies
create policy "Users can view all profiles" on public.profiles for select using (true);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Admins can insert profiles" on public.profiles for insert with check (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  or not exists (select 1 from public.profiles limit 1)
);

-- Leave balances policies
create policy "Users can view own balances" on public.leave_balances for select using (
  auth.uid() = user_id or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins can manage balances" on public.leave_balances for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "System can insert balances" on public.leave_balances for insert with check (true);

-- Leave requests policies
create policy "Users can view own requests" on public.leave_requests for select using (
  auth.uid() = user_id or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Users can create own requests" on public.leave_requests for insert with check (auth.uid() = user_id);
create policy "Users can update own pending requests" on public.leave_requests for update using (
  (auth.uid() = user_id and status = 'pending') or
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- Monthly goals policies
create policy "Users can view own goals" on public.monthly_goals for select using (
  auth.uid() = user_id or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins can manage goals" on public.monthly_goals for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Users can mark own goals done" on public.monthly_goals for update using (auth.uid() = user_id);

-- Transport expenses policies
create policy "Users can view own expenses" on public.transport_expenses for select using (
  auth.uid() = user_id or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Users can create own expenses" on public.transport_expenses for insert with check (auth.uid() = user_id);
create policy "Admins can update expenses" on public.transport_expenses for update using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- Projects policies
create policy "All users can view projects" on public.projects for select using (true);
create policy "Admins can manage projects" on public.projects for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- Trigger: auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'employee')
  );

  -- Create leave balance for current year
  insert into public.leave_balances (user_id, year)
  values (new.id, extract(year from now())::int);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Trigger: update leave balance when request approved
create or replace function public.update_leave_balance_on_approval()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  req_year int;
begin
  if NEW.status = 'approved' and OLD.status = 'pending' then
    req_year := extract(year from NEW.start_date)::int;

    if NEW.type = 'vacation' then
      update public.leave_balances
      set vacation_used = vacation_used + NEW.days_count,
          updated_at = now()
      where user_id = NEW.user_id and year = req_year;
    elsif NEW.type = 'sick' then
      update public.leave_balances
      set sick_used = sick_used + NEW.days_count,
          updated_at = now()
      where user_id = NEW.user_id and year = req_year;
    end if;
  end if;

  if NEW.status = 'rejected' and OLD.status = 'approved' then
    req_year := extract(year from NEW.start_date)::int;

    if NEW.type = 'vacation' then
      update public.leave_balances
      set vacation_used = greatest(0, vacation_used - NEW.days_count),
          updated_at = now()
      where user_id = NEW.user_id and year = req_year;
    elsif NEW.type = 'sick' then
      update public.leave_balances
      set sick_used = greatest(0, sick_used - NEW.days_count),
          updated_at = now()
      where user_id = NEW.user_id and year = req_year;
    end if;
  end if;

  return NEW;
end;
$$;

create trigger on_leave_request_update
  after update on public.leave_requests
  for each row execute procedure public.update_leave_balance_on_approval();

-- Insert default projects
insert into public.projects (name) values
  ('DIMATE Internal'),
  ('Client Project'),
  ('Other');
