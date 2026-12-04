-- Remove admission_number column and its unique constraint/index from students

alter table public.students
  drop constraint if exists students_admission_number_key;

drop index if exists public.students_admission_number_key;

alter table public.students
  drop column if exists admission_number;
