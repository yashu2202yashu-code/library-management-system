-- Initial schema for Engineering College Library Management System

create type user_role as enum ('student', 'librarian');
create type copy_status as enum ('available', 'issued', 'lost', 'damaged', 'withdrawn');

create table branches (
  code text primary key,
  name text not null,
  last_book_no int not null default 0
);

create table categories (
  id serial primary key,
  name text unique not null
);

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role user_role not null,
  is_head_librarian boolean not null default false,
  full_name text not null,
  email text unique not null,
  created_at timestamptz not null default now()
);

create table students (
  id uuid primary key references profiles on delete cascade,
  usn text unique not null,
  admission_number text unique not null,
  branch_code text not null references branches,
  year int not null check (year between 1 and 4)
);

create table otp_requests (
  email text primary key,
  usn text not null,
  payload jsonb not null,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  last_sent_at timestamptz not null default now()
);

create table books (
  id text primary key,
  title text not null,
  author text not null,
  publisher text,
  publish_year int,
  edition text,
  isbn text,
  branch_code text not null references branches,
  category_id int not null references categories,
  created_at timestamptz not null default now()
);

create table book_copies (
  id text primary key,
  book_id text not null references books on delete restrict,
  rack text not null,
  row_no text not null,
  status copy_status not null default 'available',
  created_at timestamptz not null default now()
);

create table loans (
  id uuid primary key default gen_random_uuid(),
  copy_id text not null references book_copies on delete restrict,
  student_id uuid not null references students on delete restrict,
  issued_on date not null,
  due_on date not null,
  returned_on date,
  renew_count int not null default 0,
  issued_by uuid not null references profiles
);

create unique index one_active_loan_per_copy on loans(copy_id) where returned_on is null;
create index idx_loans_student_active on loans(student_id) where returned_on is null;
create index idx_books_branch_category on books(branch_code, category_id);
create index idx_book_copies_book_status on book_copies(book_id, status);

create table loan_events (
  id bigserial primary key,
  loan_id uuid not null references loans on delete cascade,
  type text not null check (type in ('issue', 'renew', 'return')),
  fine_collected int not null default 0,
  old_due date,
  new_due date,
  done_by uuid not null references profiles,
  created_at timestamptz not null default now()
);

-- Timezone-aware date helpers (Asia/Kolkata)
create function today_ist() returns date
language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

create function calc_fine(due date) returns int
language sql stable as $$
  select greatest(0, today_ist() - due)
$$;

-- Role helpers
create function is_librarian() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from profiles where id = auth.uid() and role = 'librarian'
  )
$$;

create function is_head_librarian() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from profiles
    where id = auth.uid() and role = 'librarian' and is_head_librarian = true
  )
$$;

