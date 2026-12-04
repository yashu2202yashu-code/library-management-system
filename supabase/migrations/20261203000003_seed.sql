-- Seed branches and categories

insert into branches (code, name) values
  ('CSE', 'Computer Science and Engineering'),
  ('ISE', 'Information Science and Engineering'),
  ('AIML', 'Artificial Intelligence and Machine Learning'),
  ('CSDS', 'Computer Science (Data Science)'),
  ('ECE', 'Electronics and Communication Engineering'),
  ('EEE', 'Electrical and Electronics Engineering'),
  ('ETE', 'Electronics and Telecommunication Engineering'),
  ('MECH', 'Mechanical Engineering'),
  ('CIVIL', 'Civil Engineering'),
  ('RAI', 'Robotics and Artificial Intelligence'),
  ('COMMON', 'First Year Common / Basic Sciences')
on conflict (code) do nothing;

insert into categories (name) values
  ('Textbook'),
  ('Reference'),
  ('Competitive Exams'),
  ('General')
on conflict (name) do nothing;
