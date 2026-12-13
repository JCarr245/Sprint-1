-- HouseFlow Seed Data (5 realistic fictional rows per table)
-- Uses placeholder @example.test emails and display labels/initials only (per NFR-1).

-- 1. Placeholder Supabase auth.users rows so foreign keys resolve in local/dev seeding
insert into auth.users (id, email, created_at)
values
    ('11111111-1111-4111-8111-111111111101', 'housemate1@example.test', now() - interval '30 days'),
    ('11111111-1111-4111-8111-111111111102', 'housemate2@example.test', now() - interval '29 days'),
    ('11111111-1111-4111-8111-111111111103', 'housemate3@example.test', now() - interval '28 days'),
    ('11111111-1111-4111-8111-111111111104', 'housemate4@example.test', now() - interval '27 days'),
    ('11111111-1111-4111-8111-111111111105', 'housemate5@example.test', now() - interval '20 days')
on conflict (id) do nothing;

-- 2. Households (5 rows)
insert into public.households (id, user_id, name, invite_code, garbage_day, member_labels, created_at)
values
    ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Cedar Street House', 'CEDAR4', 'Tuesday', '["Alex M.", "Sam K.", "Jordan P.", "Taylor R."]'::jsonb, now() - interval '25 days'),
    ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111105', 'Maple Porch 4B', 'MAPLE2', 'Thursday', '["Casey L.", "Riley C."]'::jsonb, now() - interval '18 days'),
    ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102', 'Oak Ave Annex', 'OAKANX', 'Wednesday', '["Devon B.", "Morgan T."]'::jsonb, now() - interval '14 days'),
    ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111103', 'Pine Duplex North', 'PINEN1', 'Friday', '["Avery W.", "Quinn H."]'::jsonb, now() - interval '10 days'),
    ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111104', 'Elm St Bungalow', 'ELMBG5', 'Monday', '["Jamie D.", "Parker N."]'::jsonb, now() - interval '7 days');

-- 3. Housemates (5 rows)
insert into public.housemates (id, household_id, user_id, display_label, active_member_label, created_at)
values
    ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Alex M.', 'Alex M.', now() - interval '25 days'),
    ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'Sam K.', 'Sam K.', now() - interval '24 days'),
    ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111103', 'Jordan P.', 'Jordan P.', now() - interval '24 days'),
    ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111104', 'Taylor R.', 'Taylor R.', now() - interval '23 days'),
    ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111105', 'Casey L.', 'Casey L.', now() - interval '18 days');

