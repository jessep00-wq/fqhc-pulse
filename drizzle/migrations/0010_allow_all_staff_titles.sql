ALTER TABLE public.profiles DROP CONSTRAINT profiles_staff_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_staff_role_check
  CHECK (staff_role IN ('Front Desk', 'MA/RN', 'Provider', 'Care Coordinator', 'QI Manager', 'Quality Director', 'Administrator'));