-- Issue a book copy to a student by USN
create function issue_book(p_copy text, p_usn text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  s uuid;
  c book_copies;
  l uuid;
  d date := today_ist();
begin
  if not is_librarian() then
    raise exception 'Not allowed';
  end if;

  select id into s from students where upper(usn) = upper(trim(p_usn)) for update;
  if s is null then
    raise exception 'Student not registered';
  end if;

  select * into c from book_copies where id = trim(p_copy) for update;
  if c.id is null or c.status <> 'available' then
    raise exception 'Copy not available';
  end if;

  if exists(
    select 1 from loans
    where student_id = s and returned_on is null and due_on < d
  ) then
    raise exception 'Student has an overdue book';
  end if;

  if (select count(*) from loans where student_id = s and returned_on is null) >= 3 then
    raise exception 'Maximum limit of 3 active borrowed books reached';
  end if;

  if exists(
    select 1 from loans x
    join book_copies y on y.id = x.copy_id
    where x.student_id = s and x.returned_on is null and y.book_id = c.book_id
  ) then
    raise exception 'Student already holds a copy of this title';
  end if;

  insert into loans(copy_id, student_id, issued_on, due_on, issued_by)
  values (c.id, s, d, d + 15, auth.uid())
  returning id into l;

  update book_copies set status = 'issued' where id = c.id;

  insert into loan_events(loan_id, type, new_due, done_by)
  values (l, 'issue', d + 15, auth.uid());

  return l;
end
$$;

-- Renew an active borrowed book: always sets due_on = today_ist() + 15 (no stacking)
create function renew_loan(p_copy text, p_fine_collected boolean default false) returns date
language plpgsql security definer set search_path = public as $$
declare
  l loans;
  f int;
  nd date;
begin
  if not is_librarian() then
    raise exception 'Not allowed';
  end if;

  select * into l from loans
  where copy_id = trim(p_copy) and returned_on is null
  for update;

  if l.id is null then
    raise exception 'No active borrow record for this copy';
  end if;

  f := calc_fine(l.due_on);
  if f > 0 and p_fine_collected is not true then
    raise exception 'Collect fine of Rs % before renewing', f;
  end if;

  -- Renewal applies for next 15 days from today only (not added onto remaining days)
  nd := today_ist() + 15;

  update loans
  set due_on = nd, renew_count = renew_count + 1
  where id = l.id;

  insert into loan_events(loan_id, type, fine_collected, old_due, new_due, done_by)
  values (l.id, 'renew', f, l.due_on, nd, auth.uid());

  return nd;
end
$$;

-- Return a borrowed book copy
create function return_book(p_copy text, p_fine_collected boolean default false) returns int
language plpgsql security definer set search_path = public as $$
declare
  l loans;
  f int;
begin
  if not is_librarian() then
    raise exception 'Not allowed';
  end if;

  select * into l from loans
  where copy_id = trim(p_copy) and returned_on is null
  for update;

  if l.id is null then
    raise exception 'No active borrow record for this copy';
  end if;

  f := calc_fine(l.due_on);
  if f > 0 and p_fine_collected is not true then
    raise exception 'Collect fine of Rs % before returning', f;
  end if;

  update loans set returned_on = today_ist() where id = l.id;
  update book_copies set status = 'available' where id = l.copy_id;

  insert into loan_events(loan_id, type, fine_collected, old_due, done_by)
  values (l.id, 'return', f, l.due_on, auth.uid());

  return f;
end
$$;

-- Add a new book title and its initial physical copies
create function add_book(
  p_title text,
  p_author text,
  p_publisher text,
  p_year int,
  p_edition text,
  p_isbn text,
  p_branch text,
  p_category int,
  p_rack text,
  p_row text,
  p_copies int
) returns text
language plpgsql security definer set search_path = public as $$
declare
  n int;
  bid text;
begin
  if not is_librarian() then
    raise exception 'Not allowed';
  end if;

  if p_copies is null or p_copies < 1 then
    raise exception 'Copies must be at least 1';
  end if;

  update branches
  set last_book_no = last_book_no + 1
  where code = p_branch
  returning last_book_no into n;

  if n is null then
    raise exception 'Unknown branch';
  end if;

  bid := p_branch || '-' || lpad(n::text, greatest(4, length(n::text)), '0');

  insert into books(id, title, author, publisher, publish_year, edition, isbn, branch_code, category_id)
  values (bid, trim(p_title), trim(p_author), nullif(trim(p_publisher), ''), p_year, nullif(trim(p_edition), ''), nullif(trim(p_isbn), ''), p_branch, p_category);

  insert into book_copies(id, book_id, rack, row_no)
  select
    bid || '-C' || lpad(i::text, greatest(2, length(i::text)), '0'),
    bid,
    trim(p_rack),
    trim(p_row)
  from generate_series(1, p_copies) i;

  return bid;
end
$$;

-- Add additional physical copies to an existing book title
create function add_book_copies(
  p_book_id text,
  p_rack text,
  p_row text,
  p_copies int
) returns int
language plpgsql security definer set search_path = public as $$
declare
  max_no int;
begin
  if not is_librarian() then
    raise exception 'Not allowed';
  end if;

  if p_copies is null or p_copies < 1 then
    raise exception 'Copies must be at least 1';
  end if;

  if not exists(select 1 from books where id = p_book_id) then
    raise exception 'Book not found';
  end if;

  select coalesce(max(substring(id from '-C(\d+)$')::int), 0)
  into max_no
  from book_copies
  where book_id = p_book_id;

  insert into book_copies(id, book_id, rack, row_no)
  select
    p_book_id || '-C' || lpad((max_no + i)::text, greatest(2, length((max_no + i)::text)), '0'),
    p_book_id,
    trim(p_rack),
    trim(p_row)
  from generate_series(1, p_copies) i;

  return p_copies;
end
$$;

-- Student-safe catalog: counts only, no shelf or borrower data
create function get_catalog(
  q text default null,
  p_branch text default null,
  p_category int default null,
  p_available boolean default false,
  p_limit int default 20,
  p_offset int default 0
)
returns table(
  id text,
  title text,
  author text,
  publish_year int,
  branch_code text,
  category text,
  total bigint,
  available bigint
)
language sql stable security definer set search_path = public as $$
  select
    b.id,
    b.title,
    b.author,
    b.publish_year,
    b.branch_code,
    c.name,
    count(k.id) filter (where k.status in ('available', 'issued')),
    count(k.id) filter (where k.status = 'available')
  from books b
  join categories c on c.id = b.category_id
  left join book_copies k on k.book_id = b.id
  where auth.uid() is not null
    and (
      q is null or q = ''
      or b.title ilike '%' || q || '%'
      or b.author ilike '%' || q || '%'
      or b.id ilike '%' || q || '%'
      or b.isbn ilike '%' || q || '%'
    )
    and (p_branch is null or p_branch = '' or b.branch_code = p_branch)
    and (p_category is null or b.category_id = p_category)
  group by b.id, c.name
  having not p_available or count(k.id) filter (where k.status = 'available') > 0
  order by b.title
  limit least(p_limit, 100)
  offset p_offset
$$;

-- Student-safe own borrowed books & history (no rack/row or other students' data)
create function get_my_borrowed_books()
returns table(
  loan_id uuid,
  copy_id text,
  book_id text,
  title text,
  author text,
  branch_code text,
  issued_on date,
  due_on date,
  returned_on date,
  renew_count int,
  current_fine int,
  fine_paid bigint,
  days_overdue int,
  days_left int
)
language sql stable security definer set search_path = public as $$
  select
    l.id,
    l.copy_id,
    b.id,
    b.title,
    b.author,
    b.branch_code,
    l.issued_on,
    l.due_on,
    l.returned_on,
    l.renew_count,
    case when l.returned_on is null then calc_fine(l.due_on) else 0 end,
    coalesce((select sum(e.fine_collected) from loan_events e where e.loan_id = l.id), 0),
    case when l.returned_on is null then greatest(0, today_ist() - l.due_on) else 0 end,
    case when l.returned_on is null then greatest(0, l.due_on - today_ist()) else 0 end
  from loans l
  join book_copies bc on bc.id = l.copy_id
  join books b on b.id = bc.book_id
  where l.student_id = auth.uid()
  order by l.returned_on is not null, l.issued_on desc
$$;