-- 4. Dish Entries (5 rows)
insert into public.dish_entries (id, household_id, user_id, logged_by_label, description, created_at, cleared_at)
values
    ('44444444-4444-4444-8444-444444444401', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Alex M.', 'Cast-iron skillet and two breakfast plates', now() - interval '4 hours', null),
    ('44444444-4444-4444-8444-444444444402', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'Sam K.', 'Pasta pot, colander, and wooden spoon', now() - interval '2 hours', null),
    ('44444444-4444-4444-8444-444444444403', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111103', 'Jordan P.', 'Smoothie blender pitcher and mug', now() - interval '45 minutes', null),
    ('44444444-4444-4444-8444-444444444404', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111104', 'Taylor R.', 'Baking sheet and mixing bowl', now() - interval '1 day', now() - interval '20 hours'),
    ('44444444-4444-4444-8444-444444444405', '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111105', 'Casey L.', 'Soup saucepan and ladle', now() - interval '6 hours', now() - interval '1 hour');

-- 5. Chores (5 rows)
insert into public.chores (id, household_id, user_id, title, area, status, assigned_to_label, is_weekly_rotation, rotation_index, completed_at, created_at)
values
    ('55555555-5555-4555-8555-555555555501', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Kitchen & Fridge Cleanout', 'kitchen', 'in_progress', 'Alex M.', true, 0, null, now() - interval '3 days'),
    ('55555555-5555-4555-8555-555555555502', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'Bathroom Scrub', 'bathroom', 'open', 'Sam K.', true, 1, null, now() - interval '3 days'),
    ('55555555-5555-4555-8555-555555555503', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111103', 'Living Room Vacuum & Tidy', 'living', 'completed', 'Jordan P.', true, 2, now() - interval '12 hours', now() - interval '3 days'),
    ('55555555-5555-4555-8555-555555555504', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111104', 'Porch, Yard & Leaves', 'exterior', 'open', 'Taylor R.', true, 3, null, now() - interval '3 days'),
    ('55555555-5555-4555-8555-555555555505', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Roll Trash & Recycling Bins Out', 'trash', 'open', 'Alex M.', true, 0, null, now() - interval '1 day');

-- 6. Supply Items (5 rows)
insert into public.supply_items (id, household_id, user_id, name, status, note, updated_by_label, updated_at, created_at)
values
    ('66666666-6666-4666-8666-666666666601', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Dish Soap', 'low', 'About a quarter bottle left by the sink', 'Alex M.', now() - interval '5 hours', now() - interval '25 days'),
    ('66666666-6666-4666-8666-666666666602', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'Trash Bags', 'out', 'Need 13-gallon kitchen bags before Tuesday', 'Sam K.', now() - interval '3 hours', now() - interval '25 days'),
    ('66666666-6666-4666-8666-666666666603', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111103', 'Toilet Paper', 'stocked', 'Fresh 12-pack stored in hallway closet', 'Jordan P.', now() - interval '2 days', now() - interval '25 days'),
    ('66666666-6666-4666-8666-666666666604', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111104', 'Paper Towels', 'low', 'Last roll on the counter', 'Taylor R.', now() - interval '8 hours', now() - interval '25 days'),
    ('66666666-6666-4666-8666-666666666605', '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111105', 'Dishwasher Pods', 'stocked', 'Full tub under kitchen sink', 'Casey L.', now() - interval '1 day', now() - interval '18 days');

-- 7. Repair Issues (5 rows)
insert into public.repair_issues (id, household_id, user_id, title, location, status, logged_by_label, created_at, reported_at, fixed_at)
values
    ('77777777-7777-4777-8777-777777777701', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Dripping kitchen faucet', 'Kitchen sink', 'reported', 'Alex M.', now() - interval '4 days', now() - interval '3 days', null),
    ('77777777-7777-4777-8777-777777777702', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'Hallway light switch flickers', 'Upstairs hallway', 'open', 'Sam K.', now() - interval '1 day', null, null),
    ('77777777-7777-4777-8777-777777777703', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111103', 'Loose board on front porch step', 'Front porch', 'reported', 'Jordan P.', now() - interval '6 days', now() - interval '5 days', null),
    ('77777777-7777-4777-8777-777777777704', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111104', 'Refrigerator door seal peeling', 'Kitchen fridge', 'fixed', 'Taylor R.', now() - interval '14 days', now() - interval '13 days', now() - interval '9 days'),
    ('77777777-7777-4777-8777-777777777705', '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111105', 'Bathroom exhaust fan rattling', 'Main bathroom', 'open', 'Casey L.', now() - interval '2 days', null, null);

-- 8. House Rules (5 rows)
insert into public.house_rules (id, household_id, user_id, title, subtitle, checked, last_checked_at, created_at)
values
    ('88888888-8888-4888-8888-888888888801', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Hallway lights off by 11 PM', 'Keep common areas dark for sleeping housemates', true, now() - interval '14 hours', now() - interval '25 days'),
    ('88888888-8888-4888-8888-888888888802', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', 'Clear sink dishes within 2 hours', 'Wash pans and plates before evening dinner rush', false, now() - interval '38 hours', now() - interval '25 days'),
    ('88888888-8888-4888-8888-888888888803', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111103', 'Sunday fridge cleanout', 'Toss expired leftovers and wipe sticky shelves', false, now() - interval '5 days', now() - interval '25 days'),
    ('88888888-8888-4888-8888-888888888804', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111104', 'Lock front and back doors at night', 'Check deadbolts before going to bed', true, now() - interval '14 hours', now() - interval '25 days'),
    ('88888888-8888-4888-8888-888888888805', '22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111105', 'Weeknight quiet hours after 11 PM', 'Keep calls and music low before 8 AM classes', true, now() - interval '15 hours', now() - interval '18 days');

-- 9. Reminders (5 rows)
insert into public.reminders (id, household_id, user_id, dish_entry_id, chore_id, reminder_type, target_label, status, scheduled_for, sent_at, created_at)
values
    ('99999999-9999-4999-8999-999999999901', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', '44444444-4444-4444-8444-444444444401', null, 'dish_daytime', 'Alex M.', 'sent', now() - interval '2 hours', now() - interval '2 hours', now() - interval '4 hours'),
    ('99999999-9999-4999-8999-999999999902', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', '44444444-4444-4444-8444-444444444402', null, 'dish_daytime', 'Sam K.', 'pending', now() + interval '1 hour', null, now() - interval '2 hours'),
    ('99999999-9999-4999-8999-999999999903', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111104', '44444444-4444-4444-8444-444444444404', null, 'dish_daytime', 'Taylor R.', 'cleared', now() - interval '22 hours', now() - interval '22 hours', now() - interval '1 day'),
    ('99999999-9999-4999-8999-999999999904', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102', null, '55555555-5555-4555-8555-555555555502', 'weekly_rotation', 'Sam K.', 'pending', now() + interval '1 day', null, now() - interval '3 days'),
    ('99999999-9999-4999-8999-999999999905', '22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', null, '55555555-5555-4555-8555-555555555505', 'garbage_eve', 'Alex M.', 'pending', now() + interval '6 hours', null, now() - interval '1 day');

-- 10. UI Preferences (5 rows, one per user)
insert into public.ui_preferences (id, user_id, household_id, theme, active_tab, active_member_label, simulated_hours_offset, force_garbage_eve, created_at)
values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'light', 'today', 'Alex M.', 0, false, now() - interval '25 days'),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222201', 'dark', 'chores', 'Sam K.', 0, false, now() - interval '24 days'),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222201', 'light', 'supplies', 'Jordan P.', 4, false, now() - interval '24 days'),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa04', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222201', 'dark', 'repairs', 'Taylor R.', 0, true, now() - interval '23 days'),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa05', '11111111-1111-4111-8111-111111111105', '22222222-2222-4222-8222-222222222202', 'light', 'today', 'Casey L.', 0, false, now() - interval '18 days');
