-- Enable Row Level Security on every table and configure grants

alter table branches enable row level security;
alter table categories enable row level security;
alter table profiles enable row level security;
alter table students enable row level security;
alter table otp_requests enable row level security;
alter table books enable row level security;
alter table book_copies enable row level security;
alter table loans enable row level security;
alter table loan_events enable row level security;

-- Grants
revoke all on all tables in schema public from anon, public;
grant select, insert, update, delete on all tables in schema public to service_role;

grant select on branches, categories, books, loans, loan_events to authenticated;
grant select on profiles, students to authenticated;
grant insert, update, delete on categories to authenticated;
grant update on profiles, students, books, book_copies to authenticated;
grant select on book_copies to authenticated;

-- Sequence grants for authenticated librarians (e.g. categories)
grant usage, select on sequence categories_id_seq to authenticated;

-- Function execution permissions
revoke all on function
  today_ist(),
  calc_fine(date),
  is_librarian(),
  is_head_librarian(),
  issue_book(text, text),
  renew_loan(text, boolean),
  return_book(text, boolean),
  add_book(text, text, text, int, text, text, text, int, text, text, int),
  add_book_copies(text, text, text, int),
  get_catalog(text, text, int, boolean, int, int),
  get_my_borrowed_books()
from public, anon;

grant execute on function
  today_ist(),
  calc_fine(date),
  is_librarian(),
  is_head_librarian(),
  issue_book(text, text),
  renew_loan(text, boolean),
  return_book(text, boolean),
  add_book(text, text, text, int, text, text, text, int, text, text, int),
  add_book_copies(text, text, text, int),
  get_catalog(text, text, int, boolean, int, int),
  get_my_borrowed_books()
to authenticated;

-- RLS Policies

-- branches: all authenticated users can read
create policy "branches_select_authenticated"
  on branches for select to authenticated
  using (true);

-- categories: all authenticated users can read; librarians can manage
create policy "categories_select_authenticated"
  on categories for select to authenticated
  using (true);

create policy "categories_insert_librarian"
  on categories for insert to authenticated
  with check (is_librarian());

create policy "categories_update_librarian"
  on categories for update to authenticated
  using (is_librarian())
  with check (is_librarian());

create policy "categories_delete_librarian"
  on categories for delete to authenticated
  using (is_librarian());

-- profiles: users can read own row; librarians can read all; only head librarian can update profiles
create policy "profiles_select_own_or_librarian"
  on profiles for select to authenticated
  using (id = auth.uid() or is_librarian());

create policy "profiles_update_head_librarian"
  on profiles for update to authenticated
  using (is_head_librarian())
  with check (is_head_librarian());

-- students: students can read own row; librarians can read all; head librarian (or librarian for student details) can update
create policy "students_select_own_or_librarian"
  on students for select to authenticated
  using (id = auth.uid() or is_librarian());

create policy "students_update_head_librarian"
  on students for update to authenticated
  using (is_head_librarian())
  with check (is_head_librarian());

-- books: all authenticated users can read; librarians can update
create policy "books_select_authenticated"
  on books for select to authenticated
  using (auth.uid() is not null);

create policy "books_update_librarian"
  on books for update to authenticated
  using (is_librarian())
  with check (is_librarian());

-- book_copies: ONLY librarians can directly read/update (students use get_catalog and get_my_borrowed_books)
create policy "book_copies_select_librarian"
  on book_copies for select to authenticated
  using (is_librarian());

-- Librarians can update rack, row_no, or non-issued status (available/lost/damaged/withdrawn),
-- but cannot directly set status to 'issued' or modify an 'issued' copy outside functions.
create policy "book_copies_update_librarian"
  on book_copies for update to authenticated
  using (is_librarian() and status <> 'issued')
  with check (is_librarian() and status <> 'issued');

-- loans: students read own; librarians read all; writes only via security definer functions
create policy "loans_select_own_or_librarian"
  on loans for select to authenticated
  using (student_id = auth.uid() or is_librarian());

-- loan_events: students read own; librarians read all; writes only via security definer functions
create policy "loan_events_select_own_or_librarian"
  on loan_events for select to authenticated
  using (
    is_librarian()
    or exists (
      select 1 from loans l
      where l.id = loan_events.loan_id and l.student_id = auth.uid()
    )
  );

-- otp_requests: no policies for authenticated/anon -> completely inaccessible except service_role
